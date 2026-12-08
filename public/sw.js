// Kill switch for the old Bell app's service worker (it cached pages cache-first,
// so phones that still have it keep serving stale code). Bell Demo registers no
// service worker. A browser that still has the old one installed picks this file
// up on its next update check; it then takes over at once, deletes every cache,
// unregisters itself and reloads its open pages from the network.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try { await self.clients.claim(); } catch (e) { /* carry on */ }
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    } catch (e) { /* carry on */ }
    try { await self.registration.unregister(); } catch (e) { /* carry on */ }
    try {
      const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      await Promise.all(pages.map((page) => (page.navigate ? page.navigate(page.url).catch(() => null) : null)));
    } catch (e) { /* carry on */ }
  })());
});
// no fetch handler: every request goes straight to the network
