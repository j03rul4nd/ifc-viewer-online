// The photos whose phone says that they were taken somewhere else. The page of
// the photos warns of them; what is given to somebody leaves them out and says so.
// Read from what is kept: no model is opened. Nothing known is nobody left out.

import { newest } from '../workspace/projects/lines'
import { streamOf, type Project } from '../workspace/projects/model'
import { doubtOf, ringsOf } from './doubt'
import { awayOf, saidOf, type Box } from './facts'
import { frameOf, type Frame } from './frame'
import { boundsOf } from './plan'
import { movedFrame, placedModel, positionsFor } from './positions'
import type { Row } from './rows'
import { siteModelKept } from './store'
import type { Proof, SiteMap } from './types'
import { settledFrame } from './world'

/** Who says the storey, or the place, says that it is of this building: a phone does not take that back. */
export const farIn = (proofs: readonly Proof[], frame: Frame | null, box: Box | null): ReadonlySet<string> =>
  new Set(proofs.filter((p) => !saidOf(p, 'storey') && awayOf(p, frame, box) !== null).map((p) => p.id))

export async function farPhotos(project: Project, proofs: readonly Proof[], map: SiteMap | null, rows: readonly Row[]): Promise<ReadonlySet<string>> {
  const none = new Set<string>()
  if (!proofs.some((p) => p.read.place)) return none
  const moves = positionsFor(rows, newest(project))
  const read = (await Promise.all(newest(project).map(async (d) => { const m = await siteModelKept(d.id).catch(() => null); return m ? [{ m, p: moves.get(streamOf(d)) ?? null }] : [] }))).flat()
  const box = read.flatMap(({ m, p }) => placedModel(m, p).plans).reduce((a: Box | null, q) => { const b = q && boundsOf(q); return !b ? a : !a ? b : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } }, null)
  if (!box) return none
  const put = map?.place ? settledFrame(map.place.pairs) : null
  if (put) return farIn(proofs, put, box)
  // The one with map coordinates, and that nobody moved, before the others: the same one as the page of the photos.
  const frames = read.flatMap(({ m, p }) => { const f = frameOf(m.geo); return f ? [{ f: p ? movedFrame(f, p) : f, p }] : [] }).sort((a, b) => Number(!!a.p) - Number(!!b.p)).map((x) => x.f), frame = frames.find((f) => f.margin !== null) ?? frames[0]
  const w = frame?.toWorld({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 }); if (!frame || !w) return none
  // What a program writes by itself is no place: nobody is far from it.
  const { LAND } = await import('../../tracker/land-data')
  return doubtOf(w.lat, w.lon, ringsOf(LAND)) ? none : farIn(proofs, frame, box)
}
