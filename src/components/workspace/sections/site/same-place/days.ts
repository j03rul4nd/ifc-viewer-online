// The model as its programme has it on the day of a photo. Only what was already
// read of a file: opening a place does not read a big model again for its days.

import { placesOf } from '../../../../../lib/evidence/rows'
import { isoDay, type Day } from '../../../../../lib/workspace/build/days'
import { buildKept, hasDays } from '../../../../../lib/workspace/build/run'
import { saidOf, shownOf } from '../../../../../lib/workspace/build/said'
import { packed } from '../../../../../lib/workspace/build/state'
import { streamOf, type Delivery } from '../../../../../lib/workspace/projects/model'

export interface Growing { d: Delivery; ids: Int32Array; days: Float32Array; first: Day; last: Day; real: boolean }
/** The first of them that has days. Null: none has, or nobody has opened its programme. */
export async function growing(projectId: string, versions: readonly Delivery[]): Promise<Growing | null> {
  const { rows } = await placesOf(projectId)
  for (const d of versions) {
    const f = await buildKept(d.sha256).catch(() => null); if (!f) continue
    const said = saidOf(rows, streamOf(d)); if (!hasDays(f) && !said?.from) continue
    const s = shownOf(f, said); if (!s || s === 'ask' || s.names) continue
    const order = f.things.flatMap((x, i) => (x.shape ? [i] : [])), { build } = s
    return { d, ids: Int32Array.from(order, (i) => f.things[i].id), days: packed(build.pieces, order, build.first), first: build.first, last: build.last, real: !!s.real }
  }
  return null
}
/** The place of a day of a photo in it. */
export const dayIn = (g: Growing, iso: string | null): number | null => { const d = iso ? isoDay(iso) : null; return d === null ? null : Math.max(-1, Math.min(g.last - g.first + 1, d - g.first)) }
