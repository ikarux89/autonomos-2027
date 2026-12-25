/* OrdenTools — Medición limpia de clics salientes a Gumroad + preservación de atribución UTM (100% local/RGPD) */
(function () {
  var ATTR_KEY = 'ot_utm_attr_v1';
  var LOG_KEY = 'ot_gumroad_clicks_v1';

  function readSavedAttr() {
    try {
      var raw = sessionStorage.getItem(ATTR_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function captureIncomingAttr() {
    try {
      var qs = new URLSearchParams(window.location.search);
      var src = qs.get('utm_source');
      var med = qs.get('utm_medium');
      var cmp = qs.get('utm_campaign');
      if (src) {
        var data = { source: src, medium: med || '', campaign: cmp || '' };
        sessionStorage.setItem(ATTR_KEY, JSON.stringify(data));
        return data;
      }
      var existing = readSavedAttr();
      if (existing) return existing;
      if (document.referrer) {
        var refHost = new URL(document.referrer).hostname.replace(/^www\./, '');
        if (refHost && refHost !== window.location.hostname && refHost.indexOf('ordentools.com') === -1) {
          var refData = { source: refHost, medium: 'referral', campaign: '' };
          sessionStorage.setItem(ATTR_KEY, JSON.stringify(refData));
          return refData;
        }
      }
    } catch (e) {}
    return null;
  }

  function pageSlug() {
    var p = (window.location.pathname || '/').replace(/^\/+|\/+$/g, '').replace(/\.html$/i, '');
    return p || 'home';
  }

  var incomingAttr = captureIncomingAttr();

  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href*="gumroad.com/l/"]') : null;
    if (!a) return;
    try {
      var u = new URL(a.href, window.location.href);
      var attr = readSavedAttr() || incomingAttr;
      if (attr && attr.source) {
        u.searchParams.set('utm_source', attr.source);
        if (attr.medium) u.searchParams.set('utm_medium', attr.medium);
        if (attr.campaign) u.searchParams.set('utm_campaign', attr.campaign);
      } else if (!u.searchParams.get('utm_source')) {
        u.searchParams.set('utm_source', 'web');
      }
      if (!u.searchParams.get('utm_medium')) {
        u.searchParams.set('utm_medium', 'cta');
      }
      var slug = pageSlug();
      var baseContent = a.getAttribute('data-ot-placement') || u.searchParams.get('utm_content') || 'cta';
      if (baseContent.indexOf(slug + '__') !== 0) {
        u.searchParams.set('utm_content', slug + '__' + baseContent);
      }
      a.href = u.toString();

      var detail = {
        product: u.pathname.replace(/^\/l\//, '').split('/')[0],
        placement: u.searchParams.get('utm_content'),
        source: u.searchParams.get('utm_source'),
        campaign: u.searchParams.get('utm_campaign') || '',
        page: window.location.pathname,
        href: a.href,
        ts: new Date().toISOString()
      };

      try {
        var log = JSON.parse(sessionStorage.getItem(LOG_KEY) || '[]');
        log.push(detail);
        if (log.length > 50) log = log.slice(-50);
        sessionStorage.setItem(LOG_KEY, JSON.stringify(log));
      } catch (e) {}

      window.dispatchEvent(new CustomEvent('ordentools:gumroad_click', { detail: detail }));
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'gumroad_outbound_click', detail);
      }
      if (Array.isArray(window.dataLayer)) {
        window.dataLayer.push(Object.assign({ event: 'gumroad_outbound_click' }, detail));
      }
    } catch (e) {}
  }, true);
})();
