// Where a project is: its plans, what puts them on the world, and the middle of
// them. Read from what is kept: no model is opened.

import { newest } from '../workspace/projects/lines'
import { streamOf, type Project } from '../workspace/projects/model'
import type { Box } from './facts'
import { frameOf, type Frame } from './frame'
import { boundsOf } from './plan'
import { movedFrame, placedModel, positionsFor } from './positions'
import type { Row } from './rows'
import { siteModelKept } from './store'
import type { SiteMap } from './types'
import { settledFrame, type World } from './world'

export interface Middle { box: Box; frame: Frame | null; at: World | null; /** Somebody pressed it on the map: it is not in doubt. */ put: boolean }
/** Null: none of its models has a plan. */
export async function middleOf(project: Project, map: SiteMap | null, rows: readonly Row[]): Promise<Middle | null> {
  const moves = positionsFor(rows, newest(project))
  const read = (await Promise.all(newest(project).map(async (d) => { const m = await siteModelKept(d.id).catch(() => null); return m ? [{ m, p: moves.get(streamOf(d)) ?? null }] : [] }))).flat()
  const box = read.flatMap(({ m, p }) => placedModel(m, p).plans).reduce((a: Box | null, q) => { const b = q && boundsOf(q); return !b ? a : !a ? b : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } }, null)
  if (!box) return null
  const put = map?.place ? settledFrame(map.place.pairs) : null
  // The one with map coordinates, and that nobody moved, before the others: the same one as the page of the photos.
  const frames = read.flatMap(({ m, p }) => { const f = frameOf(m.geo); return f ? [{ f: p ? movedFrame(f, p) : f, p }] : [] }).sort((a, b) => Number(!!a.p) - Number(!!b.p)).map((x) => x.f), frame = put ?? frames.find((f) => f.margin !== null) ?? frames[0] ?? null
  return { box, frame, at: frame?.toWorld({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 }) ?? null, put: !!put }
}
