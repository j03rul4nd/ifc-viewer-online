// One lane for each model that goes with the days: how much of it is built each week.

import { isoDay, isoOf, type Day } from '../../../../lib/workspace/build/days'
import { isMoving, type Job } from '../../../../lib/workspace/build/join'
import { weeksOf } from '../../../../lib/workspace/build/state'
import type { Lane } from './lanes'

/** With one model the bar says it already. */
export function modelLanes(job: Job, onWeek: (stream: string, monday: Day) => void): Lane[] {
  const l = job.parts.filter((p) => isMoving(p) && !p.shown!.names); if (l.length < 2) return []
  return l.map((p) => { const w = weeksOf(p.shown!.build); return { id: `model:${p.stream}`, label: p.name, kind: 'model', weeks: w.map((x) => x.going), ...(w.length ? { weeksFrom: isoOf(w[0].at) } : {}), marks: [], onWeek: (m) => { const d = isoDay(m); if (d !== null) onWeek(p.stream, d) } } })
}
