// ─── Load crash guard ─────────────────────────────────────────────────────────
// When a tab runs out of memory iOS ends the page without an event: Safari just
// reloads it. A page opened from a `?model=` link then opens the same model the
// same way, dies again, and goes on until Safari gives up on the site.
//
// A note is left for the tab before a model is opened and removed when the page
// is left or hidden (iOS also ends tabs in the background: not our doing), or
// once the models have been on screen for a while. On a device whose tabs die
// from memory it stays as long as a model is open: orbiting can be the last
// straw too. A page that starts and finds the note counts one strike:
//
//   1 strike    light mode for the rest of the tab's life: smallest engine
//               budget, fewer pixels, lower size limits (device-profile).
//   2 strikes   …and nothing opens by itself: the model waits for "Try anyway".
//
// A load that lasts brings it back to one strike, never to none: the device is
// the same, and going back to full mode would only alternate crash and rescue.
// sessionStorage: it is about this tab, and it ends with it.

import { createLogger } from '../logger'

const log = createLogger('CrashGuard')

export const LOAD_CRASH_KEY = 'ifc-load-arming:v1'
export const LOAD_STRIKES_KEY = 'ifc-load-strikes:v1'
export const LOAD_STABLE_MS = 15_000
export const STRIKES_TO_HOLD = 2

type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface LoadCrashState {
  /** This very start follows a load that ended the tab. */
  crashed: boolean
  /** Loads that ended this tab since one lasted. */
  strikes: number
}

function session(): KV | null {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null }
}

/** Read the note the previous page left, and count it. Pure over `store`. */
export function readLoadCrash(store: KV | null = session()): LoadCrashState {
  try {
    if (!store) return { crashed: false, strikes: 0 }
    const crashed = store.getItem(LOAD_CRASH_KEY) !== null
    const before = Math.max(0, Math.floor(Number(store.getItem(LOAD_STRIKES_KEY))) || 0)
    if (!crashed) return { crashed, strikes: before }
    store.removeItem(LOAD_CRASH_KEY)
    store.setItem(LOAD_STRIKES_KEY, String(before + 1))
    return { crashed, strikes: before + 1 }
  } catch { return { crashed: false, strikes: 0 } }
}

let state: LoadCrashState | null = null

function current(): LoadCrashState {
  if (state === null) {
    state = readLoadCrash()
    if (state.crashed) log.warn(`the previous page died with a model open (strike ${state.strikes})`)
  }
  return state
}

/** Light mode: a load has ended this tab before. */
export function startedAfterLoadCrash(): boolean { return current().strikes > 0 }

/** The tab has just died again: do not open anything the user did not ask for now. */
export function shouldHoldAutoLoad(): boolean {
  const s = current()
  return s.crashed && s.strikes >= STRIKES_TO_HOLD
}

/** This start is the one to tell the user about (later ones in the tab are not news). */
export function justCrashed(): boolean { return current().crashed }

let armed = false
let timer: ReturnType<typeof setTimeout> | null = null
let bound = false

function write(on: boolean): void {
  const s = session()
  try { if (on) s?.setItem(LOAD_CRASH_KEY, '1'); else s?.removeItem(LOAD_CRASH_KEY) } catch { /* storage blocked */ }
}

const visible = (): boolean => typeof document === 'undefined' || document.visibilityState !== 'hidden'

function clearTimer(): void {
  if (timer) clearTimeout(timer)
  timer = null
}

/** A model job has started. */
export function armLoadGuard(): void {
  current()   // read the old note before writing a new one
  armed = true
  clearTimer()
  if (!bound && typeof document !== 'undefined') {
    bound = true
    window.addEventListener('pagehide', () => write(false))
    // Back from the back/forward cache, with the model still open.
    window.addEventListener('pageshow', () => { if (armed && visible()) write(true) })
    document.addEventListener('visibilitychange', () => write(armed && visible()))
  }
  if (visible()) write(true)
}

/** Nothing is loading any more. `keep`: this device can still die with the model open. */
export function settleLoadGuard(keep = false): void {
  if (!armed) return
  clearTimer()
  timer = setTimeout(() => {
    timer = null
    const s = current()
    if (s.strikes > 1) {
      s.strikes = 1
      try { session()?.setItem(LOAD_STRIKES_KEY, '1') } catch { /* storage blocked */ }
    }
    if (!keep) disarmLoadGuard()
  }, LOAD_STABLE_MS)
}

/** No model is open or loading. */
export function disarmLoadGuard(): void {
  clearTimer()
  armed = false
  write(false)
}

/** Tests only: a new page in the same tab. */
export function __resetLoadGuard(): void {
  state = null
  armed = false
  clearTimer()
}
