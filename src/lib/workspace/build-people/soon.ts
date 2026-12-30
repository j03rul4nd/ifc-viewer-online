// What begins soon in a project, by what was already read of its models: no file
// is opened for it, and a plan that nobody has looked at here says nothing.

import type { Row } from '../../evidence/rows'
import { isoOf, type Day } from '../build/days'
import { isMoving, joined, partOf, type One } from '../build/join'
import { buildKept } from '../build/run'
import { saidOf, shownOf } from '../build/said'
import { between } from '../build/state'
import { newest } from '../projects/lines'
import { streamOf, type Project } from '../projects/model'
import type { Beginning } from './way'

export async function beginSoon(project: Project, rows: readonly Row[], still: readonly string[], from: Day, days: number): Promise<Beginning[]> {
  const ones: One[] = []
  for (const d of newest(project)) {
    const f = await buildKept(d.sha256).catch(() => null), stream = streamOf(d); if (!f) continue
    const s = shownOf(f, saidOf(rows, stream)); if (!s || s === 'ask' || s.names) continue
    ones.push({ stream, delivery: d.id, name: '', f, shown: s, seen: true, moves: !still.includes(stream) })
  }
  const job = joined(ones), build = job.shown?.build; if (!build || !job.parts.some(isMoving)) return []
  return between(build, from, from + days - 1).begins.map((i) => { const p = build.pieces[i], t = job.f.things[p.t]; return { guid: t.g, name: t.n, model: partOf(job.parts, p.t).stream, day: isoOf(p.b0), tasks: p.tasks.map((k) => job.f.tasks[k].n) } })
}
