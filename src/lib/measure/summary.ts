// ─── summary ──────────────────────────────────────────────────────────────────
// What a list of measurements adds up to: lengths, areas, volumes and how many
// requirements hold. Pure, SI. One place, so the panel, the phone and the
// report can never give three different totals.

import { checkItem, volumeOf } from './checks'
import type { MeasureItem } from './measure-types'

export interface MeasureSummary {
  count: number
  length: { total: number; count: number }
  area: { total: number; count: number }
  volume: { total: number; count: number }
  checks: { pass: number; fail: number }
}

const add = (a: { total: number; count: number }, v: number): void => { if (Number.isFinite(v)) { a.total += v; a.count++ } }

export function summarize(items: readonly MeasureItem[]): MeasureSummary {
  const s: MeasureSummary = {
    count: items.length, length: { total: 0, count: 0 }, area: { total: 0, count: 0 }, volume: { total: 0, count: 0 }, checks: { pass: 0, fail: 0 },
  }
  for (const i of items) {
    const extrusion = i.kind === 'area' ? i.extrusion ?? null : null
    // Dimensions annotate a drawing: adding them up would count the same wall twice.
    if (i.kind === 'distance' || i.kind === 'path') add(s.length, i.value)
    if (i.kind === 'area') {
      add(s.area, i.value)
      if (extrusion) add(s.volume, volumeOf(i.value, extrusion))
    }
    if (i.requirement) {
      const r = checkItem(i, i.requirement, extrusion)
      if (r.status === 'pass') s.checks.pass++
      else if (r.status === 'fail') s.checks.fail++
    }
  }
  return s
}

/** Whether there is something to show: two of a kind to add up, or a requirement to answer. */
export function worthShowing(s: MeasureSummary): boolean {
  return s.length.count > 1 || s.area.count > 1 || s.volume.count > 0 || s.checks.pass + s.checks.fail > 0
}
