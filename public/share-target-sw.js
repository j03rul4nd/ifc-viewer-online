// Not registered any more: coi-serviceworker.js does this too. It stays for the
// installed apps that still have it, until they open once with the new version.
// Share target only: receives files shared into the installed app and hands
// them to the page (src/lib/addmedia/share-target.ts). No caching, no other
// fetch handling — every other request goes to the network untouched.
const CACHE = 'ifcv-share-target'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'POST' || url.pathname !== '/share-target') return
  event.respondWith((async () => {
    try {
      const form = await event.request.formData()
      const cache = await caches.open(CACHE)
      let i = 0
      for (const value of form.getAll('files')) {
        if (!(value instanceof File)) continue
        await cache.put(`/__shared/${Date.now()}-${i++}`, new Response(value, {
          headers: { 'content-type': value.type || 'application/octet-stream', 'x-file-name': encodeURIComponent(value.name) },
        }))
      }
    } catch (_) { /* nothing shared */ }
    return Response.redirect('/?shared=1', 303)
  })())
})
