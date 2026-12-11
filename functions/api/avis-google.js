/* =====================================================================
   /api/avis-google — Cloudflare Pages Function
   Lit en direct les avis de la fiche Google « Jean-François Lopresti »
   avec l'API officielle Google Business Profile (gratuite, sans carte
   bancaire, réservée au propriétaire de la fiche) et les renvoie au
   carrousel de l'accueil. Les secrets restent côté serveur.

   Variables à définir dans Cloudflare Pages > Settings > Variables :
   - GBP_CLIENT_ID, GBP_CLIENT_SECRET : client OAuth (Google Cloud)
   - GBP_REFRESH_TOKEN : jeton longue durée du compte propriétaire
   - GBP_ACCOUNT_ID, GBP_LOCATION_ID : identifiants numériques
   ===================================================================== */

const MAPS_URI = 'https://www.google.com/maps?cid=7703417465021510741';
const STARS = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };

function json(body, status, maxAge) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': maxAge ? 'public, max-age=' + maxAge : 'no-store',
      'X-Robots-Tag': 'noindex'
    }
  });
}

// « il y a 3 semaines », comme sur Google
function relative(iso, now) {
  const d = Math.max(0, (now - Date.parse(iso)) / 86400000);
  if (d < 1) return "aujourd'hui";
  if (d < 2) return 'hier';
  if (d < 7) return 'il y a ' + Math.floor(d) + ' jours';
  if (d < 30) { const w = Math.floor(d / 7); return w === 1 ? 'il y a une semaine' : 'il y a ' + w + ' semaines'; }
  if (d < 365) { const m = Math.floor(d / 30); return m === 1 ? 'il y a un mois' : 'il y a ' + m + ' mois'; }
  const y = Math.floor(d / 365); return y === 1 ? 'il y a un an' : 'il y a ' + y + ' ans';
}

// Google ajoute parfois sa traduction : on garde le texte d'origine
function original(comment) {
  if (!comment) return '';
  const o = comment.split('(Original)');
  if (o.length > 1) return o[1].trim();
  return comment.split('(Translated by Google)')[0].trim();
}

async function accessToken(env) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GBP_CLIENT_ID,
      client_secret: env.GBP_CLIENT_SECRET,
      refresh_token: env.GBP_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    })
  });
  if (!r.ok) return null;
  return (await r.json()).access_token || null;
}

async function build(env) {
  const token = await accessToken(env);
  if (!token) return [{ error: 'oauth_failed' }, 502];
  const url = 'https://mybusiness.googleapis.com/v4/accounts/' + env.GBP_ACCOUNT_ID +
    '/locations/' + env.GBP_LOCATION_ID + '/reviews?pageSize=50&orderBy=updateTime%20desc';
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  if (!r.ok) return [{ error: 'google_' + r.status }, 502];
  const d = await r.json();
  const now = Date.now();
  const reviews = (d.reviews || []).map(v => {
    const who = v.reviewer || {};
    return {
      author: who.isAnonymous ? 'Client Google' : (who.displayName || 'Client Google'),
      authorUri: '',
      photo: who.isAnonymous ? '' : (who.profilePhotoUrl || ''),
      rating: STARS[v.starRating] || 0,
      text: original(v.comment),
      when: relative(v.createTime, now),
      uri: MAPS_URI
    };
  }).filter(v => v.text);
  return [{
    rating: d.averageRating || null,
    count: d.totalReviewCount || 0,
    mapsUri: MAPS_URI,
    reviews
  }, 200];
}

export async function onRequestGet({ env, request, waitUntil }) {
  const need = ['GBP_CLIENT_ID', 'GBP_CLIENT_SECRET', 'GBP_REFRESH_TOKEN', 'GBP_ACCOUNT_ID', 'GBP_LOCATION_ID'];
  if (need.some(k => !env[k])) return json({ error: 'not_configured' }, 503);

  // Cache de 15 min côté Cloudflare : peu d'appels à Google (gratuit),
  // et un nouvel avis apparaît sur le site en 15 min maximum.
  const cache = caches.default;
  const key = new Request(new URL('/api/avis-google', request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;

  try {
    const [body, status] = await build(env);
    const res = json(body, status, status === 200 ? 900 : 0);
    if (status === 200) waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (e) {
    return json({ error: 'fetch_failed' }, 502);
  }
}
