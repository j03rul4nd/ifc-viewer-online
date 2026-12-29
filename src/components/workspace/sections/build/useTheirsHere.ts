// Where one is, told to who puts things on the bar (./lanes), and what they answer.

import { useMemo, useRef } from 'react'
import { isoDay, isoOf, type Day } from '../../../../lib/workspace/build/days'
import type { Build } from '../../../../lib/workspace/build/pieces'
import { between } from '../../../../lib/workspace/build/state'
import { isMoving, partOf, type Job } from '../../../../lib/workspace/build/join'
import type { BuildViewerHandle } from './BuildViewer'
import type { Here, Theirs } from './lanes'
import { madeUp, wantsMade } from './made'
import { useTheirs } from './theirs'

interface Now { looks: boolean; job: Job; build: Build; projectId: string; day: Day; first: Day; last: Day; go: (d: Day) => void; look: (t: number) => void; take: () => void; find: (model: string, guid: string) => number; ask: BuildViewerHandle['ask'] }
export function useTheirsHere(n: Now): Theirs {
  const now = useRef(n); now.current = n
  // An order of phases has no days: nothing can be put on one.
  const { looks, job, build, projectId, first, last } = n, day = n.day > 3000 ? isoOf(n.day) : ''
  const still = useMemo<Omit<Here, 'day'>>(() => ({
    projectId, looks, first: first > 3000 ? isoOf(first) : '', last: last > 3000 ? isoOf(last) : '', moving: job.parts.filter(isMoving).map((p) => p.stream), seen: job.parts.filter((p) => p.seen).map((p) => p.stream),
    begins: (from, to) => { const a = isoDay(from), b = isoDay(to); return a === null || b === null ? [] : between(build, a, b).begins.map((i) => { const p = build.pieces[i], t = job.f.things[p.t], of = partOf(job.parts, p.t); return { guid: t.g, name: t.n, model: of.stream, delivery: of.delivery, day: isoOf(p.b0), tasks: p.tasks.map((k) => job.f.tasks[k].n) } }) },
    go: (d) => { const x = isoDay(d); if (x !== null) now.current.go(x) },
    look: (m, g) => { const i = now.current.find(m, g); if (i >= 0) now.current.look(i) },
    picture: async () => { const r = await now.current.ask('screenshot', {}); return r.ok && typeof r.data === 'string' ? fetch(r.data).then((x) => x.blob()).catch(() => null) : null },
    take: () => now.current.take(),
    has: (m, g) => now.current.find(m, g) >= 0,
  }), [looks, job, build, projectId, first, last])
  const theirs = useTheirs({ ...still, day }), made = useMemo(() => (wantsMade() ? madeUp(job.f, first, last) : null), [job, first, last])
  return made ?? theirs
}
