// What an inspection takes away: a row for each thing that was looked at, in
// the order one comes to them along the axis, with what was seen the last time.
// Which thing a photo is of is said by a person: it is never deduced here.

/** A photo of a visit. `of`: the element that somebody said it shows. */
export interface Looked { id: string; visit: string; note: string; of: string | null; /** The visit, by its place among them, in whose report somebody said that it is mended or needs no more watching. */ settled?: number; /** How serious a person said that it is; 'none', that it is no damage: that is not watched. */ level?: Level; /** Along the axis, and to its side. Null: nobody knows where it was taken. */ at: Span | null }
export const LEVELS = ['none', 'slight', 'serious', 'urgent'] as const
export type Level = (typeof LEVELS)[number]
export interface Span { from: number; to: number; /** Metres to the right of the axis; to the left, less than zero. */ off: number }
export interface InspectionRow {
  /** Null: photos of a place, of which nobody has said what they show. */
  of: string | null
  at: Span | null
  now: Looked[]
  /** The visits before this one that wrote something of it that is still open, from the newest: rust does not mend a crack. When there is none, the last one that looked at it; `solved`: what it wrote was mended then. */
  before: Array<{ visit: string; photos: Looked[]; solved?: true }>
  /** Said in this report to be mended: the photos that hold the note. The next one does not bring them. */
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
  const nth = (p: Looked): number => order.get(p.visit)!
  /** Each note is closed by itself, and only from the report after the one where it was said. */
  const closed = (p: Looked): boolean => p.settled !== undefined && p.settled < here, open = (p: Looked): boolean => !!p.note.trim() && p.level !== 'none' && !closed(p)
  const settled = (of: string): { settled?: string[] } => { const l = photos.filter((p) => p.of === of && p.settled === here && (order.get(p.visit) ?? Infinity) <= here).map((p) => p.id); return l.length ? { settled: l } : {} }
  const last = (of: string): InspectionRow['before'] => {
    const l = old.filter((p) => p.of === of), still = [...new Set(l.filter(open).map(nth))].sort((a, b) => b - a)
    // Of a visit with something open, not what was already mended.
    if (still.length) return still.map((v) => ({ visit: visits[v], photos: l.filter((p) => nth(p) === v && !closed(p)) }))
    const v = l.reduce((a, p) => Math.max(a, nth(p)), -1), photos_ = l.filter((p) => nth(p) === v), wrote = photos_.filter((p) => p.note.trim() && p.level !== 'none')
    return v < 0 ? [] : [{ visit: visits[v], photos: photos_, ...(wrote.length && wrote.every(closed) ? { solved: true as const } : {}) }]
  }
  const rows: InspectionRow[] = [], byThing = new Map<string, Looked[]>()
  for (const p of mine) if (p.of) byThing.set(p.of, [...(byThing.get(p.of) ?? []), p])
  for (const [of, now] of byThing) { const before = last(of); rows.push({ of, at: spanOf(of) ?? around(now) ?? around(before.flatMap((b) => b.photos)), now, before, ...settled(of) }) }
  // Without a word written, only the ones of the last visit in which somebody said what the photos were of.
  const from = old.reduce((a, p) => Math.max(a, order.get(p.visit)!), -1)
  for (const of of new Set(old.map((p) => p.of!))) {
    if (byThing.has(of)) continue
    const before = last(of), at = order.get(before[0].visit)!, mended = Math.max(-1, ...old.flatMap((p) => (p.of === of && closed(p) ? [p.settled!] : [])))
    if (!before.some((b) => b.photos.some(open)) && (at !== from || at <= mended)) continue
    rows.push({ of, at: spanOf(of) ?? around(before.flatMap((b) => b.photos)), now: [], before, ...settled(of) })
  }
  // The rest by where they were taken, one after another along the axis.
  const loose = mine.filter((p) => !p.of && p.at).sort((a, b) => a.at!.from - b.at!.from)
  let group: Looked[] = []
  const close = (): void => { if (group.length) rows.push({ of: null, at: around(group), now: group, before: [] }); group = [] }
  for (const p of loose) { if (group.length && p.at!.from - group[0].at!.from > SAME_PLACE_M) close(); group.push(p) }
  close()
  rows.sort((a, b) => (a.at && b.at ? a.at.from - b.at.from || a.at.off - b.at.off : a.at ? -1 : b.at ? 1 : 0))
  const lost = mine.filter((p) => !p.of && !p.at); if (lost.length) rows.push({ of: null, at: null, now: lost, before: [] })
  return rows
}
function around(l: readonly Looked[]): Span | null {
  const at = l.flatMap((p) => (p.at ? [p.at] : [])); if (!at.length) return null
  // Of several, the side of the nearest to the axis: it is the one that says least.
  return { from: Math.min(...at.map((s) => s.from)), to: Math.max(...at.map((s) => s.to)), off: at.reduce((a, s) => (Math.abs(s.off) < Math.abs(a) ? s.off : a), Infinity) }
}
