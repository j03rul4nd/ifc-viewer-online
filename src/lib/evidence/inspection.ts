// What an inspection takes away: a row for each thing that was looked at, in
// the order one comes to them along the axis, with what was seen the last time.
// Which thing a photo is of is said by a person: it is never deduced here.

/** A photo of a visit. `of`: the element that somebody said it shows. */
export interface Looked { id: string; visit: string; note: string; of: string | null; /** The visit, by its place among them, in whose report somebody said that it is mended or needs no more watching. */ settled?: number; /** Along the axis, and to its side. Null: nobody knows where it was taken. */ at: Span | null }
export interface Span { from: number; to: number; /** Metres to the right of the axis; to the left, less than zero. */ off: number }
export interface InspectionRow {
  /** Null: photos of a place, of which nobody has said what they show. */
  of: string | null
  at: Span | null
  now: Looked[]
  /** The last visit before this one that looked at the same element, or the last that wrote something of it that is still open. */
  before: { visit: string; photos: Looked[] } | null
  /** Said in this report to be mended: the photos that hold it. The next one does not bring it. */
  settled?: string[]
}

/** Photos of the same place, when nobody has said of what they are: those taken less than this along the axis. */
export const SAME_PLACE_M = 5

/**
 * `visits`: from the oldest to the newest. `spanOf`: where an element is along the axis; null when it is not in the models of today.
 * What was looked at the last time and not now has its row too, with `now` empty: that is what is left to look at. And so has
 * whatever was written of a thing the last time somebody looked at it, however long ago: a crack does not close because nobody went.
 */
export function inspectionOf(photos: readonly Looked[], visit: string, visits: readonly string[], spanOf: (of: string) => Span | null): InspectionRow[] {
  const order = new Map(visits.map((v, i) => [v, i])), here = order.get(visit); if (here === undefined) return []
  const mine = photos.filter((p) => p.visit === visit), old = photos.filter((p) => p.of && (order.get(p.visit) ?? here) < here)
  /** What was said to be mended closes what was written until then; said in this report, it is still in it. */
  const closed = (of: string): number => photos.reduce((a, p) => (p.of === of && p.settled !== undefined && p.settled < here ? Math.max(a, p.settled) : a), -1)
  const settled = (of: string): { settled?: string[] } => { const l = photos.filter((p) => p.of === of && p.settled === here && (order.get(p.visit) ?? Infinity) <= here).map((p) => p.id); return l.length ? { settled: l } : {} }
  /** The last time, or the last time that something was written of it and nobody has closed: a photo without a word does not mend a crack. */
  const last = (of: string): InspectionRow['before'] => {
    const l = old.filter((p) => p.of === of), in_ = (v: number): Looked[] => l.filter((p) => order.get(p.visit) === v), top = (x: readonly Looked[]): number => x.reduce((a, p) => Math.max(a, order.get(p.visit)!), -1)
    const v = top(l), end = closed(of), w = top(l.filter((p) => p.note.trim() && order.get(p.visit)! > end)), at = w >= 0 ? w : v; return at < 0 ? null : { visit: visits[at], photos: in_(at) }
  }
  const rows: InspectionRow[] = [], byThing = new Map<string, Looked[]>()
  for (const p of mine) if (p.of) byThing.set(p.of, [...(byThing.get(p.of) ?? []), p])
  for (const [of, now] of byThing) { const before = last(of); rows.push({ of, at: spanOf(of) ?? around(now) ?? around(before?.photos ?? []), now, before, ...settled(of) }) }
  // Without a word written, only the ones of the last visit in which somebody said what the photos were of.
  const from = old.reduce((a, p) => Math.max(a, order.get(p.visit)!), -1)
  for (const of of new Set(old.map((p) => p.of!))) {
    if (byThing.has(of)) continue
    const before = last(of)!, end = closed(of), at = order.get(before.visit)!
    if (at <= end || !(at === from || before.photos.some((p) => p.note.trim()))) continue
    rows.push({ of, at: spanOf(of) ?? around(before.photos), now: [], before, ...settled(of) })
  }
  // The rest by where they were taken, one after another along the axis.
  const loose = mine.filter((p) => !p.of && p.at).sort((a, b) => a.at!.from - b.at!.from)
  let group: Looked[] = []
  const close = (): void => { if (group.length) rows.push({ of: null, at: around(group), now: group, before: null }); group = [] }
  for (const p of loose) { if (group.length && p.at!.from - group[0].at!.from > SAME_PLACE_M) close(); group.push(p) }
  close()
  rows.sort((a, b) => (a.at && b.at ? a.at.from - b.at.from || a.at.off - b.at.off : a.at ? -1 : b.at ? 1 : 0))
  const lost = mine.filter((p) => !p.of && !p.at); if (lost.length) rows.push({ of: null, at: null, now: lost, before: null })
  return rows
}
function around(l: readonly Looked[]): Span | null {
  const at = l.flatMap((p) => (p.at ? [p.at] : [])); if (!at.length) return null
  // Of several, the side of the nearest to the axis: it is the one that says least.
  return { from: Math.min(...at.map((s) => s.from)), to: Math.max(...at.map((s) => s.to)), off: at.reduce((a, s) => (Math.abs(s.off) < Math.abs(a) ? s.off : a), Infinity) }
}
