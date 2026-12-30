// Days since the previous visit, for `return_session`. Kept on this device.

const LAST_VISIT_KEY = 'ifcv.lastVisit'

/**
 * Days since the previous visit, or null on a first visit / same session.
 * Updates the stored last visit. Pure core in `daysBetween`.
 */
export function daysBetween(prev: number, now: number): number {
  return Math.max(0, Math.floor((now - prev) / 86_400_000))
}

export function takeReturnSession(now = Date.now()): number | null {
  try {
    if (sessionStorage.getItem('ifcv.returnCounted') === '1') return null
    sessionStorage.setItem('ifcv.returnCounted', '1')
    const prev = Number(localStorage.getItem(LAST_VISIT_KEY))
    localStorage.setItem(LAST_VISIT_KEY, String(now))
    return Number.isFinite(prev) && prev > 0 ? daysBetween(prev, now) : null
  } catch {
    return null
  }
}
