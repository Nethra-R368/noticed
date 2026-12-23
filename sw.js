// Keeps Noticed working offline after the first visit, and receives chats from Android's share menu.
const CACHE = 'noticed-v4';
const FILES = ['./', 'index.html', 'css/app.css', 'fonts/atkinson-next.woff2', 'icon.svg', 'icons/icon-192.png', 'img/moved.svg', 'manifest.webmanifest', 'sample/cse-b.txt',
  'js/app.js', 'js/worker.js', 'js/ui/map.js', 'js/ui/list.js', 'js/ui/share.js', 'js/ui/dom.js',
  ...['parse', 'words', 'names', 'dates', 'read', 'extract', 'say', 'ask', 'board', 'qr', 'ics'].map((f) => `js/core/${f}.js`)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('noticed-v') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

// A chat shared from WhatsApp waits in this phone's own storage until the page opens and picks it up.
async function receive(request) {
  const form = await request.formData();
  const box = await caches.open('noticed-shared');
  const files = form.getAll('chat').filter((f) => typeof f !== 'string');
  const text = [form.get('title'), form.get('text')].filter((t) => typeof t === 'string' && t).join('\n');
  await Promise.all(files.map((f, i) => box.put(`shared/${i}`, new Response(f, { headers: { 'x-name': encodeURIComponent(f.name || 'chat.txt') } }))));
  if (!files.length && text) await box.put('shared/0', new Response(text, { headers: { 'x-name': 'shared.txt' } }));
  return Response.redirect('./?shared=1', 303);
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) { e.respondWith(receive(e.request)); return; }
  if (e.request.method !== 'GET') return;
  // 'no-cache' asks the site whether each file is still current, so a new version never mixes with an old one
  e.respondWith(fetch(new Request(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' })).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(url.pathname, copy)); }
    return r;
  }).catch(async () => (await caches.match(url.pathname)) || (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
