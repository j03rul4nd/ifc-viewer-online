// Shows a crossing: reads the shape of the two elements, chooses where to look
// from (./see) and draws them (./layer). What it chose is kept, so the next one
// can be made ready while the person looks at this one.

import type { AcrossModels, AcrossFinder, Cam, FoundInModel } from '../embed-viewpoint'
import { atLeast, longSide, viewTowards } from '../embed-viewpoint'
import { fromIfcAxes } from '../measure/measure-math'
import { fitPose } from '../camera-framing'
import { apart, boxOf, choose, cutLines, gapOf, howFrom, lookFrom, shown, type Free, type How, type Tris, type V3 } from './see'
import { buildPair, dress, dropPair, setPair } from './layer'

/** What is needed of the library's model, which the viewer hands out untyped. */
interface Model {
  getLocalIdsByGuids(g: string[]): Promise<Array<number | null>>
  getItemsChildren(ids: number[]): Promise<number[]>
  getItemsGeometry(ids: number[]): Promise<Array<Array<{ positions?: ArrayLike<number>; indices?: ArrayLike<number>; transform: { elements: ArrayLike<number> } }>>>
  object: { matrixWorld: { elements: ArrayLike<number> } }
}
interface Plan { models: FoundInModel[]; group: ReturnType<typeof buildPair> | null; pose: { p: V3; t: V3 } | null; how?: How; share?: [number, number]; apart?: boolean; best?: ReturnType<typeof choose>; gap?: number }
/** Metres around the point: a bolt needs less, a slab does not need more. */
const LEAST = 0.7, MOST = 3
/** Metres: nearer than this in every side, it is the same place. */
const SAME = 0.01
const COLORS: [string, string] = ['#ffb000', '#4d94ff'] // theme-allow-color: 3D scene
const KEEP = 8, plans = new Map<string, Promise<Plan>>()

function times(a: ArrayLike<number>, b: ArrayLike<number>): number[] {
  const o = new Array<number>(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]
  return o
}
/** The triangles of some elements, with their parts: a stair or a curtain wall has its shape in them. */
async function shape(m: Model | null, guids: readonly string[], shift: V3): Promise<{ found: number; tris: Tris | null }> {
  const ids = m && guids.length ? (await m.getLocalIdsByGuids([...guids])).filter((x): x is number => typeof x === 'number') : []
  if (!m || !ids.length) return { found: 0, tris: null }
  const parts = await m.getItemsChildren(ids).catch(() => []), all = [...new Set([...ids, ...parts])], got = (await m.getItemsGeometry(all)).flat().filter((x) => x?.positions?.length)
  const out = new Float32Array(got.reduce((n, g) => n + (g.indices ? g.indices.length : g.positions!.length / 3), 0) * 3), world = m.object.matrixWorld.elements
  let o = 0
  for (const g of got) {
    const e = times(world, g.transform.elements), pos = g.positions!, idx = g.indices, n = idx ? idx.length : pos.length / 3
    for (let i = 0; i < n; i++) {
      const v = (idx ? idx[i] : i) * 3, x = pos[v], y = pos[v + 1], z = pos[v + 2]
      out[o++] = e[0] * x + e[4] * y + e[8] * z + e[12] + shift[0]; out[o++] = e[1] * x + e[5] * y + e[9] * z + e[13] + shift[1]; out[o++] = e[2] * x + e[6] * y + e[10] * z + e[14] + shift[2]
    }
  }
  return { found: ids.length, tris: out.length >= 9 ? out : null }
}

type Vec = { x: number; y: number; z: number }
const list = (v: Vec): V3 => [v.x, v.y, v.z], vec = (v: V3): Vec => ({ x: v[0], y: v[1], z: v[2] })

const offOf = (finder: AcrossFinder, m: AcrossModels['models'][number]): V3 => { const s = fromIfcAxes({ x: m.shift?.[0] ?? 0, y: m.shift?.[1] ?? 0, z: m.shift?.[2] ?? 0 }), d = finder.getModelCoordination(m.modelId) ?? { x: 0, y: 0, z: 0 }; return [s.x - d.x, s.y - d.y, s.z - d.z] }
const offIn = (finder: AcrossFinder, q: AcrossModels, id: string): V3 | null => { const m = [...q.models, ...(q.other?.models ?? [])].find((x) => x.modelId === id); return m ? offOf(finder, m) : null }

async function planOf(finder: AcrossFinder, q: AcrossModels, cam: { fovDeg: number; aspect?: number }): Promise<Plan> {
  const off = q.models.map((m) => offOf(finder, m)), look = offIn(finder, q, q.look) ?? off[0], c = list(fromIfcAxes({ x: q.around!.at[0], y: q.around!.at[1], z: q.around!.at[2] })), at: V3 = [c[0] - look[0], c[1] - look[1], c[2] - look[2]]
  const move = off.map((o) => [o[0] - look[0], o[1] - look[1], o[2] - look[2]] as const), model = (i: number): Model | null => finder.getFragmentsModel(q.models[i].modelId) as Model | null
  // Where they did cross says where to look from; what is drawn is what they are now.
  const led = q.other?.stand ? await planOf(finder, { ...q, models: q.other.models, other: { models: q.models } }, cam) : null
  if (led?.group) dropPair(led.group)
  // The other version is seen from here too. If there they do not touch, the air between them has to be in sight from this place.
  const others = !led && q.other?.models.length === 2 ? await Promise.all(q.other.models.map((m) => { const o = offOf(finder, m); return shape(finder.getFragmentsModel(m.modelId) as Model | null, m.globalIds, [o[0] - look[0], o[1] - look[1], o[2] - look[2]]) })) : null
  const oa = others?.[0].tris, ob = others?.[1].tris, air = oa && ob ? gapOf(oa, ob) : null, free: Free | undefined = air ? { a: oa!, b: ob!, gap: air } : undefined
  const [parts, more] = await Promise.all([Promise.all(q.models.map((m, i) => shape(model(i), m.globalIds, move[i]))), Promise.all(q.models.map((m, i) => shape(model(i), m.more ?? [], move[i])))])
  const boxes = parts.map((p) => (p.tris ? boxOf(p.tris) : null)), reach = q.around!.reach
  const away = boxes.map((b) => !!b && [0, 1, 2].some((i) => b.min[i] > at[i] + reach || b.max[i] < at[i] - reach))
  const models = q.models.map((m, i) => ({ modelId: m.modelId, found: parts[i].found, of: new Set(m.globalIds).size, drawn: !!parts[i].tris, ...(away[i] && !led ? { away: true } : {}) }))
  const some = boxes.flatMap((b) => (b ? [{ min: vec(b.min), max: vec(b.max) }] : []))
  if (!some.length) return { models, group: null, pose: null }
  const none = new Float32Array(0), tris = [parts[0].tris ?? none, parts[1]?.tris ?? none] as [Tris, Tris], aspect = cam.aspect ?? 1.6
  const size = boxes.map((b) => (b ? longSide({ min: vec(b.min), max: vec(b.max) }) : Infinity)), small = (size[0] <= (size[1] ?? Infinity) ? 0 : 1) as 0 | 1, r = Math.min(MOST, Math.max(LEAST, size[small] * 0.8))
  const b = finder.getModelBounds(q.models[0].modelId), building = b && { min: { x: b.center.x - b.size.x / 2, y: b.center.y - b.size.y / 2, z: b.center.z - b.size.z / 2 }, max: { x: b.center.x + b.size.x / 2, y: b.center.y + b.size.y / 2, z: b.center.z + b.size.z / 2 } }
  const spot = { min: vec(at.map((x) => x - r) as unknown as V3), max: vec(at.map((x) => x + r) as unknown as V3) }, view = viewTowards(spot, building)
  const veil = [more[0].tris, more[1]?.tris ?? null] as const, best = led?.best ? led.best : away.some(Boolean) ? null : choose(tris[0], tris[1], at, { fovDeg: cam.fovDeg, aspect, veil, from: view.azimuthDeg, r, free })
  const twin = !!boxes[0] && !!boxes[1] && [0, 1, 2].every((i) => Math.abs(boxes[0]!.min[i] - boxes[1]!.min[i]) < SAME && Math.abs(boxes[0]!.max[i] - boxes[1]!.max[i]) < SAME)
  const colors = q.models.map((m, i) => m.color ?? COLORS[i] ?? COLORS[1]) as [string, string]
  // Mended: only what is said to be so and measured is drawn as such. See-through would look as if one still went into the other.
  const gap = led ? gapOf(...tris) : null, seen = best ? lookFrom(tris[0], tris[1], best, at, { fovDeg: cam.fovDeg, aspect, veil, w: 160 }) : null, how: How = twin || !best || !seen ? 'solid' : gap ? howFrom(seen) : best.how
  const group = buildPair({ tris, colors: [colors[0], colors[1] ?? COLORS[1]], how, ...(gap && how === 'solid' ? { gap: [...gap.from, ...gap.to] } : {}), small: twin ? 1 : small, twin, more: [veil[0], veil[1]], cut: best && !twin ? cutLines(tris[0], tris[1], at, r * 1.6) : none, at, room: r * 1.3 })
  if (best && seen) {
    const got = twin ? seen.whole : shown(seen, how)
    return { models, group, pose: { p: best.p, t: best.t }, how, best, ...(gap ? { gap: gap.d } : {}), share: [got[0] / seen.of, got[1] / seen.of], ...(!twin && !led && apart(tris[0], tris[1], at) ? { apart: true } : {}) }
  }
  // One of the two has no shape, or is not where it was measured: what there is, whole.
  const f = (g: (...n: number[]) => number, m: 'min' | 'max'): Vec => ({ x: g(...some.map((s) => s[m].x)), y: g(...some.map((s) => s[m].y)), z: g(...some.map((s) => s[m].z)) })
  const p = fitPose(atLeast({ min: f(Math.min, 'min'), max: f(Math.max, 'max') }), view, cam.fovDeg, aspect, 0.45)
  return { models, group, pose: { p: list(p.position), t: list(p.target) } }
}

/** The crossing on the screen, or with `prepare` only made ready. Answers when it is there. */
export async function showCrossing(viewer: Cam, finder: AcrossFinder, q: AcrossModels): Promise<{ models: FoundInModel[]; how?: How; share?: [number, number]; apart?: boolean; gap?: number }> {
  const cam = viewer.getCameraViewpoint(), key = JSON.stringify([q.models, q.look, q.around, q.other ?? 0, (cam?.aspect ?? 1.6).toFixed(1)])
  const had = plans.get(key), plan = had ?? planOf(finder, q, { fovDeg: cam?.fovDeg ?? 45, aspect: cam?.aspect })
  plans.delete(key); plans.set(key, plan)
  if (!had) plan.catch(() => plans.delete(key))
  if (q.prepare) { const p = await plan; return { models: p.models } }
  // Until this one is there, the one before is not: the building without colours says nothing false.
  setPair(finder, null)
  const p = await plan
  await finder.setSpotlight(q.models.map((m) => ({ modelId: m.modelId, ids: [] })))
  finder.clearSelection()
  dress(finder, q.theme ?? 'light')
  if (p.pose && q.from === undefined) { viewer.applySectionPlanes([]); finder.setCameraLookAt(vec(p.pose.p), vec(p.pose.t), false) }
  else if (q.from !== undefined && cam) {
    // The other version can be written around another zero: the camera goes with it.
    const a = offIn(finder, q, q.from), b = offIn(finder, q, q.look), d = a && b ? a.map((x, i) => x - b[i]) as unknown as V3 : null
    if (d && Math.hypot(...d) > 1e-6) finder.setCameraLookAt(vec(list(cam.position).map((x, i) => x + d[i]) as unknown as V3), vec(list(cam.target).map((x, i) => x + d[i]) as unknown as V3), false)
  }
  if (p.group) setPair(finder, p.group)
  for (const [k, x] of plans) { if (plans.size <= KEEP) break; if (x === plan) continue; plans.delete(k); void x.then((y) => { if (y.group && !y.group.parent) dropPair(y.group) }).catch(() => undefined) }
  return { models: p.models, ...(p.how !== undefined ? { how: p.how } : {}), ...(p.share ? { share: p.share } : {}), ...(p.apart ? { apart: true } : {}), ...(p.gap ? { gap: p.gap } : {}) }
}
/** Nothing of a crossing stays when something else is shown. */
export const hideCrossing = (finder: AcrossFinder): void => { setPair(finder, null) }
