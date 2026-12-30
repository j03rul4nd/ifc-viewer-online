// What was left fixed in a graph, in the address: going to one of its things and
// coming back lands on the same graph and the same point.

import { useCallback, useState } from 'react'
import type { Answer } from '../../../lib/workspace/figures/types'
import type { Spot } from './Graph'

const NAME = 'at', CUT = '~'
const read = (id: string): string[] | null => { if (typeof location === 'undefined') return null; const l = (new URLSearchParams(location.search).get(NAME) ?? '').split(CUT); return l[0] === id && l.length === 3 ? l : null }
/** Whether this graph is the one that the address speaks of: what hides it is opened. */
export const isKept = (id: string): boolean => !!read(id)
/** The window it was in is closed: a reload does not open it again. */
export const letGo = (): void => { const id = new URLSearchParams(location.search).get(NAME)?.split(CUT)[0]; if (id) write(id, null) }
function write(id: string, to: string | null): void {
  const q = new URLSearchParams(location.search); if (to === null && !read(id)) return
  if (to === null) q.delete(NAME); else q.set(NAME, [id, to].join(CUT))
  const s = q.toString(); history.replaceState(history.state, '', `${location.pathname}${s ? `?${s}` : ''}${location.hash}`)
}
/** The point by its name and not by its number: another version may have come since. */
export function useKept(id: string, a: Answer | null): [Spot | null, (s: Spot | null) => void] {
  const [was, setWas] = useState(() => read(id))
  const i = was && a ? a.steps.findIndex((s) => s.key === was[1]) : -1, s = was && a ? Math.max(0, a.series.findIndex((x) => x.key === was[2])) : 0
  const hold = useCallback((to: Spot | null): void => { const next = to && a ? [id, a.steps[to.i].key, a.series[to.s].key] : null; setWas(next); write(id, next && next.slice(1).join(CUT)) }, [id, a])
  return [i >= 0 ? { i, s } : null, hold]
}
