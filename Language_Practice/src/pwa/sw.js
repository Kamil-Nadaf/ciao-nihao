/* Pages and word packs come from the network when online, so updates arrive. Audio is kept after it is first played.
   Only this app's own caches are touched: the HSK app can live on the same address. */
const PRE = 'language-practice-', V = PRE + 'v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PRE) && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
async function audio(req) {
  const c = await caches.open(V);
  let res = await c.match(req.url);
  if (!res) {
    res = await fetch(req.url);
    if (!res.ok) return res;
    await c.put(req.url, res.clone());
  }
  /* Safari asks for byte ranges and refuses a plain 200 answer */
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m) return res;
  const b = await res.arrayBuffer(), from = +m[1], to = m[2] ? Math.min(+m[2], b.byteLength - 1) : b.byteLength - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.byteLength}` } });
  return new Response(b.slice(from, to + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': to - from + 1, 'Content-Range': `bytes ${from}-${to}/${b.byteLength}` } });
}
async function page(req) {
  const c = await caches.open(V);
  try {
    const res = await fetch(req.url, { cache: 'no-cache' });
    if (res.ok) c.put(req.url, res.clone());
    return res;
  } catch (err) {
    const hit = await c.match(req.url) || (req.mode === 'navigate' && (await c.match('./') || await c.match('index.html')));
    if (hit) return hit;
    throw err;
  }
}
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(u.pathname.includes('/audio/') ? audio(r) : page(r));
});
