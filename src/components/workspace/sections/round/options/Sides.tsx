// The current version and its options, one beside the other and from the same
// place: only the pictures, for whoever has them in front in a meeting. The rows
// and the decision are of their own page.

import { useMemo, type ReactNode } from 'react'
import { latestIn, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import { useR } from '../strings'
import { markedOf, piecesOf } from './facts'
import type { Lane } from './lanes'
import Picture from './Picture'
import { useAgainst } from './useAgainst'
import { useHere } from './useHere'
import { letterText } from './words'

export default function Sides({ project: p, stream, lanes, children }: { project: Project; stream: string; lanes: readonly Lane[]; /** What is said under each one; null is the current version. */ children: (lane: Lane | null) => ReactNode }) {
  const r = useR(), current = latestIn(p, stream), versions = lanes.map((l) => l.last!), { of } = useAgainst(p, stream, versions), gots = versions.map((d) => of(d.id)), here = useHere([...(current ? [current] : []), ...versions]) ?? []
  const rounds = gots.map((g) => (g.is === 'done' ? g.round : null)), done = rounds.map((x, i) => `${versions[i].id}${x?.at ?? ''}`).join(), working = gots.some((g) => g.is === 'working')
  // Once for all of them: each one that ended would change the place from where all are seen.
  const marks = useMemo(() => (working ? undefined : markedOf(versions.map((d, i) => [d, rounds[i]]))), [done, working]) // eslint-disable-line react-hooks/exhaustive-deps
  const all: Array<[Delivery, Lane | null, number]> = [...(current ? [[current, null, -1] as [Delivery, null, number]] : []), ...lanes.map((l, i) => [l.last!, l, i] as [Delivery, Lane, number])]
  return (
    <ul data-testid="sides" className={`grid gap-x-6 gap-y-8 sm:grid-cols-2 ${all.length > 2 ? 'xl:grid-cols-3' : ''}`}>
      {all.map(([d, l, i]) => <li key={d.id} className="min-w-0"><Picture project={p} d={d} all={here} marks={marks} got={i < 0 ? null : gots[i]} pieces={i >= 0 && rounds[i] ? piecesOf(rounds[i]!) : null} name={l ? letterText(r, l) : d.label} /><div className="mt-3">{children(l)}</div></li>)}
    </ul>
  )
}
