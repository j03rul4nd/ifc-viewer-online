// The maps that have days: which of them are drawn in a project, and what of
// them is seen on a day. The day is the one of their server. Pure.

import type { OwnGround } from '../own-ground'
import type { BroughtSaid } from './said'
import { lastBy, readTimes, type Times } from './times'

export interface Dated { id: string; name: string; t: Times }
/** The ones that are drawn: over the ground, or being it. */
export const datedOf = (own: readonly OwnGround[], beside: ReadonlyMap<string, Partial<BroughtSaid>>, base: string | null): Dated[] => own.flatMap((g) => {
  const b = beside.get(g.id), t = (b?.over ? b.on !== false : g.id === base) && g.times ? readTimes(g.times) : null
  return t ? [{ id: g.id, name: g.name, t }] : []
})
/** As they were on a day. One that begins later is not there: it is not drawn as if it were of that day. */
export function asThen(own: readonly OwnGround[], dated: readonly Dated[], day: string): readonly OwnGround[] {
  if (!day || !dated.length) return own
  return own.flatMap((g) => { const d = dated.find((x) => x.id === g.id); if (!d) return [g]; const then = lastBy(d.t, day); return then === null ? [] : [{ ...g, then }] })
}
