// ─── ride-layer ───────────────────────────────────────────────────────────────
// The rides of the district, built from what the map says of them (ride-tags): coasters that
// chain into circuits, slides with their stair towers, wheels, carousels and drop towers. A
// district without any costs one pass over its features.
//
// Two draws for everything seen from afar, steel and timber, and small cells of fittings that
// are drawn only when the camera is near.

import * as THREE from 'three'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import { boxOf } from './pool-plan'
import { ringTester } from './pond-carve'
import { variate } from './feature-variation'
import { crossingsOf, joinRideWays, planRide, type P, type RideWay } from './ride-line'
import { racing, circuitSteps, type Below, type CircuitInput, type RideTrack, type V3 } from './ride-circuit'
import { buildTrack, type TrackPlace, type TrackSolids } from './ride-track-mesh'
import { buildSlide, slideFallM, slideKind, slideSupports, slideTrack, type SlideLine, type SlideTrack } from './ride-slides'
import * as M from './ride-models'
import { RideSolid, type Tone } from './ride-solid'
import { RIDE_LINES, type RideTags } from './ride-tags'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

/** Fittings are drawn inside this distance, metres, in cells of this size. */
const NEAR_M = 260, CELL_M = 90
const MOST_LINES = 400

/** Paints of steel rides: rails and posts, muted as they are after a few summers. */
const STEELS: ReadonlyArray<readonly [Tone, Tone]> = [
  [[0.36, 0.045, 0.035], [0.055, 0.17, 0.12]], [[0.05, 0.16, 0.33], [0.46, 0.45, 0.42]], [[0.50, 0.49, 0.45], [0.13, 0.17, 0.22]], [[0.44, 0.20, 0.045], [0.12, 0.13, 0.145]],
  [[0.055, 0.20, 0.20], [0.42, 0.37, 0.28]], [[0.16, 0.055, 0.06], [0.30, 0.28, 0.25]], [[0.43, 0.32, 0.06], [0.07, 0.13, 0.22]],
]
const TIMBERS: ReadonlyArray<Tone> = [[0.30, 0.215, 0.14], [0.40, 0.36, 0.30], [0.225, 0.15, 0.095]]
const PAINTS: ReadonlyArray<M.Paints> = [
  { main: [0.26, 0.055, 0.045], second: [0.085, 0.125, 0.17], pale: [0.50, 0.46, 0.38], metal: [0.35, 0.36, 0.37] }, { main: [0.055, 0.155, 0.16], second: [0.30, 0.205, 0.105], pale: [0.50, 0.49, 0.44], metal: [0.35, 0.36, 0.37] },
  { main: [0.065, 0.11, 0.20], second: [0.24, 0.095, 0.065], pale: [0.53, 0.51, 0.46], metal: [0.35, 0.36, 0.37] }, { main: [0.16, 0.20, 0.10], second: [0.30, 0.17, 0.08], pale: [0.47, 0.43, 0.34], metal: [0.35, 0.36, 0.37] },
]
const SLIDES: ReadonlyArray<Tone> = [[0.05, 0.24, 0.33], [0.50, 0.33, 0.06], [0.07, 0.25, 0.13], [0.45, 0.13, 0.05], [0.45, 0.46, 0.45]]

const pick = <T,>(list: ReadonlyArray<T>, id: string, ch: number): T => list[Math.floor(variate(id, ch) * list.length) % list.length]
export const rideOf = (f: OsmFeature): RideTags | undefined => (f.style.infra?.kind === 'ride' ? f.style.infra.ride : undefined)

interface House { r: P[]; on: (x: number, y: number) => boolean; x0: number; x1: number; y0: number; y1: number; topM: number; f: OsmFeature }

/** `pool`: the floor and the water of the pools, where slides start and end. */
export function* rideSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions, pool: (x: number, y: number) => { z: number; wet: boolean } | null = () => null): Steps<THREE.Group | null> {
  const mine = features.filter((f) => rideOf(f))
  if (mine.length === 0) return null
  const L = localFrame(opts), gz = (x: number, y: number): number => { const p = pool(x, y); return p && !p.wet ? p.z : L.groundM({ x, y }) }
  const lines = mine.filter((f) => RIDE_LINES.has(rideOf(f)!.form) && f.ring && f.ring.length > 1).slice(0, MOST_LINES)
  const ways = lines.map((f): RideWay & { form: string; f: OsmFeature } => ({ id: f.id, pts: f.ring!.map(L.toLocal), ride: rideOf(f)!, heightM: f.style.infra!.heightM, name: f.name, form: rideOf(f)!.form, f }))
  const spots = mine.filter((f) => !RIDE_LINES.has(rideOf(f)!.form))
  const near = around(features, L.toLocal, [...ways.flatMap((w) => w.pts), ...spots.flatMap((f) => (f.point ? [f.point] : f.ring ?? []).map(L.toLocal))], new Set(mine.map((f) => f.id.replace(/#.*$/, ''))))
  yield
  const steel = new RideSolid(), timber = new RideSolid(), cells = new Map<string, RideSolid>()
  const cell = (x: number, y: number): RideSolid => { const k = `${Math.floor(x / CELL_M)},${Math.floor(y / CELL_M)}`; let c = cells.get(k); if (!c) cells.set(k, c = new RideSolid()); return c }
  const out: TrackSolids = { steel, timber, near: cell }
  const notes: unknown[] = [], group = L.group('osm-rides')

  // ── Circuits ──
  const chains = (['coaster', 'monorail', 'flume', 'sledge'] as const).flatMap((form) => joinRideWays(ways.filter((w) => w.form === form)).map((chain) => ({ chain, form, plan: planRide(chain) })))
    .filter(({ plan }) => plan.lengthM > 25 && plan.pts.length > 12 && !plan.pts.some((p) => L.excluded(p) || !Number.isFinite(gz(p.x, p.y))))
  yield
  const stations = spots.filter((f) => rideOf(f)!.form === 'station' && f.ring).map((f) => ({ f, r: f.ring!.map(L.toLocal), on: ringTester(f.ring!.map(L.toLocal)) }))
  const homes = chains.map(({ plan }) => stations.map((s) => ({ s, n: plan.pts.filter((p) => s.on(p.x, p.y)).length })).sort((a, b) => b.n - a.n)[0]).map((h) => (h && h.n > 6 ? h.s : null))
  // Wood when the map says so. Two circuits side by side all the way race each other, and those are built of it nearly always; and so is the small one woven through them.
  const said = chains.map(({ chain }) => chain.ways.find((w) => w.ride.wood !== undefined)?.ride.wood), pairs = new Set<number>()
  chains.forEach((a, i) => chains.forEach((b, j) => { if (j > i && a.form === 'coaster' && b.form === 'coaster' && racing(a.plan, b.plan)) { pairs.add(i); pairs.add(j) } }))
  if (pairs.size) { const met = new Map<number, number>(); for (const x of crossingsOf(chains.map((c) => c.plan))) if (pairs.has(x.la) !== pairs.has(x.lb)) { const o = pairs.has(x.la) ? x.lb : x.la; met.set(o, (met.get(o) ?? 0) + 1) } for (const [i, n] of met) if (n > 3) pairs.add(i) }
  const inputs = chains.map(({ chain, form, plan }, i): CircuitInput => ({
    chain, plan, station: homes[i]?.on, heightM: chain.ways.find((w) => w.heightM)?.heightM, wood: form === 'coaster' && (said[i] ?? pairs.has(i)), groundAt: gz,
    level: form === 'monorail' || (homes[i] ? rideOf(homes[i]!.f)!.train : false) || undefined, low: form === 'flume' || undefined, follow: form === 'sledge' || undefined,
  }))
  yield
  const tracks = yield* circuitSteps(inputs, belowOf(inputs, near, gz))
  yield
  const passes = passTester(tracks)
  const place: TrackPlace = { groundAt: gz, taken: (x, y) => near.taken(x, y) || L.excluded({ x, y }), passes, housed: (x, y) => near.house(x, y) !== null }
  const cars: Array<{ at: V3; tan: V3; up: V3; kind: string }> = [], built = new Map<string, { tracks: number[] }>()
  const carKinds = new Map<string, RideSolid>()
  // One after another through the paints: two neighbours are never of the same.
  const paint0 = chains.length ? Math.floor(variate(chains[0].chain.ways[0].id, 3) * STEELS.length) : 0
  for (let i = 0; i < tracks.length; i++) {
    const t = tracks[i], id = chains[i].chain.ways.map((w) => w.id).sort()[0], [rail, post] = STEELS[(paint0 + i) % STEELS.length], own = chains[i].chain.ways.find((w) => w.ride.tone)?.ride.tone, wood = pick(TIMBERS, id, 4)
    const form = inputs[i].level ? 'monorail' : chains[i].form
    buildTrack(t, i, { rail: t.wood ? pick([[0.50, 0.49, 0.45], wood], id, 5) : own ?? rail, post: t.wood ? wood : post, size: Math.max(0.72, Math.min(1.15, 0.6 + t.topM / 60)), form }, place, out)
    for (const w of chains[i].chain.ways) { const s = (w as unknown as { f: OsmFeature }).f.style.infra!; if (s.heightM === undefined) s.ride!.solvedM = Math.round(t.topM) }
    notes.push({ id, name: chains[i].chain.ways.find((w) => w.name)?.name, form, wood: t.wood, lengthM: Math.round(chains[i].plan.lengthM), topM: Math.round(t.topM), loops: chains[i].plan.tips.length, estimated: inputs[i].heightM === undefined })
    if (homes[i]) { const k = homes[i]!.f.id, b = built.get(k); if (b) b.tracks.push(i); else built.set(k, { tracks: [i] }) }
    // A train waiting in the station.
    if (t.closed && form !== 'sledge') {
      const kind = form === 'monorail' ? 'beam' : form === 'flume' ? 'boat' : t.wood ? 'wood' : 'steel', pitch = { beam: 2.7, boat: 9, wood: 2.75, steel: 2.4 }[kind]!, many = { beam: 5, boat: 2, wood: 5, steel: 6 }[kind]!, key = `${kind}:${i}`
      const p = pick(PAINTS, id, 6), tone = own ?? (kind === 'steel' ? post : p.main)
      if (kind === 'beam') carKinds.set(key, M.beamCar(p.main, p.pale)); else if (kind === 'boat') carKinds.set(key, M.flumeBoat()); else { carKinds.set(key, M.coasterCar(kind === 'wood', false, tone, [0.10, 0.10, 0.11])); carKinds.set(`${key}!`, M.coasterCar(kind === 'wood', true, tone, [0.10, 0.10, 0.11])) }
      let s = -((many - 1) / 2) * pitch
      for (let n = 0; n < many; n++, s += pitch) { const at = onTrack(t, s); cars.push({ ...at, kind: n === many - 1 && carKinds.has(`${key}!`) ? `${key}!` : key }) }
    }
    yield
  }
  for (const s of stations) {
    const b = built.get(s.f.id)
    if (b) { if (!rideOf(s.f)!.hall) stationOf(s.r, b.tracks.map((i) => tracks[i]), gz, steel, cell, pick(PAINTS, s.f.id, 2)) }
  }
  yield

  // ── Slides ──
  const slides = joinRideWays(ways.filter((w) => w.form === 'slide')).map((chain) => ({ chain, plan: planRide(chain) })).filter(({ plan }) => plan.lengthM > 4 && plan.pts.length > 4 && !plan.pts.some((p) => L.excluded(p)))
  const towers = spots.filter((f) => rideOf(f)!.form === 'slideTower' && f.ring).map((f) => { const r = f.ring!.map(L.toLocal), b = boxOf(r); return { f, r, on: ringTester(r), b, floors: [] as number[] } })
  const drawn: Array<{ line: SlideLine; t: SlideTrack; id: string }> = []
  const planned = slides.map(({ chain, plan }) => {
    const kind = slideKind(chain.ways.find((w) => w.ride.slide)?.ride.slide, plan), start = plan.pts[0], id = chain.ways[0].id
    const tower = towers.find((t) => t.on(start.x, start.y) || t.r.some((p, i) => { const q = t.r[(i + 1) % t.r.length]; return segDist(start, p, q) < 1 }))
    const line: SlideLine = { plan, kind, tone: chain.ways.find((w) => w.ride.tone)?.ride.tone ?? pick(SLIDES, id, 3), tube: plan.of.map((w) => !!chain.ways[w].ride.covered || !!chain.ways[w].ride.tunnel), fallM: chain.ways.find((w) => w.heightM)?.heightM ?? slideFallM(kind, plan.lengthM, plan.lengthM > 40 ? chain.ways[plan.of[0]].ride.layer : 0) }
    return { line, chain, tower, start, id }
  })
  for (const t of towers) {
    const own = planned.filter((s) => s.tower === t)
    if (own.length === 0) continue
    const tags = rideOf(t.f)!, most = Math.max(...own.map((s) => s.line.fallM)), H = t.f.style.infra!.heightM ?? (tags.levels ? tags.levels * 3 : most)
    for (const s of own) { let z = Math.abs(s.line.fallM - H) < H * 0.3 ? H : Math.min(H, s.line.fallM); z = t.floors.find((f) => Math.abs(f - z) < 1.8) ?? z; if (!t.floors.includes(z)) t.floors.push(z); s.line.fallM = z }
  }
  for (const s of planned) {
    const e = s.line.plan.pts[s.line.plan.pts.length - 1], basin = pool(e.x, e.y), zEnd = basin?.wet ? basin.z + 0.14 : gz(e.x, e.y) + 0.12, g = s.tower ? gz(s.tower.b.o.x + (s.tower.b.ux * s.tower.b.lengthM - s.tower.b.uy * s.tower.b.widthM) / 2, s.tower.b.o.y + (s.tower.b.uy * s.tower.b.lengthM + s.tower.b.ux * s.tower.b.widthM) / 2) : gz(s.start.x, s.start.y)
    // One that starts on a hillside needs no tower for as much of its fall as the hill gives.
    const zStart = s.tower ? g + s.line.fallM + 0.06 : Math.max(g + 0.4, zEnd + s.line.fallM)
    if (!Number.isFinite(zStart) || zStart - zEnd < 0.6) continue
    drawn.push({ line: s.line, t: slideTrack(s.line, zStart, zEnd), id: s.id })
    for (const w of s.chain.ways) { const i = (w as unknown as { f: OsmFeature }).f.style.infra!; if (i.heightM === undefined) i.ride!.solvedM = Math.round((zStart - zEnd) * 2) / 2 }
    notes.push({ id: s.id, name: s.chain.ways.find((w) => w.name)?.name, form: 'slide', kind: s.line.kind, lengthM: Math.round(s.line.plan.lengthM), topM: +(zStart - zEnd).toFixed(1) })
    if (!s.tower && zStart - g > 1.2) { const d = s.line.plan.pts[2]; const l = Math.hypot(d.x - s.start.x, d.y - s.start.y) || 1, ux = (d.x - s.start.x) / l, uy = (d.y - s.start.y) / l; M.slideTower(steel, cell(s.start.x, s.start.y), { o: [s.start.x - ux * 2.2, s.start.y - uy * 2.2, g], ux: -uy, uy: ux, hx: 2.6, hy: 2.2 }, [zStart - g - 0.06], pick(PAINTS, s.id, 2)) }
  }
  const slidePass = passTester(drawn.map((d) => ({ pos: d.t.pos })))
  for (let i = 0; i < drawn.length; i++) {
    const d = drawn[i]
    buildSlide(d.line, d.t, steel, cell)
    const wide = d.line.kind === 'raft'
    slideSupports(d.t, [0.50, 0.51, 0.51], steel, gz, (x, y, z0, z1, j) => !near.taken(x, y) && !L.excluded({ x, y }) && !slidePass(x, y, wide ? 1.9 : 0.95, z0, z1, i, j) && !passes(x, y, 1.9, z0, z1, -1, 0) && !towers.some((t) => t.floors.length > 0 && t.on(x, y)), wide)
    if (i % 4 === 3) yield
  }
  for (const t of towers) {
    if (t.floors.length === 0) continue
    const b = t.b, o = { x: b.o.x + (b.ux * b.lengthM - b.uy * b.widthM) / 2, y: b.o.y + (b.uy * b.lengthM + b.ux * b.widthM) / 2 }
    M.slideTower(steel, cell(o.x, o.y), { o: [o.x, o.y, gz(o.x, o.y)], ux: b.ux, uy: b.uy, hx: b.lengthM / 2, hy: b.widthM / 2 }, t.floors, pick(PAINTS, t.f.id, 2))
    rideOf(t.f)!.solvedM = Math.round(Math.max(...t.floors))
  }
  yield

  // ── Rides that stay where they are ──
  for (const f of spots) {
    const ride = rideOf(f)!, form = ride.form
    if (form === 'station' || form === 'slideTower') continue
    const plot = plotOf(f, form, L.toLocal, gz)
    if (!plot || L.excluded({ x: plot.o[0], y: plot.o[1] })) continue
    const paint = { ...pick(PAINTS, f.id, 2), ...(ride.tone ? { main: ride.tone } : {}) }, n = cell(plot.o[0], plot.o[1]), tag = f.style.infra!.heightM, r = Math.min(plot.hx, plot.hy)
    let top = 5
    if (form === 'wheel') { const R = M.wheelRadiusM(f.point ? undefined : plot.hx, tag); M.bigWheel(steel, n, plot, paint, R); top = R * 2 + 2 }
    else if (form === 'carousel') { M.carousel(steel, n, plot, paint); top = 3.5 + r * 0.45 }
    else if (form === 'drop') { top = tag ?? (f.ring && roundness(f.ring.map(L.toLocal)) < 0.6 ? 10 : M.dropHeightM(r)); M.dropTower(steel, n, plot, paint, top) }
    else if (form === 'swing') { M.swingRide(steel, n, plot, paint, tag); top = tag ?? Math.max(6, r * 1.35) }
    else if (form === 'ship') { M.swingShip(steel, n, plot, paint); top = plot.hx }
    else if (form === 'bumper') M.bumperHall(steel, n, plot, paint)
    else M.roundRide(steel, n, plot, paint)
    if (tag === undefined) ride.solvedM = Math.round(top)
    notes.push({ id: f.id, name: f.name, form, topM: Math.round(top), estimated: tag === undefined })
  }
  yield

  // ── Meshes ──
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.08, name: 'osm-ride-steel' }), planks = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, name: 'osm-ride-timber' })
  const add = (s: RideSolid, m: THREE.Material, name: string): void => { if (s.empty) return; const mesh = new THREE.Mesh(s.geometry(), m); mesh.name = name; group.add(mesh) }
  add(steel, paint, 'osm-ride-steel'); add(timber, planks, 'osm-ride-timber')
  yield
  let made = 0
  for (const c of cells.values()) {
    if (++made % 6 === 0) yield
    const g = c.geometry(), o = g.boundingSphere!.center.clone(), lod = new THREE.LOD(), mesh = new THREE.Mesh(g, paint)
    // Its distance is measured from the middle of its cell.
    g.translate(-o.x, -o.y, -o.z); g.computeBoundingSphere(); lod.position.copy(o); mesh.name = 'osm-ride-near'
    lod.addLevel(mesh, 0); lod.addLevel(new THREE.Object3D(), NEAR_M, 0.06); lod.name = 'osm-ride-cell'
    group.add(lod)
  }
  const m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3()
  for (const [kind, solid] of carKinds) {
    const list = cars.filter((c) => c.kind === kind)
    if (list.length === 0) continue
    const mesh = new THREE.InstancedMesh(solid.geometry(), paint, list.length)
    list.forEach((c, i) => { X.set(...c.tan); Z.set(...c.up); Y.crossVectors(Z, X).normalize(); mesh.setMatrixAt(i, m.makeBasis(X, Y, Z).setPosition(c.at[0], c.at[1], c.at[2])) })
    mesh.name = 'osm-ride-train'; mesh.computeBoundingSphere(); group.add(mesh)
  }
  if (group.children.length === 0) return null
  group.userData.estimated = 'The lines, their layers and the outlines are the map\'s. Heights without a tag, hills, supports, stations, trains, and wood where nobody said it, are worked out: not measured.'
  group.userData.rides = notes
  return group
}

/** 1 for a circle, less for a long or a ragged outline: that one is a ride with its queue, not the foot of a tall tower. */
const roundness = (r: ReadonlyArray<P>): number => {
  let a = 0, l = 0
  r.forEach((p, i) => { const q = r[(i + 1) % r.length]; a += p.x * q.y - q.x * p.y; l += Math.hypot(q.x - p.x, q.y - p.y) })
  return l > 0 ? (2 * Math.PI * Math.abs(a)) / (l * l) : 0
}

const segDist = (p: P, a: P, b: P): number => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) }

/** The point `s` metres from the start of a closed track, before it when negative. */
function onTrack(t: RideTrack, s: number): { at: V3; tan: V3; up: V3 } {
  const n = t.pos.length
  let i = 0, left = Math.abs(s)
  for (const dir = s < 0 ? -1 : 1; ;) {
    const j = (i + dir + n) % n, d = Math.hypot(t.pos[j][0] - t.pos[i][0], t.pos[j][1] - t.pos[i][1], t.pos[j][2] - t.pos[i][2])
    if (d >= left || d === 0) { const q = d ? left / d : 0; return { at: [0, 1, 2].map((k) => t.pos[i][k] + (t.pos[j][k] - t.pos[i][k]) * q) as V3, tan: t.tan[i], up: t.up[i] } }
    left -= d; i = j
  }
}

function plotOf(f: OsmFeature, form: RideTags['form'], toLocal: (p: { lat: number; lon: number }) => P, gz: (x: number, y: number) => number): M.Plot | null {
  if (f.point) {
    const p = toLocal(f.point), h = { wheel: [20, 6], carousel: [6, 6], drop: [4, 4], swing: [8, 8], ship: [9, 5], bumper: [9, 6], round: [6, 6] }[form as 'wheel'] ?? [5, 5], a = variate(f.id, 1) * Math.PI
    return { o: [p.x, p.y, gz(p.x, p.y)], ux: Math.cos(a), uy: Math.sin(a), hx: h[0], hy: h[1] }
  }
  const r = (f.ring ?? []).map(toLocal)
  if (r.length < 3) return null
  const b = boxOf(r), x = b.o.x + (b.ux * b.lengthM - b.uy * b.widthM) / 2, y = b.o.y + (b.uy * b.lengthM + b.ux * b.widthM) / 2
  return { o: [x, y, gz(x, y)], ux: b.ux, uy: b.uy, hx: Math.max(1.5, b.lengthM / 2), hy: Math.max(1.5, b.widthM / 2) }
}

function stationOf(ring: ReadonlyArray<P>, tracks: ReadonlyArray<RideTrack>, gz: (x: number, y: number) => number, steel: RideSolid, cell: (x: number, y: number) => RideSolid, paint: M.Paints): void {
  const on = ringTester([...ring]), t = tracks[0], n = t.pos.length
  let a = 0, b = 0
  while (a > -n / 2 && on(t.pos[(a - 1 + n) % n][0], t.pos[(a - 1 + n) % n][1]) && a > -17) a--
  while (b < n / 2 && on(t.pos[b + 1][0], t.pos[b + 1][1]) && b < 17) b++
  const p = t.pos[(a + n) % n], q = t.pos[b], d = Math.hypot(q[0] - p[0], q[1] - p[1])
  if (d < 6) return
  const ux = (q[0] - p[0]) / d, uy = (q[1] - p[1]) / d, o = { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2 }, V = (x: number, y: number): number => -(x - o.x) * uy + (y - o.y) * ux, U = (x: number, y: number): number => (x - o.x) * ux + (y - o.y) * uy
  // Other tracks through the same house: its decks are outside all of them.
  let lo = 0, hi = 0
  for (const r of tracks) for (const c of r.pos) if (Math.abs(U(c[0], c[1])) < d / 2 && on(c[0], c[1]) && Math.abs(c[2] - t.pos[0][2]) < 1.5) { const v = V(c[0], c[1]); lo = Math.min(lo, v); hi = Math.max(hi, v) }
  const v = ring.map((c) => V(c.x, c.y)), mid = (lo + hi) / 2, gap = (hi - lo) / 2, x = o.x - uy * mid, y = o.y + ux * mid, g = gz(x, y)
  const side = (k: number): number => Math.min(gap + 8, Math.max(k, 0))
  let s0 = side(Math.max(...v) - mid), s1 = side(mid - Math.min(...v))
  if (Math.max(s0, s1) < gap + 3) { if (s0 >= s1) s0 = gap + 3.6; else s1 = gap + 3.6 }
  M.station(steel, cell(x, y), { o: [x, y, g], ux, uy, hx: d / 2, hy: 5 }, Math.max(0.6, t.pos[0][2] - g + 0.3), s0, s1, paint, t.wood, gap)
}

/** Is another pass over this point, between two heights? Points of all tracks in cells of four metres. */
function passTester(tracks: ReadonlyArray<{ pos: ReadonlyArray<V3> }>): (x: number, y: number, reach: number, z0: number, z1: number, track: number, i: number) => boolean {
  const grid = new Map<number, number[]>(), key = (x: number, y: number): number => (Math.floor(x / 4) + 20000) * 40000 + Math.floor(y / 4) + 20000
  tracks.forEach((t, k) => t.pos.forEach((p, i) => { const q = key(p[0], p[1]), l = grid.get(q); if (l) l.push(k, i); else grid.set(q, [k, i]) }))
  return (x, y, reach, z0, z1, track, i) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = grid.get(key(x + a * 4, y + b * 4))
      if (l) for (let j = 0; j < l.length; j += 2) {
        if (l[j] === track && Math.abs(l[j + 1] - i) < 7) continue
        const p = tracks[l[j]].pos[l[j + 1]]
        if (p[2] > z0 && p[2] < z1 && Math.abs(p[0] - x) < reach && Math.abs(p[1] - y) < reach) return true
      }
    }
    return false
  }
}

interface Near { /** Part of a ride: its track goes through it. */ own: (h: House) => boolean; taken: (x: number, y: number) => boolean; house: (x: number, y: number) => House | null; way: (x: number, y: number) => { layer: number; roomM: number } | null }
/** Houses, paths, walls and railways round the rides. */
function around(features: ReadonlyArray<OsmFeature>, toLocal: (p: { lat: number; lon: number }) => P, pts: ReadonlyArray<P>, own: ReadonlySet<string>): Near {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
  x0 -= 20; y0 -= 20; x1 += 20; y1 += 20
  const C = 8, cells = new Map<number, Array<House | Way>>(), key = (x: number, y: number): number => (Math.floor(x / C) + 20000) * 40000 + Math.floor(y / C) + 20000
  interface Way { a: P; b: P; half: number; layer: number; roomM: number }
  const put = (v: House | Way, ax: number, bx: number, ay: number, by: number): void => { for (let x = Math.floor(ax / C); x <= Math.floor(bx / C); x++) for (let y = Math.floor(ay / C); y <= Math.floor(by / C); y++) { const k = key(x * C + 1, y * C + 1), l = cells.get(k); if (l) l.push(v); else cells.set(k, [v]) } }
  for (const f of features) {
    if (f.kind === 'building' && f.ring && f.ring.length > 2) {
      const r = f.ring.map(toLocal), xs = r.map((p) => p.x), ys = r.map((p) => p.y), h: House = { r, on: ringTester(r), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), topM: f.height.heightM, f }
      if (h.x1 > x0 && h.x0 < x1 && h.y1 > y0 && h.y0 < y1) put(h, h.x0, h.x1, h.y0, h.y1)
    } else if ((f.kind === 'road' ? f.widthM : f.kind === 'rail' ? f.style.railKind !== 'platform' : f.kind === 'barrier' && /wall/.test(f.style.barrier ?? '')) && f.ring && f.ring.length > 1 && f.vertical?.structure !== 'tunnel') {
      const rail = f.kind === 'rail', wall = f.kind === 'barrier', r = f.ring.map(toLocal), half = rail ? 2.1 : wall ? 0.3 : f.widthM! / 2
      // A carriage high, and more where there are wires.
      const roomM = wall ? Math.min(4, f.style.barrierHeightM ?? 1.5) + 1.1 : rail ? (f.style.overheadWire ? 7 : 4.8) : f.style.roadClass === 'vehicular' ? 5.4 : 3.5
      for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], w: Way = { a, b, half, layer: f.vertical?.layer ?? 0, roomM }; if (Math.max(a.x, b.x) > x0 && Math.min(a.x, b.x) < x1 && Math.max(a.y, b.y) > y0 && Math.min(a.y, b.y) < y1) put(w, Math.min(a.x, b.x) - half - 1, Math.max(a.x, b.x) + half + 1, Math.min(a.y, b.y) - half - 1, Math.max(a.y, b.y) + half + 1) }
    }
  }
  const house = (x: number, y: number): House | null => { for (const v of cells.get(key(x, y)) ?? []) if ('on' in v && x >= v.x0 && x <= v.x1 && y >= v.y0 && y <= v.y1 && v.on(x, y)) return v; return null }
  const way = (x: number, y: number, more = 0): Way | null => { for (const v of cells.get(key(x, y)) ?? []) if ('half' in v && segDist({ x, y }, v.a, v.b) < v.half + more) return v; return null }
  return { own: (h) => own.has(h.f.id), house, way: (x, y) => way(x, y), taken: (x, y) => way(x, y, 0.35) !== null || house(x, y) !== null }
}

/** What the circuits have to clear: roofs, and the headroom of paths and roads. */
function belowOf(list: ReadonlyArray<CircuitInput>, near: Near, gz: (x: number, y: number) => number): Below[] {
  const out: Below[] = []
  for (const c of list) {
    let run: { from: number; what: 'house' | 'way'; z: number; layer?: number } | null = null
    const shut = (i: number): void => { if (run) { const p = c.plan.pts[Math.floor((run.from + i - 1) / 2)]; out.push({ x: p.x, y: p.y, r: 1.2, z: run.z, layer: run.layer }) } run = null }
    for (let i = 0; i < c.plan.pts.length; i++) {
      const p = c.plan.pts[i], h = near.house(p.x, p.y), w = h ? null : near.way(p.x, p.y), what = h ? 'house' : w ? 'way' : null
      if (!what || (h && near.own(h))) { shut(i); continue }
      const g = gz(p.x, p.y), z = h ? g + Math.min(h.topM, 9) + 1.6 : g + w!.roomM
      if (run && run.what === what && i - run.from < 8) { run.z = Math.max(run.z, z); continue }
      shut(i); run = { from: i, what, z, layer: w ? w.layer : undefined }
    }
    shut(c.plan.pts.length)
  }
  return out
}
