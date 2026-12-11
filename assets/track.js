/* NOVO'S Cleaning: Google tracking (GA4 + Google Ads).
   Fill in the IDs below. Until they're filled in, this file does nothing.
   - GA4_ID:        Google Analytics > Admin > Data streams > your site > "Measurement ID" (starts with G-)
   - ADS_ID:        Google Ads > Goals > Conversions > your conversion > Tag setup > "Conversion ID" (starts with AW-)
   - ADS_LEAD_LABEL / ADS_CALL_LABEL: the "Conversion label" for each conversion action (the part after the slash)
*/
(function () {
  var GA4_ID = 'G-JRV4ZMS8QX';          // e.g. 'G-ABC123XYZ9'
  var ADS_ID = 'AW-18419077591';          // e.g. 'AW-123456789'
  var ADS_LEAD_LABEL = 'Li-cCJjG-8AdENej885E';  // conversion label for "Quote form submitted"
  var ADS_CALL_LABEL = 'gjE4CJvG-8AdENej885E';  // conversion label for "Phone number clicked"

  var on = !!(GA4_ID || ADS_ID);

  if (on) {
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + (GA4_ID || ADS_ID);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    gtag('js', new Date());
    if (GA4_ID) gtag('config', GA4_ID);
    if (ADS_ID) gtag('config', ADS_ID);
  }

  // Call this from anywhere: novosTrack('lead') or novosTrack('call')
  window.novosTrack = function (type) {
    try {
      if (type === 'call' && window.fbq) fbq('track', 'Contact');
      if (!on) return;
      if (type === 'lead') {
        if (GA4_ID) gtag('event', 'generate_lead', { method: 'quote_form' });
        if (ADS_ID && ADS_LEAD_LABEL) gtag('event', 'conversion', { send_to: ADS_ID + '/' + ADS_LEAD_LABEL });
      }
      if (type === 'call') {
        if (GA4_ID) gtag('event', 'phone_click', { page: location.pathname });
        if (ADS_ID && ADS_CALL_LABEL) gtag('event', 'conversion', { send_to: ADS_ID + '/' + ADS_CALL_LABEL });
      }
    } catch (e) {}
  };

  // Every "tel:" link on the site counts as a phone-click conversion.
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href^="tel:"]') : null;
    if (a) window.novosTrack('call');
  }, true);
})();

/* NOVO'S lead source: runs on every page.
   Remembers where a visitor came from (ad click, campaign, ad, the outside site that sent them, and
   the first page they landed on) so the quote form can tag the lead, even if they browse a few pages
   or come back days later. A new ad click replaces the old one; an ad click is kept for 30 days.
   The quote form (quote.html) reads this from localStorage "novos_attr". */
(function () {
  try {
    var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid', 'fbclid'];
    var q = new URLSearchParams(location.search), now = {};
    KEYS.forEach(function (k) { var v = q.get(k); if (v) now[k] = v.slice(0, 200); });
    var r = null;
    try { r = document.referrer ? new URL(document.referrer) : null; } catch (e) {}
    var outside = r && r.hostname !== location.hostname && !/novoscleans\.com$/.test(r.hostname);
    if (outside) now.ref = r.origin + r.pathname;
    var isAd = now.gclid || now.gbraid || now.wbraid || now.fbclid || now.utm_source;
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('novos_attr') || 'null'); } catch (e) {}
    var fresh = saved && saved.a && (Date.now() - saved.at < 30 * 864e5);
    // Save when: they came from an ad, or this is their first visit (or the old one expired),
    // or they arrived from another website and we had nothing better than "came straight here".
    if (isAd || !fresh || (outside && !(saved.a.utm_source || saved.a.gclid || saved.a.fbclid || saved.a.ref))) {
      var sameClick = fresh && isAd && (now.gclid || now.fbclid || now.utm_source + '|' + (now.utm_campaign || '')) ===
        (saved.a.gclid || saved.a.fbclid || saved.a.utm_source + '|' + (saved.a.utm_campaign || ''));
      // Same ad click carried over to the quote form: keep the page they first landed on.
      now.landing = (sameClick && saved.a.landing) ? saved.a.landing : location.origin + location.pathname;
      localStorage.setItem('novos_attr', JSON.stringify({ at: Date.now(), a: now }));
    }
  } catch (e) {}
})();
