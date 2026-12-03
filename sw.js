/* KRAZY SPOONZ service worker – network-first for the app page so updates always arrive */
const CACHE = 'ks-cache-v6';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.add('./')).catch(() => { })); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });

async function netFirst(r) {
  const c = await caches.open(CACHE);
  const net = fetch(r.url, { cache: 'no-store', credentials: 'same-origin' }).then(res => { if (res && res.ok) c.put(r.url, res.clone()); return res; });
  net.catch(() => { });
  const cached = async () => (await c.match(r.url, { ignoreSearch: true })) || (await c.match('./'));
  try { return await Promise.race([net, new Promise((_, j) => setTimeout(j, 3500))]); }
  catch (e) { const m = await cached(); return m || net.catch(() => Response.error()); }
}
async function swr(r) {
  const c = await caches.open(CACHE), m = await c.match(r);
  const net = fetch(r).then(res => { if (res && res.ok) c.put(r, res.clone()); return res; }).catch(() => m);
  return m || net;
}
async function cacheFirst(r) {
  const c = await caches.open(CACHE), m = await c.match(r); if (m) return m;
  const res = await fetch(r); if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res;
}
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.searchParams.has('vchk')) return;
  if (/firestore\.googleapis\.com|googleapis\.com$|razorpay|wa\.me/.test(u.hostname)) return;
  if (r.mode === 'navigate' || (u.origin === location.origin && (u.pathname.endsWith('/') || u.pathname.endsWith('.html')))) { e.respondWith(netFirst(r)); return; }
  if (u.origin === location.origin) { e.respondWith(swr(r)); return; }
  if (/gstatic\.com|jsdelivr\.net|cdnjs\.cloudflare\.com/.test(u.hostname)) e.respondWith(cacheFirst(r));
});
