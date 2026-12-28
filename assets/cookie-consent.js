/* West Lothian Gas cookie consent banner.
   Analytics/advertising tracking (tracking.js) only runs after Accept.
   Choice is remembered in localStorage under wlg_cookie_consent. */
(function () {
  var KEY = 'wlg_cookie_consent';
  function choice() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  if (choice() === 'accepted' || choice() === 'rejected') return;

  function show() {
    if (document.getElementById('wlg-cookie-banner')) return;
    var bar = document.createElement('div');
    bar.id = 'wlg-cookie-banner';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Cookie consent');
    bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#0a3d62;color:#fff;' +
      'padding:14px 18px;font-family:Lato,Arial,sans-serif;font-size:15px;line-height:1.45;' +
      'display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:center;' +
      'box-shadow:0 -2px 12px rgba(0,0,0,.25)';
    bar.innerHTML =
      '<span style="max-width:640px">We use cookies to measure visits and advertising (Google Analytics &amp; Google Ads). ' +
      'They only run if you accept. See our <a href="/cookies.html" style="color:#fff;text-decoration:underline">Cookies policy</a>.</span>' +
      '<span style="display:flex;gap:10px">' +
      '<button type="button" id="wlg-cookie-accept" style="background:#c0392b;color:#fff;border:0;border-radius:6px;padding:10px 22px;font:inherit;font-weight:700;cursor:pointer">Accept</button>' +
      '<button type="button" id="wlg-cookie-reject" style="background:transparent;color:#fff;border:2px solid #fff;border-radius:6px;padding:8px 20px;font:inherit;font-weight:700;cursor:pointer">Reject</button>' +
      '</span>';
    document.body.appendChild(bar);
    function save(value) {
      try { localStorage.setItem(KEY, value); } catch (e) { /* private mode */ }
      bar.remove();
      if (value === 'accepted' && typeof window.wlgEnableTracking === 'function') {
        window.wlgEnableTracking();
      }
    }
    document.getElementById('wlg-cookie-accept').addEventListener('click', function () { save('accepted'); });
    document.getElementById('wlg-cookie-reject').addEventListener('click', function () { save('rejected'); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', show);
  } else {
    show();
  }
})();
