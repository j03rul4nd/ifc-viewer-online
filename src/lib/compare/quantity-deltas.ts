// ─── compare/quantity-deltas.ts ───────────────────────────────────────────────
// DIFF-1: aggregate quantities per IFC class across two revisions — element
// count and mesh volume (m³), before / after / delta. Pure, from the snapshots.
// Area is not here: the geometry fingerprint has no surface area, and a box
// footprint would overstate it. Volume is summed only where it was measured;
// `volumeMeasured` says how many elements carried one, so a partial sum is visible.

import type { ModelSnapshot } from './types'

export interface QuantityRow {
  ifcClass: string
  countBefore: number
  countAfter: number
  volumeBefore: number
  volumeAfter: number
  /** Elements (both sides) whose volume was measured / all elements of the class. */
  volumeMeasured: number
  volumeTotal: number
  /** The same per version: a volume that lacks more elements on one side is not a difference. Absent in rows saved before. */
  measuredBefore?: number
  measuredAfter?: number
  /** Of the volume, what the files draw twice in the same place. Absent when nothing is. */
  twiceBefore?: number
  twiceAfter?: number
  /** The elements without a volume are the same ones in both versions, by GlobalId. */
  sameUnmeasured?: boolean
}

const SKIP = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|SPACE|FACILITY|FACILITYPART|BRIDGE|ROAD|RAILWAY|MARINEFACILITY|OPENINGELEMENT|ANNOTATION|GRID)$/

export function quantityDeltas(base: readonly ModelSnapshot[], head: readonly ModelSnapshot[]): QuantityRow[] {
  const rows = new Map<string, QuantityRow>(), unmeasured = new Map<QuantityRow, [Set<string>, Set<string>]>()
  const add = (snaps: readonly ModelSnapshot[], after: boolean): void => {
    for (const s of snaps) {
      for (const el of s.elements) {
        const cls = el.ifcClass.toUpperCase()
        if (SKIP.test(cls)) continue
        const r = rows.get(cls) ?? { ifcClass: el.ifcClass, countBefore: 0, countAfter: 0, volumeBefore: 0, volumeAfter: 0, volumeMeasured: 0, volumeTotal: 0, measuredBefore: 0, measuredAfter: 0 }
        rows.set(cls, r)
        r.volumeTotal++
        const v = el.geo?.v
        const ok = typeof v === 'number' && Number.isFinite(v) && v > 0
        if (ok) { r.volumeMeasured++; if (after) r.measuredAfter!++; else r.measuredBefore!++ }
        else { const u = unmeasured.get(r) ?? [new Set<string>(), new Set<string>()]; unmeasured.set(r, u); u[after ? 1 : 0].add(el.globalId ?? `#${after}${el.expressId}`) }
        if (after) { r.countAfter++; if (ok) r.volumeAfter += v! }
        else { r.countBefore++; if (ok) r.volumeBefore += v! }
        const t = el.geo?.t
        if (ok && t) { if (after) r.twiceAfter = (r.twiceAfter ?? 0) + t; else r.twiceBefore = (r.twiceBefore ?? 0) + t }
      }
    }
  }
  add(base, false)
  add(head, true)
  const round = (x: number): number => Math.round(x * 1000) / 1000
  const same = (r: QuantityRow): boolean => { const u = unmeasured.get(r); return !u || (u[0].size === u[1].size && [...u[0]].every((g) => u[1].has(g))) }
  return [...rows.values()]
    .map((r) => ({ ...r, volumeBefore: round(r.volumeBefore), volumeAfter: round(r.volumeAfter), sameUnmeasured: same(r) }))
    .sort((a, b) => Math.abs(b.volumeAfter - b.volumeBefore) - Math.abs(a.volumeAfter - a.volumeBefore)
      || Math.abs(b.countAfter - b.countBefore) - Math.abs(a.countAfter - a.countBefore)
      || a.ifcClass.localeCompare(b.ifcClass))
}

/** Rows where something changed (count or volume). */
export function changedQuantities(rows: readonly QuantityRow[]): QuantityRow[] {
  return rows.filter((r) => r.countBefore !== r.countAfter || Math.abs(r.volumeAfter - r.volumeBefore) >= 0.001)
}
