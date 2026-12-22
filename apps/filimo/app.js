(function () {
  'use strict';

  var TARGET_URL = 'https://tv.filimo.com/fa';
  var PROBE_URL = 'https://tv.filimo.com/favicon.ico';
  var PROBE_TIMEOUT_MS = 12000;

  var loadingPanel = document.getElementById('loading-panel');
  var errorPanel = document.getElementById('error-panel');
  var statusText = document.getElementById('status-text');
  var errorTitle = document.getElementById('error-title');
  var errorDesc = document.getElementById('error-desc');
  var buttons = Array.prototype.slice.call(document.querySelectorAll('.tv-btn'));

  var focusedIndex = 0;
  var isErrorVisible = false;
  var navigating = false;

  function exitApp() {
    try {
      if (window.PalmSystem && typeof window.PalmSystem.platformBack === 'function') {
        window.PalmSystem.platformBack();
        return;
      }
      if (window.webOS && typeof window.webOS.platformBack === 'function') {
        window.webOS.platformBack();
        return;
      }
    } catch (e) {
      // Fallback below
    }
    window.close();
  }

  function updateFocus(nextIndex) {
    if (!buttons.length) return;
    if (nextIndex < 0) nextIndex = buttons.length - 1;
    if (nextIndex >= buttons.length) nextIndex = 0;
    focusedIndex = nextIndex;

    for (var i = 0; i < buttons.length; i++) {
      if (i === focusedIndex) {
        buttons[i].classList.add('focused');
      } else {
        buttons[i].classList.remove('focused');
      }
    }
  }

  function showLoading(message) {
    isErrorVisible = false;
    statusText.textContent = message || 'در حال اتصال به فیلیمو...';
    errorPanel.classList.add('hidden');
    loadingPanel.classList.remove('hidden');
  }

  function showError(title, desc) {
    navigating = false;
    isErrorVisible = true;
    errorTitle.textContent = title || 'اتصال به فیلیمو برقرار نشد';
    errorDesc.textContent = desc || 'لطفاً اتصال اینترنت تلویزیون را بررسی کنید و دوباره تلاش کنید.';
    loadingPanel.classList.add('hidden');
    errorPanel.classList.remove('hidden');
    updateFocus(0);
  }

  function goToFilimo() {
    if (navigating) return;
    navigating = true;
    showLoading('در حال ورود به فیلیمو تی‌وی...');
    // Replace history entry so Back on Filimo home exits cleanly instead of returning to loader
    window.location.replace(TARGET_URL);
  }

  function checkAndLaunch() {
    showLoading('در حال بررسی اتصال به فیلیمو...');

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      showError(
        'اینترنت تلویزیون قطع است',
        'تلویزیون به شبکه متصل نیست. لطفاً اتصال وای‌فای یا کابل شبکه را بررسی کنید.'
      );
      return;
    }

    var settled = false;

    function succeed() {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      goToFilimo();
    }

    function failNetwork() {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      showError(
        'امکان برقراری ارتباط با فیلیمو وجود ندارد',
        'اگر از VPN/DNS خاص استفاده می‌کنید یا اینترنت قطع است، تنظیمات شبکه را بررسی کنید یا «ورود مستقیم» را بزنید.'
      );
    }

    var timer = window.setTimeout(function () {
      if (settled) return;
      settled = true;
      showError(
        'پاسخی از سرور فیلیمو دریافت نشد',
        'سرعت اینترنت پایین است یا سرور موقتاً در دسترس نیست. می‌توانید دوباره تلاش کنید یا ورود مستقیم را بزنید.'
      );
    }, PROBE_TIMEOUT_MS);

    if (typeof window.fetch === 'function') {
      window.fetch(TARGET_URL, { mode: 'no-cors', cache: 'no-store' })
        .then(succeed, failNetwork);
    } else {
      var img = new Image();
      img.onload = succeed;
      img.onerror = failNetwork;
      img.src = PROBE_URL + '?t=' + Date.now();
    }
  }

  function triggerAction(action) {
    if (action === 'retry') {
      checkAndLaunch();
    } else if (action === 'direct') {
      goToFilimo();
    } else if (action === 'exit') {
      exitApp();
    }
  }

  // Bind click / Magic Remote pointer
  for (var i = 0; i < buttons.length; i++) {
    (function (idx) {
      buttons[idx].addEventListener('mouseenter', function () {
        updateFocus(idx);
      });
      buttons[idx].addEventListener('click', function () {
        updateFocus(idx);
        triggerAction(buttons[idx].getAttribute('data-action'));
      });
    })(i);
  }

  // Bind LG webOS TV Remote D-Pad + OK + Back
  window.addEventListener('keydown', function (e) {
    var code = e.keyCode || e.which;

    // LG webOS Back (461), Escape (27), Backspace (8)
    if (code === 461 || code === 27 || code === 8) {
      e.preventDefault();
      exitApp();
      return;
    }

    if (!isErrorVisible) {
      return;
    }

    // RTL horizontal layout: Left moves to next button visually, Right moves to previous
    if (code === 37) { // ArrowLeft
      e.preventDefault();
      updateFocus(focusedIndex + 1);
    } else if (code === 39) { // ArrowRight
      e.preventDefault();
      updateFocus(focusedIndex - 1);
    } else if (code === 38) { // ArrowUp
      e.preventDefault();
      updateFocus(0);
    } else if (code === 40) { // ArrowDown
      e.preventDefault();
      updateFocus(buttons.length - 1);
    } else if (code === 13) { // Enter / OK
      e.preventDefault();
      var activeBtn = buttons[focusedIndex];
      if (activeBtn) {
        triggerAction(activeBtn.getAttribute('data-action'));
      }
    }
  });

  // Start after brief splash paint
  window.addEventListener('load', function () {
    window.setTimeout(checkAndLaunch, 250);
  });
})();
