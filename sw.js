/* 껍데기 파일만 저장해 두고, 인터넷이 끊기면 안내 화면을 보여줘요. 앱 내용은 저장하지 않아요. */
const CACHE = 'shell-v2';
const FILES = ['./', './index.html', './tablet.html', './style.css', './shell.js', './offline.html',
  './icons/phone-192.png', './icons/tablet-192.png', './icons/badge-96.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./offline.html') : undefined))));
});

/* 앱 알림: 서버(Firebase)가 보낸 내용을 알림으로 띄우고, 누르면 앱을 열어요 */
self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (err) { p = {}; }
  const d = p.data || p.notification || p;
  const tag = d.tag ? 'ft-' + d.tag + '-' + Date.now() : undefined;
  e.waitUntil(self.registration.showNotification(d.title || '우리집 오늘', {
    body: d.body || '', icon: './icons/phone-192.png', badge: './icons/badge-96.png', tag: tag, data: { url: './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.filter(c => c.url.indexOf('tablet.html') < 0)[0];
    if (w && 'focus' in w) return w.focus();
    return clients.openWindow('./');
  }));
});
