// ─── Web Share Target (installed PWA) ────────────────────────────────────────
// Android/desktop Chrome can share files straight into the installed app: the
// manifest's share_target POSTs them to /share-target, public/coi-serviceworker.js
// stashes them in Cache Storage and redirects to /?shared=1, and the app picks
// them up here. iOS Safari does not implement Web Share Target (as of iOS 18);
// there the Add sheet's Photos/Files picker is the path.
//
// One worker for the whole site: two of them with the same scope took each
// other's place, and what was shared got lost.

export const SHARE_CACHE = 'ifcv-share-target'

const asked = (): boolean => new URL(window.location.href).searchParams.get('shared') === '1' && typeof caches !== 'undefined'
const nameOf = (r: Response): string => { try { return decodeURIComponent(r.headers.get('x-file-name') ?? '') || 'shared' } catch { return 'shared' } }

/** Something was shared on this launch, and all of it is photos: who has projects is asked which one they are from. They stay where they are. */
export async function sharedArePhotos(): Promise<boolean> {
  try {
    if (!asked()) return false
    const cache = await caches.open(SHARE_CACHE), all = await Promise.all((await cache.keys()).map((r) => cache.match(r)))
    return all.length > 0 && all.every((r) => !!r && (/^image\//.test(r.headers.get('content-type') ?? '') || /\.(jpe?g|png|webp|hei[cf])$/i.test(nameOf(r))))
  } catch { return false }
}

/** Files shared into the app on this launch (?shared=1), then cleared. */
export async function readSharedFiles(): Promise<File[]> {
  try {
    if (!asked()) return []
    const url = new URL(window.location.href)
    url.searchParams.delete('shared')
    window.history.replaceState(window.history.state, '', url.toString())
    const cache = await caches.open(SHARE_CACHE)
    const files: File[] = []
    for (const req of await cache.keys()) {
      const res = await cache.match(req)
      if (!res) continue
      files.push(new File([await res.blob()], nameOf(res), { type: res.headers.get('content-type') ?? '' }))
      await cache.delete(req)
    }
    return files
  } catch { return [] }
}
