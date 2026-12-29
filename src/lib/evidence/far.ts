// The photos whose phone says that they were taken somewhere else. The page of
// the photos warns of them; what is given to somebody leaves them out and says so.
// Read from what is kept: no model is opened. Nothing known is nobody left out.

import type { Project } from '../workspace/projects/model'
import { doubtOf, ringsOf } from './doubt'
import { awayOf, saidOf, type Box } from './facts'
import type { Frame } from './frame'
import { middleOf } from './middle'
import type { Row } from './rows'
import type { Proof, SiteMap } from './types'

/** Who says the storey, or the place, says that it is of this building: a phone does not take that back. */
export const farIn = (proofs: readonly Proof[], frame: Frame | null, box: Box | null): ReadonlySet<string> =>
  new Set(proofs.filter((p) => !saidOf(p, 'storey') && awayOf(p, frame, box) !== null).map((p) => p.id))

export async function farPhotos(project: Project, proofs: readonly Proof[], map: SiteMap | null, rows: readonly Row[]): Promise<ReadonlySet<string>> {
  const none = new Set<string>()
  if (!proofs.some((p) => p.read.place)) return none
  const m = await middleOf(project, map, rows); if (!m) return none
  if (m.put) return farIn(proofs, m.frame, m.box)
  if (!m.frame || !m.at) return none
  const w = m.at
  // What a program writes by itself is no place: nobody is far from it.
  const { LAND } = await import('../../tracker/land-data')
  return doubtOf(w.lat, w.lon, ringsOf(LAND)) ? none : farIn(proofs, m.frame, m.box)
}
