// ─── Web Share Target (installed PWA) ────────────────────────────────────────
// Android/desktop Chrome can share files straight into the installed app: the
// manifest's share_target POSTs them to /share-target, public/share-target-sw.js
// stashes them in Cache Storage and redirects to /?shared=1, and the app picks
// them up here. iOS Safari does not implement Web Share Target (as of iOS 18);
// there the Add sheet's Photos/Files picker is the path.
//
// The worker only handles that one POST; every other request passes through
// untouched (no offline cache, no fetch interception).

export const SHARE_CACHE = 'ifcv-share-target'

/** Register the share-target worker, only in the installed app (where sharing into it exists). */
export function registerShareTarget(): void {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
    if (!window.matchMedia?.('(display-mode: standalone)').matches) return
    void navigator.serviceWorker.register('/share-target-sw.js', { scope: '/' }).catch(() => {})
  } catch { /* unsupported */ }
}

/** Files shared into the app on this launch (?shared=1), then cleared. */
export async function readSharedFiles(): Promise<File[]> {
  registerShareTarget()
  try {
    const url = new URL(window.location.href)
    if (url.searchParams.get('shared') !== '1' || typeof caches === 'undefined') return []
    url.searchParams.delete('shared')
    window.history.replaceState(window.history.state, '', url.toString())
    const cache = await caches.open(SHARE_CACHE)
    const files: File[] = []
    for (const req of await cache.keys()) {
      const res = await cache.match(req)
      if (!res) continue
      const name = decodeURIComponent(res.headers.get('x-file-name') ?? 'shared')
      files.push(new File([await res.blob()], name, { type: res.headers.get('content-type') ?? '' }))
      await cache.delete(req)
    }
    return files
  } catch { return [] }
}
