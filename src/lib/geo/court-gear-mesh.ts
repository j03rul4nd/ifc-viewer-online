// ─── court-gear-mesh ──────────────────────────────────────────────────────────
// Draws what court-gear and play-gear put on the courts and playgrounds of a district: three draws for all of them,
// what is solid, what is wire or netting, and glass. Netting is one small picture of a
// mesh with its smaller copies, so it is a net close by and a veil from far away.

import * as THREE from 'three'
import { buildCourt, planCourt, type C, type CourtParts, type CourtPlan } from './court-gear'
import { buildPlay, PLAY_GEAR, type PlayGear } from './play-gear'
import { variate } from './feature-variation'
import { buildGate } from './gates'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

/** Beyond this a hoop is a dot. */
const REACH_M = 900
const NEAR_M = 420
const MOST = 160

type V = readonly [number, number, number]

/** The parts of any number of courts, in one soup for each way of being drawn. */
export class CourtSoup {
  readonly solid = { pos: [] as number[], nor: [] as number[], col: [] as number[] }
  readonly wire = { pos: [] as number[], nor: [] as number[], col: [] as number[], uv: [] as number[] }
  readonly pane = { pos: [] as number[], nor: [] as number[] }

  /** What puts parts in, for a court whose own frame `at` turns into metres of the district. */
  parts(at: (v: V) => V): CourtParts {
    const { solid, wire, pane } = this
    const normal = (a: V, b: V, c: V): V => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]) || 1
      return [n[0] / l, n[1] / l, n[2] / l]
    }
    const quad = (into: { pos: number[]; nor: number[] }, a: V, b: V, c: V, d: V): void => { const n = normal(a, b, c); into.pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) into.nor.push(...n) }
    const face = (a: V, b: V, c: V, d: V, tone: C): void => { quad(solid, a, b, c, d); for (let i = 0; i < 6; i++) solid.col.push(...tone) }
    return {
      bar: (p, q, w, tone) => {
        const a = at(p), b = at(q), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2])
        if (l < 1e-4) return
        const flat = Math.hypot(d[0], d[1]), h = w / 2
        const u: V = flat > 1e-4 ? [(-d[1] / flat) * h, (d[0] / flat) * h, 0] : [h, 0, 0]
        const v: V = [((d[1] * u[2] - d[2] * u[1]) / l), ((d[2] * u[0] - d[0] * u[2]) / l), ((d[0] * u[1] - d[1] * u[0]) / l)]
        const k = (e: V, s: number, t: number): V => [e[0] + u[0] * s + v[0] * t, e[1] + u[1] * s + v[1] * t, e[2] + u[2] * s + v[2] * t]
        for (const [s, t, s2, t2] of [[1, -1, -1, -1], [1, 1, 1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1]]) face(k(a, s, t), k(a, s2, t2), k(b, s2, t2), k(b, s, t), tone)
        face(k(b, -1, -1), k(b, 1, -1), k(b, 1, 1), k(b, -1, 1), tone); face(k(a, -1, 1), k(a, 1, 1), k(a, 1, -1), k(a, -1, -1), tone)
      },
      box: (p, q, tone) => {
        const x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]), z0 = Math.min(p[2], q[2]), z1 = Math.max(p[2], q[2])
        const g = (x: number, y: number, z: number): V => at([x, y, z])
        face(g(x0, y0, z1), g(x1, y0, z1), g(x1, y1, z1), g(x0, y1, z1), tone); face(g(x0, y0, z0), g(x1, y0, z0), g(x1, y0, z1), g(x0, y0, z1), tone); face(g(x1, y1, z0), g(x0, y1, z0), g(x0, y1, z1), g(x1, y1, z1), tone)
        face(g(x1, y0, z0), g(x1, y1, z0), g(x1, y1, z1), g(x1, y0, z1), tone); face(g(x0, y1, z0), g(x0, y0, z0), g(x0, y0, z1), g(x0, y1, z1), tone); if (z0 > 0.3) face(g(x0, y1, z0), g(x1, y1, z0), g(x1, y0, z0), g(x0, y0, z0), tone)
      },
      face: (a, b, c, d, tone) => face(at(a), at(b), at(c), at(d), tone),
      glass: (a, b, c, d) => quad(pane, at(a), at(b), at(c), at(d)),
      net: (a, b, c, d, cell, tone) => {
        const q = [at(a), at(b), at(c), at(d)] as const, k = 1 / (cell * CELLS), l = (m: V, n: V): number => Math.hypot(n[0] - m[0], n[1] - m[1], n[2] - m[2])
        quad(wire, ...q)
        const w = Math.max(l(q[0], q[1]), l(q[3], q[2])) * k, h0 = l(q[0], q[3]) * k, h1 = l(q[1], q[2]) * k
        wire.uv.push(0, 0, w, 0, w, h1, 0, 0, w, h1, 0, h0)
        for (let i = 0; i < 6; i++) wire.col.push(...tone)
      },
    }
  }

  get triangles(): number { return (this.solid.pos.length + this.wire.pos.length + this.pane.pos.length) / 9 }

  meshes(name: string): THREE.Mesh[] {
    const f32 = (a: number[], n: number): THREE.Float32BufferAttribute => new THREE.Float32BufferAttribute(a, n), out: THREE.Mesh[] = []
    const mesh = (src: { pos: number[]; nor: number[]; col?: number[]; uv?: number[] }, mat: THREE.Material, what: string): void => {
      if (!src.pos.length) { mat.dispose(); return }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', f32(src.pos, 3)); g.setAttribute('normal', f32(src.nor, 3))
      if (src.col) g.setAttribute('color', f32(src.col, 3))
      if (src.uv) g.setAttribute('uv', f32(src.uv, 2))
      g.computeBoundingSphere()
      const m = new THREE.Mesh(g, mat); m.name = mat.name = `${name}-${what}`; out.push(m)
    }
    mesh(this.solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide }), 'solid')
    mesh(this.wire, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, map: meshPicture(), transparent: true, depthWrite: false }), 'net')
    mesh(this.pane, new THREE.MeshStandardMaterial({ color: 0x9fb8b4, roughness: 0.06, metalness: 0, side: THREE.DoubleSide, transparent: true, opacity: 0.16, depthWrite: false }), 'glass')
    out.forEach((m, i) => { m.renderOrder = 5 + i * 0.01; m.castShadow = i === 0 && m.name.endsWith('solid'); m.receiveShadow = m.castShadow })
    return out
  }
}

/** Openings along a side of the picture of the mesh. */
const CELLS = 4
let picture: THREE.DataTexture | null = null
function meshPicture(): THREE.DataTexture {
  if (picture) return picture
  const n = 128, cell = n / CELLS, data = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    // Wire of a ninth of its opening, with soft sides.
    const d = Math.min(x % cell, cell - (x % cell), y % cell, cell - (y % cell)), a = Math.max(0, Math.min(1, 2.4 - d))
    const i = (y * n + x) * 4
    data[i] = data[i + 1] = data[i + 2] = 255; data[i + 3] = Math.round(a * 235)
  }
  picture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat)
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping; picture.minFilter = THREE.LinearMipmapLinearFilter; picture.magFilter = THREE.LinearFilter
  picture.generateMipmaps = true; picture.anisotropy = 8; picture.colorSpace = THREE.SRGBColorSpace; picture.needsUpdate = true
  return picture
}

export function* courtGearSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  const isGear = (k: string | undefined): k is PlayGear => (PLAY_GEAR as ReadonlyArray<string>).includes(k ?? '')
  if (!features.some((f) => (f.style.sport && f.ring) || (f.point && (isGear(f.style.play) || f.style.gate)))) return null
  const L = localFrame(opts), plans: CourtPlan[] = []
  for (const f of features) {
    if (!f.style.sport || !f.ring || f.ring.length < 4) continue
    const plan = planCourt(f.id, f.style.sport, f.ring.map(L.toLocal), f.style.lit)
    // One outline inside another is a second drawing of the same court.
    if (plan && Math.hypot(plan.c.x, plan.c.y) < REACH_M && !plans.some((q) => Math.hypot(q.c.x - plan.c.x, q.c.y - plan.c.y) < 2.5)) plans.push(plan)
  }
  plans.sort((a, b) => Math.hypot(a.c.x, a.c.y) - Math.hypot(b.c.x, b.c.y))
  const soup = new CourtSoup(), drawn: CourtPlan[] = []
  for (const p of plans.slice(0, MOST)) {
    const place = (s: number, t: number) => ({ x: p.c.x + p.u.x * s - p.u.y * t, y: p.c.y + p.u.y * s + p.u.x * t })
    const hl = p.outerLong / 2, hw = p.outerWide / 2
    if ([[0, 0], [-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].some(([s, t]) => L.excluded(place(s, t)))) continue
    // The floor is the plane through its corners: a court is level, or tilted as a whole.
    const z = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([s, t]) => L.groundM(place(s, t)))
    if (!z.every(Number.isFinite)) continue
    const mid = (z[0] + z[1] + z[2] + z[3]) / 4, ds = (z[1] + z[2] - z[0] - z[3]) / (4 * hl), dt = (z[2] + z[3] - z[0] - z[1]) / (4 * hw)
    buildCourt(p, soup.parts(([s, t, h]) => { const q = place(s, t); return [q.x, q.y, mid + ds * s + dt * t + FLOOR_M + h] }), Math.hypot(p.c.x, p.c.y) < NEAR_M)
    drawn.push(p)
    yield
  }
  const played: Array<{ id: string; kind: PlayGear }> = []
  for (const f of features) {
    const kind = f.style.play
    if (!f.point || !isGear(kind) || played.length >= MOST) continue
    const at = L.toLocal(f.point), d = Math.hypot(at.x, at.y), z = L.groundM(at)
    if (d > REACH_M || !Number.isFinite(z) || L.excluded(at)) continue
    const yaw = f.style.directionDeg !== undefined ? ((90 - f.style.directionDeg) * Math.PI) / 180 : variate(f.id, 810) * Math.PI * 2, c = Math.cos(yaw), s = Math.sin(yaw)
    buildPlay(kind, f.id, soup.parts(([x, y, h]) => [at.x + x * c - y * s, at.y + x * s + y * c, z + FLOOR_M + h]), d < NEAR_M)
    played.push({ id: f.id, kind })
    if (played.length % 12 === 0) yield
  }
  let gates = 0
  for (const f of features) {
    const g = f.style.gate
    if (!f.point || !g || gates >= 2 * MOST) continue
    const at = L.toLocal(f.point), d = Math.hypot(at.x, at.y), yaw = ((90 - (f.style.directionDeg ?? 0)) * Math.PI) / 180, c = Math.cos(yaw), s = Math.sin(yaw), end = (k: number): number => L.groundM({ x: at.x + (c * k * g.wideM) / 2, y: at.y + (s * k * g.wideM) / 2 })
    // On a slope it hangs from the higher side, as gates do.
    const z = Math.max(end(-1), end(1), L.groundM(at))
    if (d > REACH_M || !Number.isFinite(z) || L.excluded(at)) continue
    buildGate(g, f.id, soup.parts(([x, y, h]) => [at.x + x * c - y * s, at.y + x * s + y * c, z + (h < 0 ? h * 3 : h)]), d < NEAR_M)
    if (++gates % 24 === 0) yield
  }
  if (drawn.length + played.length + gates === 0) return null
  const group = L.group('osm-court-gear')
  for (const m of soup.meshes('osm-court')) group.add(m)
  group.userData.estimated = 'Outline, sport and kind of thing are the map\'s; the equipment is the usual one, by the rules of that sport, not surveyed.'
  group.userData.courts = drawn.map((p) => ({ id: p.id, kind: p.kind, longM: +p.long.toFixed(1), wideM: +p.wide.toFixed(1), lit: p.lit }))
  group.userData.play = played
  group.userData.gates = gates
  return group
}
/** The paving of a court lies this much over the ground. */
const FLOOR_M = 0.06
