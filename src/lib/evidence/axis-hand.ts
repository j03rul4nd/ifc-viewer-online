// ─── An axis that a person draws ─────────────────────────────────────────────
// Most files bring no axis. A person presses where it goes and says the number
// of where it begins. Of the last point the number can be said too: it tells
// which way they count, and it is compared with the line. The line is never
// stretched to agree: how much they differ is said.

import { isAxis, lengthOf, type Axis } from './axis'
import { valueOf, type Row } from './rows'

/** As it is kept (kind `axis`). `level`: where it was drawn, so that it goes with it if its metres change. */
export interface HandAxis { name: string; facing: string; path: Array<[number, number]>; /** What the ground says where it begins, and where it ends if somebody knows. Null: nobody said it, and it is counted from zero. */ first: number | null; last: number | null; level: string; off?: true }

export const handAxis = (v: Partial<HandAxis>): Axis => ({
  name: v.name ?? '', facing: v.facing ?? '', path: (v.path ?? []).map(([x, y]) => [x, y, null]),
  stations: [{ m: 0, says: v.first ?? 0, dir: typeof v.first === 'number' && typeof v.last === 'number' && v.last < v.first ? -1 : 1 }],
})
/** Metres between the two numbers, and of the line. Null: it is not known, or they agree within one metre and one in a hundred. */
export function apart(v: Pick<HandAxis, 'path' | 'first' | 'last'>): { said: number; drawn: number } | null {
  if (v.first === null || v.last === null || v.path.length < 2) return null
  const said = Math.abs(v.last - v.first), drawn = lengthOf(handAxis(v))
  return Math.abs(said - drawn) > Math.max(1, drawn / 100) ? { said, drawn } : null
}
export function handAxes(rows: readonly Row[]): Array<HandAxis & { id: string; axis: Axis }> {
  return rows.flatMap((r) => {
    if (r.kind !== 'axis') return []
    const v = valueOf(r as Row<'axis'>); if (!v || v.off || !Array.isArray(v.path)) return []
    const axis = handAxis(v); return isAxis(axis) ? [{ name: '', facing: '', first: null, last: null, level: '', ...v, path: v.path, id: r.id, axis }] : []
  }).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) || (a.id < b.id ? -1 : 1))
}
