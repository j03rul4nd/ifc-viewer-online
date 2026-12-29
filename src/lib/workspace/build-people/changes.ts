// ─── What has changed in the days of the job ─────────────────────────────────
// Who brought other days, who said which plan counts, and who moved a day or the
// stretch of a stage. It reads the lines that are kept already: nothing is
// written for it. Pure.

import type { Line, Row } from '../../evidence/rows'
import { daysId, type DaysSaid } from '../build/said'
import { PLAN_ROW, type PlanSaid } from '../build/plans'
import { issueIn, workIn, type Entry } from '../work/work-all'

export type Change = { at: string; by: string } & (
  | { what: 'days'; /** Its line in the rows: what undoes it. */ line: string; /** The table or the property; '' = the days of the file again. */ label: string; streams: string[]; undone: boolean }
  | { what: 'plan'; line: string; label: string; undone: boolean }
  | { what: 'due'; key: string; to: string; was: string | null })

export function changesOf(rows: readonly Row[], entries: readonly Entry[]): Change[] {
  const out: Change[] = [], turns = new Map<string, Extract<Change, { what: 'days' }>>()
  for (const r of rows) {
    if (r.kind === 'days') for (const l of r.said as Array<Line<DaysSaid>>) {
      const label = l.set.from === 'table' ? l.set.file ?? '' : l.set.from === 'property' ? l.set.name ?? '' : '', stream = l.set.stream ?? r.id.slice(daysId('').length), had = turns.get(l.id)
      // One table may bring the days of three models: that is one change.
      if (had) { if (!had.streams.includes(stream)) had.streams.push(stream); if (!had.label) had.label = label } else turns.set(l.id, { what: 'days', at: l.at, by: l.by, line: l.id, label, streams: [stream], undone: !!l.undone })
    }
    if (r.kind === 'plan' && r.id === PLAN_ROW) for (const l of r.said as Array<Line<PlanSaid>>) if (l.set.plan) out.push({ what: 'plan', at: l.at, by: l.by, line: l.id, label: l.set.gone ? '' : l.set.name ?? '', undone: !!l.undone })
  }
  out.push(...turns.values())
  for (const e of entries) {
    const i = issueIn(e), w = workIn(e), l = i ? i.events.flatMap((x) => (x.what === 'due' ? [{ at: x.at, by: x.by, to: x.to ?? '' }] : [])) : w ? w.events.flatMap((x) => (x.what === 'due' ? [{ at: x.at, by: x.who, to: x.to ?? '' }] : [])) : []
    // The day it had before the first change is not in its history.
    l.forEach((x, k) => out.push({ what: 'due', at: x.at, by: x.by, key: e.key, to: x.to, was: k ? l[k - 1].to : null }))
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
}
