// ─── street-plan ──────────────────────────────────────────────────────────────
// Which parts of the road network lie ON THE GROUND, and what they become.
//
// street-surface joins whatever it is given; this decides what it is given. A
// way is not simply "ground" or "bridge": the approach of a viaduct is a ground
// way that climbs, so the choice is made along it, and what is off the ground
// stays with the ribbon builder, which knows about decks, walls and soffits.
//
// PURE: networks and solved profiles in, metres in a local frame out.

import type { ProfileSampler } from './vertical-network'
import type { StructureType } from './vertical'
import type { NodeCap, RoadSpan } from './road-network'
import type { SurfaceSpan, SurfaceStrip, P2 } from './street-surface'

/** Off the ground by more than this, metres, is a structure's business. */
export const ON_GROUND_M = 0.12

export interface GroundTest {
  /** The profile to draw by, or null where the way simply lies on the ground. */
  profileOf(span: { id: string; sourceId: string }): ProfileSampler | null
  /** Is this point of the span on the ground? */
  at(span: { id: string; sourceId: string }, x: number, y: number): boolean
  whole(span: { id: string; sourceId: string }): boolean
}

const isGroundStructure = (s: StructureType | undefined): boolean =>
  s === undefined || s === 'ground' || s === 'covered'

/**
 * Work out which spans leave the ground BECAUSE A STRUCTURE LIFTS THEM.
 *
 * The solver also moves a plain street off the terrain, by decimetres, where the
 * raster is rougher than any street could be. That is not a ramp and must not be
 * built as one: with walls, it was a bench standing in the road. Only what is
 * joined to a bridge, a cutting or a bore through ways that are off the ground
 * too counts as its approach.
 */
export function groundTest(
  spans: ReadonlyArray<RoadSpan>, snap: number,
  structureOf: (sourceId: string) => StructureType | undefined,
  profile: (sourceId: string) => ProfileSampler | null,
): GroundTest {
  const key = (p: P2): string => `${Math.round(p.x / snap)}:${Math.round(p.y / snap)}`
  const near = (p: P2): string[] => {
    const x = Math.round(p.x / snap), y = Math.round(p.y / snap), out: string[] = []
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) out.push(`${x + dx}:${y + dy}`)
    return out
  }
  const offAt = (sourceId: string, p: P2): boolean => {
    const s = profile(sourceId)?.sample(p.x, p.y)
    return s !== undefined && Math.abs(s.elevationM - s.groundM) > ON_GROUND_M
  }
  const hot = new Set<string>()
  const waiting: RoadSpan[] = []
  for (const s of spans) {
    if (!isGroundStructure(structureOf(s.sourceId))) {
      hot.add(key(s.centre[0])); hot.add(key(s.centre[s.centre.length - 1]))
    } else if (profile(s.sourceId) && s.centre.some((p) => offAt(s.sourceId, p))) waiting.push(s)
  }
  const attached = new Set<string>()
  for (let changed = hot.size > 0; changed;) {
    changed = false
    for (const s of waiting) {
      if (attached.has(s.id)) continue
      const a = s.centre[0], b = s.centre[s.centre.length - 1]
      const aOff = offAt(s.sourceId, a), bOff = offAt(s.sourceId, b)
      const joins = (aOff && near(a).some((k) => hot.has(k))) || (bOff && near(b).some((k) => hot.has(k)))
      if (!joins) continue
      attached.add(s.id)
      if (aOff) hot.add(key(a))
      if (bOff) hot.add(key(b))
      changed = true
    }
  }
  const at = (span: { id: string; sourceId: string }, x: number, y: number): boolean => {
    if (!isGroundStructure(structureOf(span.sourceId))) return false
    return !attached.has(span.id) || !offAt(span.sourceId, { x, y })
  }
  return {
    at,
    whole: (span) => isGroundStructure(structureOf(span.sourceId)) && !attached.has(span.id),
    profileOf: (span) => (isGroundStructure(structureOf(span.sourceId)) && !attached.has(span.id)
      ? null : profile(span.sourceId)),
  }
}

/** The runs of a span that are on the ground, in the span's own coordinates. */
export function groundRuns(
  span: RoadSpan, test: GroundTest,
  cuts: (a: RoadSpan['centre'][number], b: RoadSpan['centre'][number]) => number[],
): Array<{ centre: P2[]; halfWidths: number[] }> {
  if (test.whole(span)) return [{ centre: span.centre, halfWidths: span.halfWidths }]
  const out: Array<{ centre: P2[]; halfWidths: number[] }> = []
  let run: { centre: P2[]; halfWidths: number[] } | null = null
  for (let i = 0; i < span.centre.length - 1; i++) {
    const a = span.centre[i], b = span.centre[i + 1]
    const ts = [0, ...cuts(a, b), 1]
    for (let k = 0; k < ts.length - 1; k++) {
      const mid = (ts[k] + ts[k + 1]) / 2
      if (!test.at(span, a.x + (b.x - a.x) * mid, a.y + (b.y - a.y) * mid)) { run = null; continue }
      const put = (t: number): void => {
        run!.centre.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
        run!.halfWidths.push(span.halfWidths[i] + (span.halfWidths[i + 1] - span.halfWidths[i]) * t)
      }
      if (!run) { run = { centre: [], halfWidths: [] }; out.push(run); put(ts[k]) }
      put(ts[k + 1])
    }
  }
  return out
}

/** Caps of the nodes that are on the ground for every arm that meets there. */
export function groundCaps(
  caps: ReadonlyArray<NodeCap>, onGround: (sourceId: string, at: P2) => boolean,
): NodeCap[] {
  return caps.filter((c) => c.sourceIds.every((id) => onGround(id, c.at)))
}

export type { SurfaceSpan, SurfaceStrip }
