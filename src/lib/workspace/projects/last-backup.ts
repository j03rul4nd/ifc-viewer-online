// When the last copy of the projects and issues was made in this browser, and
// whether it is time for another: they live only here, and a browser can be
// cleared by anybody.

import { useSyncExternalStore } from 'react'

const KEY = 'ifc:workspace-last-backup:v1'
const DAY = 86_400_000
/** Work older than this without a copy is worth a line in the overview. */
export const REMIND_AFTER_DAYS = 7
/** With no copy at all, a week of work is too much to lose: it is said the day after. */
export const FIRST_COPY_DAYS = 1

const subs = new Set<() => void>()

/** ISO date and time, or null when there is none (or it cannot be read). */
export function lastBackup(): string | null {
  try { const v = localStorage.getItem(KEY); return v && Number.isFinite(Date.parse(v)) ? v : null } catch { return null }
}
export function markBackup(at: string): void {
  if (!Number.isFinite(Date.parse(at))) return
  try { localStorage.setItem(KEY, at) } catch { /* it only reminds sooner */ }
  subs.forEach((s) => s())
}
export const useLastBackup = (): string | null => useSyncExternalStore((cb) => {
  const other = (e: StorageEvent): void => { if (e.key === KEY || e.key === null) cb() }
  subs.add(cb); addEventListener('storage', other)
  return () => { subs.delete(cb); removeEventListener('storage', other) }
}, lastBackup, () => null)

/** There is work the last copy does not have, and a week has gone by since that copy (or since the first work, without one: `first` days, then). */
export function backupDue(last: string | null, work: ReadonlyArray<{ created: string; updated: string }>, now = Date.now(), first = REMIND_AFTER_DAYS): boolean {
  const ms = (s: string): number => Date.parse(s) || now
  const missing = last ? work.filter((w) => ms(w.updated) > ms(last)) : work
  if (!missing.length) return false
  const since = last ? ms(last) : Math.min(...missing.map((w) => ms(w.created)))
  return now - since >= (last ? REMIND_AFTER_DAYS : first) * DAY
}
