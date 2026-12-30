// ─── From the viewer to a project, and back ──────────────────────────────────
// Pure. A set of models as it was seen in the viewer becomes positions in
// metres of the project, and its look (hidden ones, views, cuts) goes with it.
// The project is measured like one of the models, the one nobody moved: what
// is kept of the others is where they were against that one.

import type { FederationManifestV1, ManifestView, RefId, Vec3 } from '../federation-manifest'
import type { ModelTransform } from '../../types'
import { andThen, type Placing } from './fit'
import { signOf, type Position } from './positions'

interface V { x: number; y: number; z: number }
/** One model as it is drawn: what the loader added to its coordinates, and how it was moved after. Axes of the scene, y up. */
export interface Drawn { id: string; c: V; t: Required<ModelTransform>; bytes: number }
/** The set as it was left. `of`: the discipline of the project of each model. `odd`: were stretched or leaning, and that is not kept. `lost`: were moved, and it was not known from where. `asked`: where the ones that the project had already were in the viewer; they stay where the project has them until somebody says yes. */
export interface Look { name: string; manifest: FederationManifestV1; of: Record<RefId, string>; odd?: string[]; lost?: string[]; asked?: Position[] }

const EPS = 1e-6, turnBack = (a: number, x: number, y: number): [number, number] => { const r = (-a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c] }
const scaleOf = (t: Required<ModelTransform>): V => (typeof t.scale === 'number' ? { x: t.scale, y: t.scale, z: t.scale } : t.scale)
/** It only turned as a compass does and moved: nothing else can be said in metres of a project. */
export function isRigid(d: Drawn): boolean { const s = scaleOf(d.t); return [s.x, s.y, s.z].every((v) => Math.abs(v - 1) < EPS) && Math.abs(d.t.rotation.x) < EPS && Math.abs(d.t.rotation.z) < EPS }
const still = (d: Drawn): boolean => isRigid(d) && Math.abs(d.t.rotation.y) < EPS && [d.t.position.x, d.t.position.y, d.t.position.z].every((v) => Math.abs(v) < EPS)

/** The biggest of the ones that are where their file says; if somebody moved them all, the biggest one. */
export function measureOf(l: readonly Drawn[]): Drawn | null { const big = (x: readonly Drawn[]): Drawn | null => [...x].sort((a, b) => b.bytes - a.bytes || (a.id < b.id ? -1 : 1))[0] ?? null; return big(l.filter(still)) ?? big(l.filter(isRigid)) }

/** A point of the scene, in metres of the file that measures. Plan x, plan y, height. */
function under(ref: Drawn, p: V): [number, number, number] { const t = ref.t.position, [x, y] = turnBack(ref.t.rotation.y, p.x - t.x, -(p.z - t.z)); return [x - ref.c.x, y + ref.c.z, p.y - t.y - ref.c.y] }

/** Nobody moved one against the other. When their files are in different coordinates the viewer draws them close, for itself: that is not a place that somebody said. */
const alike = (a: Drawn, b: Drawn): boolean => Math.abs(a.t.rotation.y - b.t.rotation.y) < EPS && (['x', 'y', 'z'] as const).every((k) => Math.abs(a.t.position[k] - b.t.position[k]) < EPS)

/** Where a model goes, in metres of the one that measures. Null: it is where its file says. */
export function placingIn(ref: Drawn, d: Drawn): Placing | null {
  if (d.id === ref.id || !isRigid(d) || alike(ref, d)) return null
  // The point of its file that the viewer draws at zero is beside the model, and turning moves only what is far from it.
  const pivot: [number, number] = [-d.c.x, d.c.z], [x, y, z] = under(ref, d.t.position), clean = (v: number): number => (Math.abs(v) < EPS ? 0 : v)
  const out: Placing = { dx: clean(x - pivot[0]), dy: clean(y - pivot[1]), dz: clean(z + d.c.y), turnDeg: clean((((d.t.rotation.y - ref.t.rotation.y) % 360) + 540) % 360 - 180), pivot }
  return signOf(out) ? out : null
}

/** The views, for a scene where the one that measures is where its file says. */
export function viewsIn(ref: Drawn, l: readonly ManifestView[]): ManifestView[] {
  if (still(ref)) return [...l]
  const at = (p: Vec3): Vec3 => { const [x, y, z] = under(ref, { x: p[0], y: p[1], z: p[2] }); return [x + ref.c.x, z + ref.c.y, -y + ref.c.z] }
  const way = (n: Vec3): Vec3 => { const [x, y] = turnBack(ref.t.rotation.y, n[0], -n[2]); return [x, n[1], -y] }
  return l.map((v) => ({ ...v, ...(v.camera ? { camera: { ...v.camera, position: at(v.camera.position), target: at(v.camera.target) } } : {}), ...(v.sections ? { sections: v.sections.map((s) => ({ point: at(s.point), normal: way(s.normal) })) } : {}) }))
}

/** What a project that already had the measuring model moved says of the others. */
export const thenIn = (inRef: Placing | null, ofRef: Placing | null): Placing | null => { const p = inRef && ofRef ? andThen(inRef, ofRef) : inRef ?? ofRef; return p && signOf(p) ? p : null }

/** How many bytes of IFC are opened together without asking. The viewer needs several times that in memory. */
export const togetherLimit = (gb: number | undefined): number => (gb !== undefined && gb < 8 ? 150 : 400) * 1024 * 1024
/** The ones that fit, the lightest first, so that the most of them do. */
export function thatFit<T extends { bytes: number }>(l: readonly T[], limit: number): T[] { let n = 0; const yes = new Set([...l].sort((a, b) => a.bytes - b.bytes).filter((x) => (n += x.bytes) <= limit)); return l.filter((x) => yes.has(x)) }
