// ─── Whether the company can be reached, and since when it cannot ────────────
// One answer for every page. It comes from the two questions that are asked all
// the time (the shared projects, and what waits for me): one thing that fails by
// itself does not say that the server is down.

import { useSyncExternalStore } from 'react'
import type { PaidErrorCode } from '../../cloud/paid-client'

/** `net`: this computer has no connection. `server`: it has, and ours does not answer. */
export interface Away { why: 'net' | 'server'; since: number }
let state: Away | null = null
const failing = new Map<Asked, Away['why']>()
const subs = new Set<() => void>()
const set = (v: Away | null): void => { if (v?.why === state?.why) return; state = v && { why: v.why, since: state?.since ?? v.since }; subs.forEach((f) => f()) }
export const awayNow = (): Away | null => state
export const onAway = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useAway = (): Away | null => useSyncExternalStore(onAway, awayNow, () => null)

/** The answers that say nothing of who asks: the server is there and cannot, or nobody heard. */
export const isAway = (code: PaidErrorCode): boolean => code === 'network' || code === 'internal' || code === 'rate_limited'
type Asked = 'shared' | 'together'
/** What one of the two questions got. Both have to be answered to say that it is over. */
export function answered(asked: Asked, code: PaidErrorCode | null): void {
  if (code === null || !isAway(code)) { failing.delete(asked); const left = [...failing.values()][0]; set(left ? { why: left, since: Date.now() } : null); return }
  // Told to wait a moment: it is there.
  if (code === 'rate_limited') return
  // With a net that leads nowhere it is also true that our server has not answered; that there is no net is only said when the browser knows it.
  const why = code === 'network' && typeof navigator !== 'undefined' && navigator.onLine === false ? 'net' : 'server'
  failing.set(asked, why); set({ why, since: Date.now() })
}
/** Said by the browser: nobody waits for a question to fail. */
export const netGone = (): void => set({ why: 'net', since: Date.now() })
