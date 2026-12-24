// Puts a model of the scene where somebody said it goes (lib/evidence/fit), in
// metres of the project. For the hosts that open the kept files of a project:
// the file is not touched, and nobody else moves a model with this.

import type { ModelTransform } from '../types'
import { placed, type Placing } from './evidence/fit'
import { fromIfcAxes } from './measure/measure-math'

/** `c`: what the loader added to the file's own coordinates to draw it, in the axes of the scene. */
export function transformOf(p: Placing, c: { x: number; y: number; z: number }): ModelTransform {
  // The point of the project that is drawn at zero: where it goes is all that is needed besides the turn.
  const zero = { x: -c.x, y: c.z, z: -c.y }, [x, y] = placed(p, zero.x, zero.y), to = fromIfcAxes({ x, y, z: zero.z + p.dz })
  return { position: { x: to.x + c.x, y: to.y + c.y, z: to.z + c.z }, rotation: { x: 0, y: p.turnDeg, z: 0 } }
}
/** Null when what came is not a placing. */
export function readPlacing(v: unknown): Placing | null {
  const p = v as Placing | null, ok = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n)
  return p && typeof p === 'object' && [p.dx, p.dy, p.dz, p.turnDeg].every(ok) && Array.isArray(p.pivot) && p.pivot.length === 2 && p.pivot.every(ok) ? p : null
}
