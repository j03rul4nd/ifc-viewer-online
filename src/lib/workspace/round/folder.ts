// ─── What has arrived in a folder ────────────────────────────────────────────
// Pure but for the first and last letters of a file, which whoever calls gives.
// Models come by Drive or a shared disk: they are written little by little, and
// half a file is a model with half its walls. So one is ready only when it has
// stopped growing and it ends as an IFC ends.

export interface Entry {
  name: string
  size: number
  /** Milliseconds, as the disk says. */
  date: number
  /** How it starts and how it ends. Throws while it cannot be read. */
  ends: () => Promise<readonly [start: string, end: string]>
}
interface Seen { size: number; date: number; /** Since when it has not changed. */ since: number; is: 'new' | 'ready' | 'odd' }
export interface Before { at: number; files: ReadonlyMap<string, Seen> }
export interface Look<E extends Entry = Entry> {
  ready: E[]
  /** Still arriving. */
  waiting: E[]
  /** Quiet for two minutes, and it does not start and end as an IFC. */
  odd: E[]
  before: Before
}

export const STEADY = 3000
const LATE = 120_000
/** More than this without looking (a laptop that slept, a tab that was hidden): what was seen then does not count as a look of now. */
const GAP = 30_000

/** The ones of the folder that are looked at: the IFC files, and not what a program keeps beside them while it writes. */
export const isWatched = (name: string): boolean => /\.ifc$/i.test(name) && !/^[.~]/.test(name)
/** The same file, as long as nobody touches it. */
export const keyOf = (e: Pick<Entry, 'name' | 'size' | 'date'>): string => `${e.name}|${e.size}|${e.date}`

export async function look<E extends Entry>(entries: readonly E[], before: Before | null, now: number): Promise<Look<E>> {
  const slept = !before || now < before.at || now - before.at > GAP, files = new Map<string, Seen>(), out: Look<E> = { ready: [], waiting: [], odd: [], before: { at: now, files } }
  for (const e of entries) {
    if (!isWatched(e.name)) continue
    const was = before?.files.get(e.name), same = !!was && was.size === e.size && was.date === e.date
    const seen: Seen = same && (was.is !== 'new' || !slept) ? { ...was } : { size: e.size, date: e.date, since: now, is: 'new' }
    files.set(e.name, seen)
    if (seen.is === 'new' && now - seen.since >= STEADY) {
      const late = now - seen.since >= LATE
      try {
        const [start, end] = await e.ends(), starts = /^\ufeff?\s*ISO-10303-21/.test(start)
        // Some programs leave the last line out: it is taken when it is clear that nothing else is coming.
        if (starts && (/END-ISO-10303-21\s*;?\s*$/.test(end) || (late && /ENDSEC\s*;\s*$/.test(end)))) seen.is = 'ready'; else if (late) seen.is = 'odd'
      } catch { /* somebody is still writing it */ }
    }
    out[seen.is === 'new' ? 'waiting' : seen.is].push(e)
  }
  return out
}
