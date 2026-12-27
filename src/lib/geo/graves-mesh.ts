// ─── graves-mesh ──────────────────────────────────────────────────────────────
// Draws the stones `graves` lays out: one instanced draw a kind, simple ones far away.

import * as THREE from 'three'
import type { RGB } from './building-soup'
import { planGraves, type Grave, type StoneKind } from './graves'
import { Kit, type P3 } from './japanese-kit'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

const REACH_M = 800, NEAR_M = 170, MOST = 20_000, MOST_FINE = 1500
// Of a middling grey: each stone's own tone multiplies it.
const G: RGB = [0.80, 0.79, 0.77], PALE: RGB = [0.95, 0.94, 0.91], DEEP: RGB = [0.42, 0.42, 0.42]
/** Granites, from pale to nearly black, and the marbles of the west. */
const JAPAN: ReadonlyArray<RGB> = [[0.44, 0.44, 0.43], [0.36, 0.365, 0.36], [0.50, 0.49, 0.46], [0.27, 0.28, 0.28], [0.40, 0.37, 0.34], [0.115, 0.12, 0.125]], WEST: ReadonlyArray<RGB> = [[0.56, 0.55, 0.51], [0.42, 0.42, 0.40], [0.20, 0.20, 0.205], [0.50, 0.46, 0.39], [0.36, 0.33, 0.31]]

/** The stone looks along +x, its foot at 0. */
export function stone(kind: StoneKind, fine: boolean): Kit {
  const k = new Kit(), b = (x: number, y: number, hx: number, hy: number, z0: number, z1: number, t: RGB): void => k.box({ x, y }, { x: 1, y: 0 }, hx, hy, z0, z1, t)
  const cross = (x: number, z: number, h: number, w: number, t: RGB): void => { b(x, 0, w * 0.13, w * 0.13, z, z + h, t); b(x, 0, w * 0.13, w * 0.5, z + h * 0.58, z + h * 0.58 + w * 0.26, t) }
  switch (kind) {
    case 'family': case 'family-slats': case 'pagodita': {
      if (!fine) { b(0, 0, 0.62, 0.58, -0.6, 0.24, G); b(-0.12, 0, 0.27, 0.27, 0.24, 0.62, G); b(-0.12, 0, 0.145, 0.145, 0.62, 1.42, PALE); break }
      // A plot with its kerb, gravel inside, and steps of stone up to the shaft.
      b(0, 0, 0.66, 0.60, -0.8, 0.16, G)
      for (const e of [-1, 1]) { b(0, e * 0.55, 0.66, 0.05, 0.16, 0.30, PALE); b(0.60, e * 0.36, 0.06, 0.20, 0.16, 0.30, PALE); b(0.60, e * 0.19, 0.055, 0.055, 0.16, 0.56, G) }
      b(-0.16, 0, 0.36, 0.36, 0.16, 0.36, G); b(-0.16, 0, 0.27, 0.27, 0.36, 0.56, PALE); b(-0.16, 0, 0.20, 0.20, 0.56, 0.70, G)
      if (kind === 'pagodita') {
        // Five stones for five elements: cube, ball, roof, bowl, jewel.
        b(-0.16, 0, 0.16, 0.16, 0.70, 0.98, PALE); k.drum(-0.16, 0, 0.10, 0.17, 0.98, 1.10, 10, G); k.drum(-0.16, 0, 0.17, 0.10, 1.10, 1.24, 10, G); k.drum(-0.16, 0, 0.25, 0.09, 1.24, 1.42, 4, PALE, false); k.drum(-0.16, 0, 0.07, 0.11, 1.42, 1.50, 8, G); k.drum(-0.16, 0, 0.09, 0.0, 1.50, 1.68, 8, G)
      } else {
        b(-0.16, 0, 0.135, 0.135, 0.70, 1.42, PALE); k.drum(-0.16, 0, 0.19, 0.10, 1.42, 1.47, 4, PALE, false)
        // What is carved in it, as a darker field and no word.
        b(-0.022, 0, 0.003, 0.045, 0.80, 1.34, DEEP)
      }
      // Flowers on both sides, the bowl for incense between.
      for (const e of [-1, 1]) { k.drum(0.20, e * 0.17, 0.045, 0.05, 0.36, 0.52, 6, G); k.drum(0.20, e * 0.17, 0.03, 0.10, 0.52, 0.72, 5, [0.26, 0.44, 0.17]) ; k.drum(0.20, e * 0.17, 0.09, 0.0, 0.70, 0.80, 5, e > 0 ? [1.1, 0.85, 0.35] : [1.15, 1.05, 0.95]) }
      b(0.20, 0, 0.07, 0.10, 0.36, 0.48, G)
      if (kind === 'family-slats') {
        b(-0.62, 0, 0.03, 0.34, 0.95, 1.0, [0.5, 0.42, 0.32])
        for (let i = 0; i < 4; i++) { const y = -0.24 + i * 0.16, h = 1.75 + 0.14 * ((i * 5) % 3); b(-0.60, y, 0.008, 0.045, 0.1, h, i % 2 ? [1.05, 0.90, 0.66] : [0.82, 0.70, 0.52]); b(-0.60, y, 0.009, 0.028, h, h + 0.08, [0.82, 0.70, 0.52]) }
      }
      break
    }
    case 'headstone':
      b(0, 0, 0.20, 0.40, -0.4, 0.12, G); b(0, 0, 0.065, 0.33, 0.12, 0.80, PALE)
      // Its rounded head, and a darker field where a name would be.
      { const n = fine ? 8 : 4, p = (i: number, x: number): P3 => [x, Math.cos((i / n) * Math.PI) * 0.33, 0.80 + Math.sin((i / n) * Math.PI) * 0.20]; for (let i = 0; i < n; i++) { k.tri(p(i, 0.065), p(i + 1, 0.065), [0.065, 0, 0.80], [1, 0, 0], PALE); k.tri(p(i + 1, -0.065), p(i, -0.065), [-0.065, 0, 0.80], [-1, 0, 0], PALE); k.quad(p(i, -0.065), p(i + 1, -0.065), p(i + 1, 0.065), p(i, 0.065), PALE) } }
      if (fine) { b(0.068, 0, 0.003, 0.22, 0.42, 0.74, DEEP); b(0.95, 0, 0.72, 0.36, -0.2, 0.05, [0.30, 0.42, 0.20]); k.drum(0.32, 0.1, 0.03, 0.10, 0.1, 0.28, 5, [1.1, 0.5, 0.45]) }
      break
    case 'cross': b(0, 0, 0.26, 0.30, -0.4, 0.16, G); b(0, 0, 0.18, 0.22, 0.16, 0.32, PALE); cross(0, 0.32, 0.98, 0.56, PALE); break
    case 'slab': case 'slab-cross':
      b(0.25, 0, 1.06, 0.50, -0.6, 0.22, G); b(0.28, 0, 0.98, 0.42, 0.22, 0.34, PALE)
      b(-0.72, 0, 0.09, 0.44, 0.22, kind === 'slab' ? 0.98 : 0.70, PALE)
      if (kind === 'slab-cross') cross(-0.72, 0.70, 0.72, 0.42, PALE)
      if (fine) { b(-0.622, 0, 0.004, 0.27, 0.42, 0.62, DEEP); k.drum(-0.38, 0.24, 0.05, 0.13, 0.34, 0.58, 6, [1.2, 0.55, 0.45]); k.drum(-0.38, -0.24, 0.05, 0.12, 0.34, 0.54, 6, [1.2, 1.1, 0.7]) }
      break
    case 'niches': {
      // Two faces of niches back to back, under a small tiled roof: 14.5 m long, looks both ways along x.
      const L = 6.9, H = 3.5, D = 1.35, white: RGB = [1.6, 1.56, 1.45]
      b(0, 0, D, L, -1.0, H, white); b(0, 0, D + 0.16, L + 0.1, H, H + 0.14, [1.35, 1.25, 1.08])
      const a = (e: number, y: number): P3 => [e * (D + 0.22), y, H + 0.14], r = (y: number): P3 => [0, y, H + 0.62], tile: RGB = [0.90, 0.46, 0.29]
      k.quad(a(1, -L - 0.12), a(1, L + 0.12), r(L + 0.12), r(-L - 0.12), tile); k.quad(a(-1, L + 0.12), a(-1, -L - 0.12), r(-L - 0.12), r(L + 0.12), tile)
      k.tri(a(1, L + 0.12), a(-1, L + 0.12), r(L + 0.12), [0, 1, 0], white); k.tri(a(-1, -L - 0.12), a(1, -L - 0.12), r(-L - 0.12), [0, -1, 0], white)
      const cols = fine ? 17 : 9, rows = 4
      for (const e of [-1, 1]) for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const w = (2 * L) / cols, y = -L + (i + 0.5) * w, z = 0.24 + j * 0.80, q = (i * 7 + j * 5 + (e > 0 ? 3 : 0)) % 9, t: RGB = q < 4 ? [1.02, 1.0, 0.96] : q < 6 ? [0.46, 0.46, 0.47] : q < 8 ? [0.78, 0.74, 0.66] : [0.36, 0.34, 0.32]
        b(e * (D + 0.004), y, 0.008, w * 0.40, z, z + 0.62, t)
        if (fine && q % 3 === 0) k.drum(e * (D + 0.08), y + w * 0.2, 0.02, 0.10, z + 0.02, z + 0.24, 5, q === 0 ? [1.25, 0.5, 0.45] : [1.2, 1.05, 0.6])
      }
    }
  }
  return k
}

export function* graveSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  const yards = features.filter((f) => f.style.graves && f.ring)
  if (!yards.length) return null
  const L = localFrame(opts), eye = { x: 0, y: 0 }, all: Array<{ g: Grave; z: number; west: boolean; d: number }> = []
  const ways = features.filter((f) => f.kind === 'road' && f.ring && f.ring.length > 1).map((f) => ({ r: f.ring!.map(L.toLocal), half: f.widthM === undefined ? null : f.widthM / 2 + 0.45 }))
  const solid = features.filter((f) => (f.kind === 'building' || f.kind === 'water') && f.ring && f.ring.length > 2).map((f) => ({ r: f.ring!.map(L.toLocal), half: null }))
  const trees = features.filter((f) => f.kind === 'tree' && f.point).map((f) => L.toLocal(f.point!))
  yield
  const list = yards.map((f) => { const r = f.ring!.map(L.toLocal); return { f, r, d: Math.min(...r.map((p) => Math.hypot(p.x, p.y))) } }).filter((q) => q.d < REACH_M).sort((a, b) => a.d - b.d)
  for (const { f, r } of list) {
    if (all.length >= MOST) break
    const x0 = Math.min(...r.map((p) => p.x)), x1 = Math.max(...r.map((p) => p.x)), y0 = Math.min(...r.map((p) => p.y)), y1 = Math.max(...r.map((p) => p.y)), touch = (q: ReadonlyArray<{ x: number; y: number }>): boolean => { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (const p of q) { a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.y); d = Math.max(d, p.y) } return b > x0 - 4 && a < x1 + 4 && d > y0 - 4 && c < y1 + 4 }
    // What takes room, on squares of a metre: asked thousands of times.
    const W = Math.min(900, Math.ceil(x1 - x0) + 1), H = Math.min(900, Math.ceil(y1 - y0) + 1), full = new Uint8Array(W * H)
    const mark = (x: number, y: number, rad: number): void => { for (let i = Math.max(0, Math.floor(x - rad - x0)); i <= Math.min(W - 1, Math.floor(x + rad - x0)); i++) for (let j = Math.max(0, Math.floor(y - rad - y0)); j <= Math.min(H - 1, Math.floor(y + rad - y0)); j++) if (Math.hypot(i + 0.5 + x0 - x, j + 0.5 + y0 - y) < rad + 0.3) full[j * W + i] = 1 }
    for (const { r: q, half } of [...ways, ...solid]) {
      if (!touch(q)) continue
      if (half !== null) { for (let i = 1; i < q.length; i++) { const l = Math.hypot(q[i].x - q[i - 1].x, q[i].y - q[i - 1].y), n = Math.ceil(l) || 1; for (let k = 0; k <= n; k++) mark(q[i - 1].x + ((q[i].x - q[i - 1].x) * k) / n, q[i - 1].y + ((q[i].y - q[i - 1].y) * k) / n, half) } continue }
      const qx = q.map((p) => p.x), qy = q.map((p) => p.y)
      for (let i = Math.max(0, Math.floor(Math.min(...qx) - x0)); i <= Math.min(W - 1, Math.max(...qx) - x0); i++) for (let j = Math.max(0, Math.floor(Math.min(...qy) - y0)); j <= Math.min(H - 1, Math.max(...qy) - y0); j++) { const x = x0 + i + 0.5, y = y0 + j + 0.5; let hit = false; for (let a = 0, b = q.length - 1; a < q.length; b = a++) if (q[a].y > y !== q[b].y > y && x < ((q[b].x - q[a].x) * (y - q[a].y)) / (q[b].y - q[a].y) + q[a].x) hit = !hit; if (hit) full[j * W + i] = 1 }
    }
    for (const t of trees) if (t.x > x0 && t.x < x1 && t.y > y0 && t.y < y1) mark(t.x, t.y, 0.7)
    yield
    // The way up, measured over the whole of it.
    const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, e = Math.max(12, Math.min(40, Math.min(x1 - x0, y1 - y0) / 2)), dx = (L.groundM({ x: c.x + e, y: c.y }) - L.groundM({ x: c.x - e, y: c.y })) / (2 * e), dy = (L.groundM({ x: c.x, y: c.y + e }) - L.groundM({ x: c.x, y: c.y - e })) / (2 * e), g = Math.hypot(dx, dy)
    const plan = planGraves(r, (f.holes ?? []).map((h) => h.map(L.toLocal)), f.style.graves!, MOST - all.length, eye, (p) => { const i = Math.floor(p.x - x0), j = Math.floor(p.y - y0); return i >= 0 && j >= 0 && i < W && j < H && !full[j * W + i] }, Number.isFinite(g) && g > 0.07 ? { x: dx / g, y: dy / g } : null)
    let n = 0
    for (const q of plan) {
      const z = L.groundM(q)
      if (Number.isFinite(z) && !L.excluded(q)) all.push({ g: q, z, west: f.style.graves!.form !== 'japanese', d: Math.hypot(q.x, q.y) })
      if (++n % 800 === 0) yield
    }
    yield
  }
  if (!all.length) return null
  all.sort((a, b) => a.d - b.d)
  const sets = new Map<string, { kind: StoneKind; fine: boolean; at: typeof all }>()
  all.forEach((q, i) => { const fine = i < MOST_FINE && q.d < NEAR_M, kind = !fine && q.g.kind.startsWith('fam') ? 'family' : q.g.kind, k = `${kind}${fine ? '' : '-far'}`; let s = sets.get(k); if (!s) sets.set(k, s = { kind, fine, at: [] }); s.at.push(q) })
  const group = L.group('osm-graves'), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 }), up = new THREE.Vector3(0, 0, 1), m = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color()
  for (const [name, s] of sets) {
    const k = stone(s.kind, s.fine), geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(k.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(k.nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(k.col, 3))
    const mesh = new THREE.InstancedMesh(geo, mat, s.at.length)
    s.at.forEach(({ g, z, west }, i) => {
      const of = west ? WEST : JAPAN, t = s.kind === 'niches' ? [0.48, 0.46, 0.42] as const : of[Math.floor(g.tone * 997) % of.length], v = 0.92 + 0.16 * ((g.tone * 31) % 1)
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(g.x, g.y, z), q.setFromAxisAngle(up, g.yaw), new THREE.Vector3(1, 1, s.kind === 'niches' ? 1 : g.k))); mesh.setColorAt(i, col.setRGB(t[0] * v, t[1] * v, t[2] * v))
    })
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere(); mesh.name = `osm-graves-${name}`; mesh.userData.standsUp = true; group.add(mesh)
    yield
  }
  group.userData.estimated = 'The cemetery is the map\'s; its rows and stones are the usual ones of the country, not surveyed.'
  group.userData.graves = all.length
  return group
}
