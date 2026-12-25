// Puts a model of the scene where somebody said it goes (lib/evidence/fit), in
// metres of the project. For the hosts that open the kept files of a project:
// the file is not touched, and nobody else moves a model with this.

import type { ModelTransform } from '../types'
import { placed, type Placing } from './evidence/fit'
import { fromIfcAxes } from './measure/measure-math'

interface V { x: number; y: number; z: number }
const NONE: V = { x: 0, y: 0, z: 0 }, far = (v: V): number => Math.hypot(v.x, v.y, v.z)

/**
 * `c`: what the loader added to the file's own coordinates to draw it, in the
 * axes of the scene. `c0`: what it added to the ones that this one goes with;
 * a file in local metres that goes beside one of the map does not share it.
 */
export function transformOf(p: Placing, c: V, c0: V = c): ModelTransform {
  // The point of the file that is drawn at zero: where it goes is all that is needed besides the turn.
  const [x, y] = placed(p, -c.x, c.z), to = fromIfcAxes({ x, y, z: -c.y + p.dz })
  return { position: { x: to.x + c0.x, y: to.y + c0.y, z: to.z + c0.z }, rotation: { x: 0, y: p.turnDeg, z: 0 } }
}

/** What the scene is drawn with, for a placed model: the ones that nobody moved say it. */
export function shiftFor(p: Placing, c: V, still: readonly V[]): V {
  const at = (c0: V): number => far(transformOf(p, c, c0).position!)
  if (still.length) return still.reduce((a, b) => (at(b) < at(a) ? b : a))
  // Alone, and it goes to the coordinates of a map: drawn there it would lose its millimetres, so the scene starts at it.
  if (at(c) < 100_000) return c
  const t = transformOf(p, c, NONE).position!; return { x: -t.x, y: -t.y, z: -t.z }
}

interface Api { getModelCoordination(id: string): V | null; getModelTransform(id: string): Required<ModelTransform>; setModelTransform(t: ModelTransform, id: string): void }
const said = new Map<string, { p: Placing; t: ModelTransform | null }>()
const same = (a: V | undefined, b: V | undefined): boolean => !!a && !!b && Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.z - b.z) < 1e-6
/**
 * Puts the placed models of the scene where they go, and again when the one
 * they go with arrives after them. One that somebody moved since is left alone.
 */
export function placeAll(api: Api, ids: readonly string[], one?: { id: string; p: Placing }): Array<[id: string, t: ModelTransform]> {
  if (one) said.set(one.id, { p: one.p, t: null })
  for (const id of said.keys()) if (!ids.includes(id)) said.delete(id)
  const c = (id: string): V => api.getModelCoordination(id) ?? NONE, still = ids.filter((id) => !said.has(id)).map(c), out: Array<[string, ModelTransform]> = []
  for (const [id, x] of said) {
    const now = x.t && api.getModelTransform(id)
    if (now && !(same(now.position, x.t!.position) && same(now.rotation, x.t!.rotation))) continue
    const t = transformOf(x.p, c(id), shiftFor(x.p, c(id), still))
    if (x.t && same(t.position, x.t.position)) continue
    x.t = t; api.setModelTransform(t, id); out.push([id, t])
  }
  return out
}
/** Null when what came is not a placing. */
export function readPlacing(v: unknown): Placing | null {
  const p = v as Placing | null, ok = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n)
  return p && typeof p === 'object' && [p.dx, p.dy, p.dz, p.turnDeg].every(ok) && Array.isArray(p.pivot) && p.pivot.length === 2 && p.pivot.every(ok) ? p : null
}
