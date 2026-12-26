/* Project Management — offline app shell */
const CACHE = 'pm-app-v102';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'];
const SLOW_MS = 3500; // on a weak site network, open the saved copy after this long instead of waiting
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // the company server's data and sign-in are never cached
  if (u.origin === location.origin && u.pathname.startsWith('/api/')) return;
  // pages: the newest version from the network; the saved copy when offline or when the network is too slow
  if (r.mode === 'navigate') {
    const saved = () => caches.match('./').then(m => m || caches.match('./index.html'));
    const net = fetch(r).then(res => { if (res && res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put('./', c)); } return res; });
    e.waitUntil(net.then(() => {}, () => {})); // keep updating the saved copy in the background
    e.respondWith(new Promise(resolve => {
      let done = false; const give = x => { if (!done && x) { done = true; resolve(x); } };
      const t = setTimeout(() => saved().then(give), SLOW_MS);
      net.then(res => { clearTimeout(t); give(res); }, () => { clearTimeout(t); saved().then(m => { give(m); if (!done) give(Response.error()); }); });
    }));
    return;
  }
  // libraries & fonts (cdnjs, Google Fonts) and own files: cache, refresh in background
  if (u.origin === location.origin || /cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/.test(u.host)) {
    e.respondWith(caches.match(r).then(m => { const net = fetch(r).then(res => { if (res && (res.ok || res.type === 'opaque')) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); } return res; }).catch(() => m); return m || net; }));
  }
});
/* phone notifications (first-call reminders): show them, and open the app at the lead when tapped */
self.addEventListener('push', e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch (x) { m = { title: 'Project Management', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(m.title || 'Project Management', { body: m.body || '', tag: m.tag || undefined, renotify: !!m.tag, icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { url: m.url || '/' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL((e.notification.data && e.notification.data.url) || '/', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => new URL(x.url).origin === location.origin);
    if (c) { c.postMessage({ pmOpen: url }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
