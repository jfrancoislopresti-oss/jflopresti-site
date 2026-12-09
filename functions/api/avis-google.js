/* =====================================================================
   /api/avis-google — Cloudflare Pages Function
   Lit en direct la note et les avis de la fiche Google « Jean-François
   Lopresti » via l'API Google Places (New) et les renvoie au carrousel
   de l'accueil. La clé API reste côté serveur (jamais dans la page).

   Variables à définir dans Cloudflare Pages > Settings > Variables :
   - GOOGLE_PLACES_KEY : clé API (restreinte à « Places API (New) »)
   - GOOGLE_PLACE_ID   : identifiant de la fiche (ChIJ…). Facultatif :
     sans lui, la fonction retrouve la fiche par recherche texte.
   ===================================================================== */

const SEARCH_QUERY = 'Jean-François Lopresti, Oraison';
const PHONE = '+33 6 46 63 40 73';

function json(body, status, maxAge) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': maxAge ? 'private, max-age=' + maxAge : 'no-store',
      'X-Robots-Tag': 'noindex'
    }
  });
}

async function findPlaceId(key) {
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'places.id,places.internationalPhoneNumber'
    },
    body: JSON.stringify({ textQuery: SEARCH_QUERY, languageCode: 'fr', regionCode: 'FR' })
  });
  if (!r.ok) return null;
  const d = await r.json();
  const list = d.places || [];
  const match = list.find(p => (p.internationalPhoneNumber || '').replace(/\s/g, '') === PHONE.replace(/\s/g, ''));
  return (match || list[0] || {}).id || null;
}

export async function onRequestGet({ env }) {
  const key = env.GOOGLE_PLACES_KEY;
  if (!key) return json({ error: 'not_configured' }, 503);

  try {
    const placeId = env.GOOGLE_PLACE_ID || await findPlaceId(key);
    if (!placeId) return json({ error: 'place_not_found' }, 502);

    const r = await fetch('https://places.googleapis.com/v1/places/' + encodeURIComponent(placeId) + '?languageCode=fr', {
      headers: {
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'rating,userRatingCount,googleMapsUri,reviews'
      }
    });
    if (!r.ok) return json({ error: 'google_' + r.status }, 502);
    const p = await r.json();

    const reviews = (p.reviews || []).map(v => ({
      author: (v.authorAttribution || {}).displayName || 'Client Google',
      authorUri: (v.authorAttribution || {}).uri || '',
      photo: (v.authorAttribution || {}).photoUri || '',
      rating: v.rating || 0,
      text: ((v.originalText || v.text) || {}).text || '',
      when: v.relativePublishTimeDescription || '',
      uri: v.googleMapsUri || ''
    })).filter(v => v.text);

    // Pas de mise en cache longue : les conditions Google Maps limitent le
    // stockage des contenus. Le navigateur garde la réponse 30 min au plus.
    return json({
      rating: p.rating || null,
      count: p.userRatingCount || 0,
      mapsUri: p.googleMapsUri || '',
      reviews
    }, 200, 1800);
  } catch (e) {
    return json({ error: 'fetch_failed' }, 502);
  }
}
