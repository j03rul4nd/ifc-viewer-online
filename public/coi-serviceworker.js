/* coi-serviceworker v0.1.7 — patched: resilient fetch handler */
self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()))

function isSameOrigin(url) {
  try { return new URL(url).origin === location.origin }
  catch { return false }
}

function addCoiHeaders(r) {
  if (!r || r.status === 0 || !r.headers) return r
  const h = new Headers(r.headers)
  h.set("Cross-Origin-Opener-Policy",   "same-origin")
  // credentialless (not require-corp): keeps the page cross-origin isolated so
  // SharedArrayBuffer / multithreaded web-ifc still work, but lets cross-origin
  // subresources WITHOUT a CORP header load (fetched without credentials) —
  // e.g. Google Fonts, PostHog, remote demo models. require-corp blocked those
  // (ERR_BLOCKED_BY_RESPONSE.NotSameOriginAfterDefaultedToSameOriginByCoep).
  h.set("Cross-Origin-Embedder-Policy", "credentialless")
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h })
}

// Files shared from another app into the installed one (site.webmanifest,
// share_target) arrive as a POST. They are left in a cache for the page, that
// reads them once (src/lib/addmedia/share-target.ts), and nothing leaves the
// device. It is here because there is only one worker for the whole site: with
// one for each thing, the last page that was opened took the place of the other.
async function takeShared(request) {
  try {
    const form = await request.formData()
    const cache = await caches.open('ifcv-share-target')
    let i = 0
    for (const value of form.getAll('files')) {
      if (!(value instanceof File)) continue
      await cache.put(`/__shared/${Date.now()}-${i++}`, new Response(value, {
        headers: { 'content-type': value.type || 'application/octet-stream', 'x-file-name': encodeURIComponent(value.name) },
      }))
    }
  } catch (_) { /* nothing shared */ }
  return Response.redirect('/?shared=1', 303)
}

self.addEventListener("fetch", (e) => {
  if (e.request.method === "POST" && isSameOrigin(e.request.url) && new URL(e.request.url).pathname === "/share-target") {
    e.respondWith(takeShared(e.request))
    return
  }
  if (e.request.cache === "only-if-cached" && e.request.mode !== "same-origin") return
  if (!isSameOrigin(e.request.url)) return

  e.respondWith(
    fetch(e.request)
      .then(addCoiHeaders)
      // If the underlying fetch fails (e.g. network error during SW activation,
      // dev-server restart, or opaque request) let it propagate as a proper
      // network-error response instead of an unhandled rejection, which would
      // otherwise print a confusing "promise was rejected" message in DevTools.
      .catch(() => Response.error())
  )
})
