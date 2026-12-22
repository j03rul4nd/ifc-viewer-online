// ─── Load crash guard ─────────────────────────────────────────────────────────
// When a tab runs out of memory iOS ends the page without an event: Safari just
// reloads it. The reload then opens the same model the same way and dies again.
//
// A note is left for the tab before a model is opened and removed once it has
// been on screen for a while, or the page is left or hidden (iOS also ends tabs
// in the background: that is not our load failing). A page that finds the note
// starts in light mode: the smallest engine budget, fewer pixels, one worker
// fewer. Same idea as geo/map-crash-guard, for the model itself.

export const LOAD_CRASH_KEY = 'ifc-load-arming:v1'
export const LOAD_STABLE_MS = 15_000

type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function session(): KV | null {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null }
}

/** True once when the note is there; it is removed, so light mode is not for ever. */
export function consumeLoadCrash(store: KV | null = session()): boolean {
  try {
    if (!store || store.getItem(LOAD_CRASH_KEY) === null) return false
    store.removeItem(LOAD_CRASH_KEY)
    return true
  } catch { return false }
}

let light: boolean | null = null

/** This page started after its previous load ended the tab. Read once. */
export function startedAfterLoadCrash(): boolean {
  if (light === null) light = consumeLoadCrash()
  return light
}

let loading = false
let timer: ReturnType<typeof setTimeout> | null = null
let bound = false

function write(on: boolean): void {
  const s = session()
  try { if (on) s?.setItem(LOAD_CRASH_KEY, '1'); else s?.removeItem(LOAD_CRASH_KEY) } catch { /* storage blocked */ }
}

/** A model job has started. */
export function armLoadGuard(): void {
  startedAfterLoadCrash()   // read the old note before writing a new one
  loading = true
  if (timer) { clearTimeout(timer); timer = null }
  if (typeof document !== 'undefined') {
    if (!bound) {
      bound = true
      window.addEventListener('pagehide', () => write(false))
      document.addEventListener('visibilitychange', () => write(loading && document.visibilityState === 'visible'))
    }
    if (document.visibilityState === 'hidden') return
  }
  write(true)
}

/** Nothing is loading any more: safe after LOAD_STABLE_MS on screen. */
export function settleLoadGuard(): void {
  if (!loading) return
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => { timer = null; loading = false; write(false) }, LOAD_STABLE_MS)
}

/** Tests only. */
export function __resetLoadGuard(): void {
  light = null
  loading = false
  if (timer) clearTimeout(timer)
  timer = null
}
