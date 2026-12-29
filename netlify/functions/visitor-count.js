// Cookieless aggregate visitor counting for westlothiangas.com.
// POST {path, referrerHost} -> increments today's pageviews, per-page and
// referrer-host totals, and daily unique visitors. Uniques use a SHA-256
// hash of IP + user-agent + a random salt generated each day and deleted
// after that day; IP addresses and user-agents are never stored, and no
// cookies or device storage are used by this counter.
// GET -> aggregate stats, only with header x-api-key matching
// VISITOR_STATS_KEY (or SYNC_READ_KEY if set on this site). Fail-closed.
const crypto = require('crypto');
const { getStore, connectLambda } = require('@netlify/blobs');

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless|lighthouse|pingdom|uptimerobot|curl|wget|python-requests/i;
function json(statusCode, obj) {
  return { statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(obj) };
}
function cleanPath(p) {
  p = String(p || '/').split('?')[0].split('#')[0].slice(0, 200);
  if (!/^\/[A-Za-z0-9\-._~\/]*$/.test(p)) return null;
  return p.length > 1 ? p.replace(/\/+$/, '') || '/' : p;
}
function cleanHost(h) {
  h = String(h || '').toLowerCase().slice(0, 100);
  return /^[a-z0-9.-]+$/.test(h) && h !== 'westlothiangas.com' && h !== 'www.westlothiangas.com' ? h : '(direct)';
}
function dayKey(d) { return d.toISOString().slice(0, 10); }

exports.handler = async (event) => {
  connectLambda(event);
  const store = getStore('visitor-stats');
  const today = dayKey(new Date());

  if (event.httpMethod === 'GET') {
    const expected = process.env.VISITOR_STATS_KEY || process.env.SYNC_READ_KEY;
    const provided = event.headers['x-api-key'] || event.headers['X-Api-Key'];
    if (!expected) return json(503, { error: 'Stats key not configured (set VISITOR_STATS_KEY in Netlify)' });
    if (!provided || provided.length !== expected.length ||
        !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) {
      return json(401, { error: 'Unauthorized' });
    }
    const days = Math.min(90, Math.max(1, parseInt((event.queryStringParameters || {}).days || '30', 10) || 30));
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = dayKey(new Date(Date.now() - i * 86400000));
      const data = await store.get('day-' + d, { type: 'json' });
      if (data) out.push({ date: d, pageviews: data.pageviews || 0, uniques: data.uniquesCount || 0, pages: data.pages || {}, referrers: data.referrers || {} });
    }
    return json(200, { days: out, totals: { pageviews: out.reduce((a, b) => a + b.pageviews, 0), uniques: out.reduce((a, b) => a + b.uniques, 0) } });
  }

  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  const ua = event.headers['user-agent'] || event.headers['User-Agent'] || '';
  if (!ua || BOT.test(ua)) return json(204, {});
  let body; try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { error: 'Invalid JSON' }); }
  const path = cleanPath(body.path);
  if (!path) return json(400, { error: 'Invalid path' });
  const ip = event.headers['x-nf-client-connection-ip'] || (event.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (!ip) return json(204, {});

  // Daily random salt, deleted once the day has passed so stored hashes
  // cannot be reversed or linked across days.
  let salt = await store.get('salt-' + today);
  if (!salt) { salt = crypto.randomBytes(32).toString('hex'); await store.set('salt-' + today, salt); }
  const hash = crypto.createHash('sha256').update(salt + '|' + ip + '|' + ua).digest('hex').slice(0, 32);

  for (let attempt = 0; attempt < 4; attempt++) {
    const existing = await store.getWithMetadata('day-' + today, { type: 'json' });
    const data = (existing && existing.data) || { pageviews: 0, uniquesCount: 0, hashes: [], pages: {}, referrers: {} };
    data.pageviews++;
    data.pages[path] = (data.pages[path] || 0) + 1;
    const ref = cleanHost(body.referrerHost);
    data.referrers[ref] = (data.referrers[ref] || 0) + 1;
    if (!data.hashes.includes(hash)) { data.hashes.push(hash); data.uniquesCount = data.hashes.length; }
    const opts = existing && existing.etag ? { onlyIfMatch: existing.etag } : { onlyIfNew: true };
    const res = await store.setJSON('day-' + today, data, opts);
    if (!res || res.modified !== false) break;
    if (attempt === 3) return json(204, {}); // lost race repeatedly; drop rather than error the page
  }
  // Prune yesterday's salt + hashes (keep its aggregate totals).
  const yday = dayKey(new Date(Date.now() - 86400000));
  try {
    await store.delete('salt-' + yday);
    const y = await store.get('day-' + yday, { type: 'json' });
    if (y && y.hashes && y.hashes.length) { y.hashes = []; await store.setJSON('day-' + yday, y); }
  } catch (e) { /* best effort */ }
  return json(204, {});
};
