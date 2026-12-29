/* West Lothian Gas: Google tag (GA4 + Google Ads), loaded after the page so it doesn't slow it down.
   One tag for the whole site. Do not add Tag Manager or other gtag snippets to pages.
   Consent: nothing is configured, loaded or sent until the visitor accepts cookies
   (assets/cookie-consent.js stores the choice in localStorage as wlg_cookie_consent). */
(function () {
  var w = window, d = document;
  w.dataLayer = w.dataLayer || [];

  function consented() {
    try { return localStorage.getItem('wlg_cookie_consent') === 'accepted'; } catch (e) { return false; }
  }

  // gtag stub: drops every call until consent is given, so inline page
  // snippets (e.g. plans.html plan clicks) cannot send anything early.
  var enabled = false;
  w.gtag = function () {
    if (!enabled) return;
    w.dataLayer.push(arguments);
  };
  var gtag = w.gtag;

  var loaded = false;
  function load() {
    if (loaded || !enabled) return; loaded = true;
    var s = d.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=G-9HD08NFJB8';
    d.head.appendChild(s);
  }

  function enable() {
    if (enabled) return;
    enabled = true;
    gtag('js', new Date());
    gtag('config', 'G-9HD08NFJB8');
    gtag('config', 'AW-18085944113');
    // Website call conversion: Google swaps this number for a forwarding number for ad visitors.
    gtag('config', 'AW-18085944113/8jqcCLre0MscELG2hrBD', { phone_conversion_number: '07961 768920' });

    // Load at once on the thank-you page, otherwise on first interaction or after 3 seconds.
    if (/\/quote-thanks/.test(location.pathname) || d.documentElement.hasAttribute('data-track-now')) {
      load();
    } else {
      ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(function (ev) {
        w.addEventListener(ev, load, { once: true, passive: true });
      });
      w.addEventListener('load', function () { setTimeout(load, 3000); });
      // If the page already finished loading before consent was given:
      if (d.readyState === 'complete') setTimeout(load, 3000);
    }

    // Quote form sent (quote-thanks page)
    if (/\/quote-thanks/.test(location.pathname)) {
      gtag('event', 'generate_lead', { form_name: 'quote' });
      gtag('event', 'conversion', { send_to: 'AW-18085944113/t3yYCPLE_asdELG2hrBD', value: 50.0, currency: 'GBP' });
    }
  }

  // Called by the cookie banner when the visitor clicks Accept.
  w.wlgEnableTracking = enable;
  if (consented()) enable();

  // Phone and WhatsApp clicks (only recorded after consent; never blocks the click)
  d.addEventListener('click', function (e) {
    if (!enabled) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    try {
      if (href.indexOf('tel:') === 0) {
        gtag('event', 'phone_click', { phone_number: href.slice(4), link_text: (a.textContent || '').trim().slice(0, 60) });
      } else if (/wa\.me\//.test(href)) {
        gtag('event', 'whatsapp_click', { link_text: (a.textContent || '').trim().slice(0, 60) });
      }
    } catch (err) { /* never block the click */ }
    load();
  }, true);
})();

/* Cookieless aggregate visitor counting (statistical purposes only).
   No cookies/storage, no personal data sent: just the page path and the
   referring site's hostname. Respects Do Not Track / Global Privacy
   Control and the opt-out on the Cookies policy page. GA4/Ads above
   remain consent-gated and are unaffected. */
(function () {
  try {
    if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    if (localStorage.getItem('wlg_visitor_optout') === '1') return;
    var ref = '';
    try { if (document.referrer) ref = new URL(document.referrer).hostname; } catch (e) {}
    var payload = JSON.stringify({ path: location.pathname, referrerHost: ref });
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/.netlify/functions/visitor-count', new Blob([payload], { type: 'application/json' }));
    } else {
      fetch('/.netlify/functions/visitor-count', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true }).catch(function () {});
    }
  } catch (e) { /* never break the page */ }
})();
