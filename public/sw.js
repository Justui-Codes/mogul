// Service Worker: macht Mogul offline startklar (Hotseat-Modus funktioniert dann ohne Internet).
const CACHE = 'mogul-v58';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/game.js', 'js/board.js', 'js/engine.js', 'js/bot.js', 'js/data.js', 'js/dom.js', 'js/fx.js', 'js/net.js', 'js/sfx.js', 'js/art.js', 'js/ui.js', 'js/profile.js', 'js/progress.js', 'js/chat.js', 'js/feedback.js', 'js/leaderboard.js', 'js/updates.js', 'js/chest.js', 'js/dm.js', 'js/polls.js', 'js/city.js', 'js/tokart.js', 'js/logo.js', 'js/sticker.js', 'js/theme.js', 'js/power.js',
  'fonts/mogul-money.woff', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Netz zuerst: Ist der Server erreichbar, kommt immer die neueste Version (dank ETag meist nur ein kurzes „unverändert“).
// Nur ohne Verbindung wird aus dem Cache geladen. API-Aufrufe gehen immer ans Netz.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html'))),
  );
});

self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });
