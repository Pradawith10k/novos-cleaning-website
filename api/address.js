// Address suggestions for the quote form, powered by Google Places (New).
// The Google key stays here on the server (Vercel env var GOOGLE_PLACES_KEY), never in the page.
//
//   /api/address?q=123 main&s=<session>   -> { suggestions: [{ id, main, secondary }] }
//   /api/address?id=<placeId>&s=<session> -> { street, city, state, zip }
//
// No key set? It answers 501 and the form just works as normal typing.

const CENTER = { latitude: 39.7684, longitude: -86.1581 }; // Indianapolis
const ALLOWED_HOSTS = ['novoscleans.com', 'www.novoscleans.com', 'localhost'];

function allowed(req) {
  const from = req.headers.origin || req.headers.referer || '';
  try {
    const h = new URL(from).hostname;
    return ALLOWED_HOSTS.includes(h) || h.endsWith('.vercel.app');
  } catch (e) { return false; }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const key = process.env.GOOGLE_PLACES_KEY;
  if (!key) return res.status(501).json({ error: 'not_configured' });
  if (!allowed(req)) return res.status(403).json({ error: 'forbidden' });

  const q = String(req.query.q || '').slice(0, 120).trim();
  const id = String(req.query.id || '').slice(0, 300).trim();
  const session = String(req.query.s || '').slice(0, 64);
  const headers = { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key };

  try {
    if (id) {
      if (!/^[A-Za-z0-9_-]+$/.test(id)) return res.status(400).json({ error: 'bad_id' });
      const r = await fetch('https://places.googleapis.com/v1/places/' + id + (session ? '?sessionToken=' + encodeURIComponent(session) : ''), {
        headers: Object.assign({ 'X-Goog-FieldMask': 'addressComponents' }, headers)
      });
      const d = await r.json();
      if (!r.ok) return res.status(502).json({ error: 'google', detail: d.error && d.error.status });
      const get = (t, short) => {
        const c = (d.addressComponents || []).find((x) => (x.types || []).includes(t));
        return c ? (short ? c.shortText : c.longText) : '';
      };
      const street = [get('street_number'), get('route', true)].filter(Boolean).join(' ');
      const unit = get('subpremise');
      return res.status(200).json({
        street: unit ? street + ' #' + unit : street,
        city: get('locality') || get('sublocality') || get('postal_town') || get('administrative_area_level_3'),
        state: get('administrative_area_level_1', true),
        zip: get('postal_code')
      });
    }

    if (q.length < 3) return res.status(200).json({ suggestions: [] });
    const r = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: Object.assign({ 'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat' }, headers),
      body: JSON.stringify({
        input: q,
        sessionToken: session || undefined,
        includedRegionCodes: ['us'],
        includedPrimaryTypes: ['street_address', 'premise', 'subpremise'],
        locationBias: { circle: { center: CENTER, radius: 50000 } }
      })
    });
    const d = await r.json();
    if (!r.ok) return res.status(502).json({ error: 'google', detail: d.error && d.error.status });
    const suggestions = (d.suggestions || []).filter((s) => s.placePrediction).slice(0, 5).map((s) => {
      const p = s.placePrediction, f = p.structuredFormat || {};
      return { id: p.placeId, main: (f.mainText && f.mainText.text) || '', secondary: (f.secondaryText && f.secondaryText.text) || '' };
    });
    return res.status(200).json({ suggestions });
  } catch (e) {
    return res.status(500).json({ error: 'failed' });
  }
};
