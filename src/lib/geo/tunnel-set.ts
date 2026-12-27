// ─── tunnel-set ──────────────────────────────────────────────────────────────
// A TUNNEL IN PARTS IS ONE TUNNEL. The trades of a tunnel hand over a file each:
// structure, road, power, ventilation, safety, drainage. To the ground they are
// one thing: one cutting, one hill over the tube, one line to drive. Read apart,
// the road had no walls and opened nothing, the lamps were a building under the
// hill, and each file had its own idea of where the street was.
//
// Files belong together by WHERE THEY LIE, not by what they are called: most of
// one inside the space the other takes, both of a tunnel or a road.
//
// PURE: the triangles of the models in, sets out.

import type { FacilityKind } from './context-suppression'
import type { SubsurfaceMode } from './subsurface'
import { ModelParts, type ModelGround } from './model-ground'

export interface SetMember { id: string; kind: FacilityKind; parts: ModelParts }
export interface TunnelSet {
  /** Who speaks for the set: the file that says it is a tunnel, or the first. */
  id: string
  ids: string[]
  kind: FacilityKind
  parts: ModelParts
}

/** Coarse blocks a model fills, metres: a tube and what hangs in it share them, two tubes side by side do not. */
const BLOCK_M = 6
/** This much of the smaller one lies where the other is. */
const SHARED = 0.6

const WORKS: readonly FacilityKind[] = ['tunnel', 'road', 'railway', 'underground']
export const isWorks = (k: FacilityKind): boolean => WORKS.includes(k)

type Blocks = Map<string, [number, number]>
function blocks(p: ModelParts): Blocks {
  const out: Blocks = new Map()
  if (!p.origin) return out
  for (const { tris } of p.parts) for (let i = 0; i + 8 < tris.length; i += 9) {
    // A long face passes through blocks its corners are not in.
    const l = Math.max(Math.hypot(tris[i + 3] - tris[i], tris[i + 5] - tris[i + 2]), Math.hypot(tris[i + 6] - tris[i], tris[i + 8] - tris[i + 2]))
    const n = Math.min(40, Math.max(1, Math.ceil(l / BLOCK_M)))
    for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) {
      const u = a / n, v = b / n, w = 1 - u - v
      const x = p.origin.x + tris[i] * w + tris[i + 3] * u + tris[i + 6] * v, z = p.origin.z + tris[i + 2] * w + tris[i + 5] * u + tris[i + 8] * v
      const y = tris[i + 1] * w + tris[i + 4] * u + tris[i + 7] * v, k = `${Math.floor(x / BLOCK_M)},${Math.floor(z / BLOCK_M)}`, had = out.get(k)
      if (!had) out.set(k, [y, y])
      else { if (y < had[0]) had[0] = y; if (y > had[1]) had[1] = y }
    }
  }
  return out
}

/** Share of `a` that lies in the blocks of `b`, at its height. */
function within(a: Blocks, b: Blocks): number {
  let n = 0
  for (const [k, [lo, hi]] of a) { const h = b.get(k); if (h && lo <= h[1] + 2 && hi >= h[0] - 4) n++ }
  return a.size ? n / a.size : 0
}

/** One file out of several, all relative to the place of the first. */
export function joinParts(list: ReadonlyArray<ModelParts>): ModelParts {
  if (list.length === 1) return list[0]
  const out = new ModelParts(Infinity)
  for (const p of list) {
    if (!p.origin) continue
    out.origin ??= p.origin
    const dx = p.origin.x - out.origin.x, dz = p.origin.z - out.origin.z
    for (const { ifcClass, tris } of p.parts) {
      let t = tris
      if (dx !== 0 || dz !== 0) { t = Float32Array.from(tris); for (let i = 0; i < t.length; i += 3) { t[i] += dx; t[i + 2] += dz } }
      out.parts.push({ ifcClass, tris: t })
    }
    out.vertices += p.vertices
  }
  return out
}

/** The models as the ground sees them: a tunnel in several files once, everything else as it came. */
export function tunnelSets(models: ReadonlyArray<SetMember>): TunnelSet[] {
  const plan = models.map((m) => (models.length > 1 && isWorks(m.kind) && !m.parts.full ? blocks(m.parts) : null)), group = models.map((_, i) => i)
  const root = (i: number): number => (group[i] === i ? i : (group[i] = root(group[i])))
  for (let i = 0; i < models.length; i++) for (let j = i + 1; j < models.length; j++) {
    const a = plan[i], b = plan[j]
    if (!a || !b || root(i) === root(j)) continue
    if ((a.size <= b.size ? within(a, b) : within(b, a)) >= SHARED) group[Math.max(root(i), root(j))] = Math.min(root(i), root(j))
  }
  return models.flatMap((m, i) => {
    if (root(i) !== i) return []
    const of = models.filter((_, j) => root(j) === i), lead = of.find((q) => q.kind === 'tunnel') ?? m
    return [{ id: lead.id, ids: of.map((q) => q.id), kind: lead.kind, parts: joinParts(of.map((q) => q.parts)) }]
  })
}

/**
 * Nothing of these can be seen from the street: a file with only the fans of a tunnel, or its
 * cables. Opened alone it was an empty hillside, so the hill has to let one look in.
 */
export function outOfSight(grounds: ReadonlyArray<ModelGround>): boolean {
  return grounds.length > 0 && grounds.every((g) => g.mouths.length === 0 && !g.rings.some((r) => r.areaM2 > 20) && (g.buried ?? 0) > 0.75)
}

/** Who set the view of the ground: the visitor (or the scene), or this rule. */
export interface GroundView { mode: SubsurfaceMode; chosen: boolean; ours: boolean }
/** The view that lets one look in at what is out of sight, or null to leave it. What somebody chose stays. */
export function viewFor(hidden: boolean, v: GroundView): SubsurfaceMode | null {
  if (v.chosen) return null
  if (hidden) return v.mode === 'surface' ? 'cut' : null
  return v.ours && v.mode === 'cut' ? 'surface' : null
}
