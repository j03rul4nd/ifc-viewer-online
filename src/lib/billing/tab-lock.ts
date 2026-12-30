// ─── billing/tab-lock.ts ──────────────────────────────────────────────────────
// One payment being opened at a time in the whole browser. The Web Locks API
// does it without races and lets go when the tab leaves or closes; without it,
// a short-lived mark in localStorage.

const NAME = 'ifc.billing.opening'
/** Longer than the API call may take (15 s), for a tab that died. */
const TTL_MS = 20_000

type Release = () => void

function markLock(): Release | null {
  const id = `${Date.now()}-${Math.random()}`
  const read = () => { try { return JSON.parse(localStorage.getItem(NAME) ?? 'null') as { id: string; until: number } | null } catch { return null } }
  try {
    const held = read()
    if (held && held.until > Date.now()) return null
    localStorage.setItem(NAME, JSON.stringify({ id, until: Date.now() + TTL_MS }))
  } catch { return () => {} } // no storage: only this tab's own lock
  const release = () => {
    window.removeEventListener('pagehide', release)
    if (read()?.id === id) { try { localStorage.removeItem(NAME) } catch { /* private mode */ } }
  }
  window.addEventListener('pagehide', release)
  return release
}

/** A way to let go, or null when another tab is opening a payment. */
export function takeTabLock(): Release | null | Promise<Release | null> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (!locks?.request) return markLock()
  return new Promise((resolve) => {
    locks.request(NAME, { ifAvailable: true }, (lock) => {
      if (!lock) { resolve(null); return undefined }
      return new Promise<void>((done) => resolve(() => done()))
    }).catch(() => resolve(markLock()))
  })
}
