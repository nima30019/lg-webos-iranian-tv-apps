param(
    [Parameter(Mandatory = $true)]
    [string]$TvIp,

    [Parameter(Mandatory = $false)]
    [string]$Passphrase = "",

    [string]$DeviceName = "mytv",

    [switch]$IncludeTelewebion
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$cliDir = Join-Path $root "node_modules\@webos-tools\cli\bin"

if (-not (Test-Path (Join-Path $cliDir "ares-install.js"))) {
    throw "Please run 'npm install' in the repository root first."
}

$apps = @(
    @{ Id = "com.filimo.tv.webos"; Ipk = (Join-Path $root "releases\com.filimo.tv.webos_1.0.1_all.ipk") },
    @{ Id = "com.aparat.tv.webos"; Ipk = (Join-Path $root "releases\com.aparat.tv.webos_1.0.0_all.ipk") },
    @{ Id = "com.gapfilm.tv.webos"; Ipk = (Join-Path $root "releases\com.gapfilm.tv.webos_1.0.1_all.ipk") }
)

if ($IncludeTelewebion) {
    $apps += @{ Id = "com.telewebion.tv.webos"; Ipk = (Join-Path $root "releases\com.telewebion.tv.webos_1.0.0_all.ipk") }
}

Write-Host "[1/3] Configuring TV '$DeviceName' ($TvIp)..." -ForegroundColor Cyan
$deviceInfo = (@{
    host = $TvIp
    port = 9922
    username = "prisoner"
} | ConvertTo-Json -Compress)

node -e "
const { spawnSync } = require('child_process');
const path = require('path');
const cliDir = process.argv[1];
const name = process.argv[2];
const info = process.argv[3];
spawnSync(process.execPath, [path.join(cliDir, 'ares-setup-device.js'), '--remove', name], { stdio: 'ignore' });
const res = spawnSync(process.execPath, [path.join(cliDir, 'ares-setup-device.js'), '--add', name, '--info', info], { stdio: 'inherit' });
process.exit(res.status || 0);
" $cliDir $DeviceName $deviceInfo

if ($Passphrase -ne "") {
    Write-Host "[2/3] Fetching SSH key from TV Key Server..." -ForegroundColor Cyan
    node -e "
    const { spawnSync } = require('child_process');
    const path = require('path');
    const cliDir = process.argv[1];
    const name = process.argv[2];
    const pass = process.argv[3];
    const host = process.argv[4];
    const r1 = spawnSync(process.execPath, [path.join(cliDir, 'ares-novacom.js'), '--device', name, '--getkey'], {
      input: pass + '\n',
      stdio: ['pipe', 'inherit', 'inherit']
    });
    if (r1.status !== 0) process.exit(r1.status || 1);
    const modInfo = JSON.stringify({ host, port: 9922, username: 'prisoner', passphrase: pass, privateKey: { openSsh: name + '_webos' } });
    const r2 = spawnSync(process.execPath, [path.join(cliDir, 'ares-setup-device.js'), '--modify', name, '--info', modInfo], { stdio: 'inherit' });
    process.exit(r2.status || 0);
    " $cliDir $DeviceName $Passphrase $TvIp
}

Write-Host "[3/3] Installing IPK packages onto TV..." -ForegroundColor Cyan
foreach ($app in $apps) {
    Write-Host "Installing $($app.Id)..." -ForegroundColor Yellow
    node (Join-Path $cliDir "ares-launch.js") --device $DeviceName --close $app.Id 2>$null | Out-Null
    node (Join-Path $cliDir "ares-install.js") --device $DeviceName $app.Ipk
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Retrying $($app.Id)..." -ForegroundColor DarkYellow
        node (Join-Path $cliDir "ares-install.js") --device $DeviceName $app.Ipk
    }
}

Write-Host "Installed apps on TV:" -ForegroundColor Green
node (Join-Path $cliDir "ares-install.js") --device $DeviceName --list
