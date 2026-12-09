/* Windmill Orders — service worker
   Makes the dispatch app installable and lets it open without signal.
   Order data itself always comes live from Firebase (never cached here).
   Several Windmill apps share windmillinvoice.github.io (and so share one cache store),
   so this app only ever deletes its OWN old caches (names starting with PREFIX). */
const PREFIX = 'windmill-orders-';
const CACHE = PREFIX + 'v3';
const SHELL = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-64.png'];

self.addEventListener('install', e => {
  // Each file is cached on its own, so one missing icon can't stop the whole install
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(SHELL.map(u => c.add(u).catch(err => console.warn('[orders] SW skip', u, err)))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never touch Firebase database / sign-in traffic
  if (/firebaseio\.com$|firebasedatabase\.app$|identitytoolkit\.googleapis\.com$|securetoken\.googleapis\.com$|firebaseapp\.com$/.test(url.host)) return;
  const cacheable = url.origin === self.location.origin ||
    /(^|\.)gstatic\.com$|fonts\.googleapis\.com$|fonts\.gstatic\.com$/.test(url.host);
  if (!cacheable) return;
  // Network first (so updates show straight away), cache as fallback when offline
  e.respondWith(fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.open(CACHE).then(c => c.match(req)).then(r => r || (req.mode === 'navigate' ? caches.open(CACHE).then(c => c.match('./index.html')) : undefined))));
});
