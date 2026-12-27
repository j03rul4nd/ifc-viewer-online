// ─── ski-pois ─────────────────────────────────────────────────────────────────
// Points of interest of the ski area in 3D: mountain restaurants, cafés and
// huts as small buildings (the OSM footprint when mapped, else a box), ski
// schools and rentals, car parks as flat areas, lakes (Estanys) as flat water
// and snow cannons as small poles. Labels carry an icon, the name and the
// elevation, are thinned so two never sit within a few hundred metres, and fade
// with camera distance (a car park label only shows up close).
//
// Materials are neutral stone/timber tones. Grandvalira's real architecture is
// NOT verified from a source (stone and wood is an assumption), so no specific
// building is modelled.
//
// Scene convention (repo-wide): x = east, y = up, z = −north, metres.

import * as THREE from 'three'
import { crispScale, crispTexture } from '../geo/crisp-text'
import type { SkiPoi, SkiPoiKind } from './ski-data'

export interface PoisProjection {
  project(lon: number, lat: number): { x: number; z: number }
  groundAt(x: number, z: number): number | null
}

export interface PoiStyle {
  /** Icon disc colour. */
  color: string
  /** Label shown below this camera distance, metres (0 = no label). */
  labelMaxM: number
  /** Declutter priority: higher keeps its label when two collide. */
  priority: number
}

export const POI_STYLES: Record<SkiPoiKind, PoiStyle> = {
  restaurant: { color: '#c0572b', labelMaxM: 5000, priority: 5 }, // theme-allow-color: 3D scene material
  alpine_hut: { color: '#7a5230', labelMaxM: 6000, priority: 5 }, // theme-allow-color: 3D scene material
  cafe: { color: '#9a6a3a', labelMaxM: 3000, priority: 3 }, // theme-allow-color: 3D scene material
  lake: { color: '#2f6f9a', labelMaxM: 4500, priority: 4 }, // theme-allow-color: 3D scene material
  ski_school: { color: '#2f7d4f', labelMaxM: 3000, priority: 2 }, // theme-allow-color: 3D scene material
  ski_rental: { color: '#5a5f9a', labelMaxM: 2500, priority: 1 }, // theme-allow-color: 3D scene material
  parking: { color: '#2a5db0', labelMaxM: 3000, priority: 1 }, // theme-allow-color: 3D scene material
  snow_cannon: { color: '#7f8a94', labelMaxM: 0, priority: 0 }, // theme-allow-color: 3D scene material
}

/** Kinds drawn as a building. */
export const BUILDING_KINDS: readonly SkiPoiKind[] = ['restaurant', 'cafe', 'alpine_hut', 'ski_school', 'ski_rental']

/** Two labels closer than this (metres, on the ground plane) keep only the higher priority one. */
export const LABEL_MIN_GAP_M = 300

export const MAX_SNOW_CANNONS = 800

const WALL = '#b9ad9c' // theme-allow-color: 3D scene material
const ROOF = '#5b514b' // theme-allow-color: 3D scene material
const WATER = '#3f7395' // theme-allow-color: 3D scene material
const PARKING = '#5d6166' // theme-allow-color: 3D scene material

/** "Pi de Migdia · 2100 m"; elevation rounded to 10 m, either part optional. */
export function poiLabelText(name: string | null, eleM: number | null): string | null {
  const ele = eleM !== null && Number.isFinite(eleM) ? `${Math.round(eleM / 10) * 10} m` : null
  if (name && ele) return `${name} · ${ele}`
  return name ?? null
}

export interface LabelCandidate { id: string; kind: SkiPoiKind; x: number; z: number; priority: number }

/** Greedy declutter: highest priority first, drop any label within `gapM` of one kept. */
export function declutter<T extends LabelCandidate>(cands: readonly T[], gapM = LABEL_MIN_GAP_M): T[] {
  const sorted = [...cands].sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))
  const kept: T[] = []
  for (const c of sorted) if (!kept.some((k) => Math.hypot(k.x - c.x, k.z - c.z) < gapM)) kept.push(c)
  return kept
}

/**
 * Scene-height → surveyed-elevation offset from peaks whose elevation is known:
 * the median of (ele − scene ground). Null with fewer than three samples.
 */
export function elevationDatum(samples: ReadonlyArray<{ ele: number; groundY: number | null }>): number | null {
  const d = samples.filter((s) => s.groundY !== null && Number.isFinite(s.groundY)).map((s) => s.ele - (s.groundY as number)).sort((a, b) => a - b)
  if (d.length < 3) return null
  return d[Math.floor(d.length / 2)]
}

function ground(proj: PoisProjection, x: number, z: number): number {
  const g = proj.groundAt(x, z)
  return g !== null && Number.isFinite(g) ? g : 0
}

/** Little pictogram per kind, drawn in white on the icon disc. */
function drawIcon(ctx: CanvasRenderingContext2D, kind: SkiPoiKind, cx: number, cy: number, r: number): void {
  ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = 2.4; ctx.lineCap = 'round' // theme-allow-color: 3D scene material
  const s = r * 0.55
  ctx.beginPath()
  switch (kind) {
    case 'restaurant':
      // Fork and knife.
      ctx.moveTo(cx - s * 0.5, cy - s); ctx.lineTo(cx - s * 0.5, cy + s)
      ctx.moveTo(cx - s * 0.85, cy - s); ctx.lineTo(cx - s * 0.85, cy - s * 0.2); ctx.lineTo(cx - s * 0.15, cy - s * 0.2); ctx.lineTo(cx - s * 0.15, cy - s)
      ctx.moveTo(cx + s * 0.5, cy + s); ctx.lineTo(cx + s * 0.5, cy - s); ctx.quadraticCurveTo(cx + s, cy - s * 0.4, cx + s * 0.5, cy)
      ctx.stroke(); break
    case 'cafe':
      ctx.rect(cx - s * 0.8, cy - s * 0.4, s * 1.2, s * 1.1)
      ctx.moveTo(cx + s * 0.4, cy - s * 0.1); ctx.arc(cx + s * 0.55, cy + s * 0.15, s * 0.3, -Math.PI / 2, Math.PI / 2)
      ctx.stroke(); break
    case 'alpine_hut':
      ctx.moveTo(cx - s, cy + s * 0.8); ctx.lineTo(cx - s, cy - s * 0.1); ctx.lineTo(cx, cy - s); ctx.lineTo(cx + s, cy - s * 0.1); ctx.lineTo(cx + s, cy + s * 0.8); ctx.closePath()
      ctx.stroke(); break
    case 'lake':
      for (const dy of [-0.4, 0.3]) { ctx.moveTo(cx - s, cy + s * dy); ctx.quadraticCurveTo(cx - s * 0.5, cy + s * (dy - 0.4), cx, cy + s * dy); ctx.quadraticCurveTo(cx + s * 0.5, cy + s * (dy + 0.4), cx + s, cy + s * dy) }
      ctx.stroke(); break
    default: {
      const letter = kind === 'parking' ? 'P' : kind === 'ski_school' ? 'S' : 'R'
      ctx.font = `700 ${Math.round(r * 1.2)}px system-ui, sans-serif`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(letter, cx, cy + 1)
    }
  }
}

/** Label height as a fraction of the viewport (sprite with sizeAttenuation off). */
const LABEL_SCREEN_H = 0.026

/** Icon + text label as a constant-size sprite; null without a 2D canvas (tests, workers). */
export function iconLabelSprite(text: string, kind: SkiPoiKind | 'snow_park', color: string): THREE.Sprite | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext?.('2d')
  if (!ctx) return null
  const font = '600 26px system-ui, sans-serif'
  const H = 40; const R = 15
  ctx.font = font
  const w = Math.ceil(ctx.measureText(text).width) + H + 14
  const k = crispScale(LABEL_SCREEN_H, H)
  canvas.width = Math.round(w * k); canvas.height = Math.round(H * k)
  ctx.scale(k, k)
  ctx.fillStyle = 'rgba(255,255,255,0.9)' // theme-allow-color: 3D scene material
  ctx.beginPath(); ctx.roundRect?.(0, 0, w, H, 8); if (!ctx.roundRect) ctx.rect(0, 0, w, H); ctx.fill()
  ctx.fillStyle = color
  ctx.beginPath(); ctx.arc(H / 2, H / 2, R, 0, Math.PI * 2); ctx.fill()
  if (kind !== 'snow_park') drawIcon(ctx, kind, H / 2, H / 2, R)
  ctx.font = font; ctx.fillStyle = '#1d1f22'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left' // theme-allow-color: 3D scene material
  ctx.fillText(text, H + 4, H / 2 + 1)
  const tex = crispTexture(canvas)
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false, fog: false })
  const s = new THREE.Sprite(mat)
  s.scale.set(LABEL_SCREEN_H * (w / H), LABEL_SCREEN_H, 1)
  s.center.set(0.5, 0)
  s.renderOrder = 10
  return s
}

/** Fade a sprite out beyond `maxM` from the camera (checked every frame it is drawn). */
export function fadeWithDistance(sprite: THREE.Sprite, maxM: number): void {
  const mat = sprite.material
  const v = new THREE.Vector3()
  sprite.onBeforeRender = (_r, _s, camera) => {
    const d = camera.getWorldPosition(v).distanceTo(sprite.getWorldPosition(new THREE.Vector3()))
    // Full under 70 % of the range, gone at the range.
    const k = Math.min(1, Math.max(0, (maxM - d) / (maxM * 0.3)))
    mat.opacity = k
  }
}

/** Triangulated flat polygon at height y (scene ring in x/z). */
function flatPolygon(ring: Array<{ x: number; z: number }>, y: number): number[] {
  const pts = ring.slice()
  if (pts.length > 2 && pts[0].x === pts[pts.length - 1].x && pts[0].z === pts[pts.length - 1].z) pts.pop()
  if (pts.length < 3) return []
  const v2 = pts.map((p) => new THREE.Vector2(p.x, p.z))
  const tris = THREE.ShapeUtils.triangulateShape(v2, [])
  const out: number[] = []
  for (const [a, b, c] of tris) for (const i of [a, b, c]) out.push(pts[i].x, y, pts[i].z)
  return out
}

function extrude(ring: Array<{ x: number; z: number }>, base: number, height: number): THREE.BufferGeometry | null {
  const pts = ring.slice()
  if (pts.length > 2 && pts[0].x === pts[pts.length - 1].x && pts[0].z === pts[pts.length - 1].z) pts.pop()
  if (pts.length < 3) return null
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z))), { depth: height, bevelEnabled: false })
  g.rotateX(-Math.PI / 2)
  g.translate(0, base, 0)
  return g.toNonIndexed()
}

export interface PoisOptions {
  capScale?: number
  labels?: boolean
  /** Scene-height → elevation offset (elevationDatum), for POIs without a mapped `ele`. */
  datumM?: number | null
}

export interface BuiltPois {
  group: THREE.Group
  stats: { buildings: number; lakes: number; parkings: number; cannons: number; labels: number }
  dispose(): void
}

export function buildSkiPois(pois: readonly SkiPoi[], proj: PoisProjection, options: PoisOptions = {}): BuiltPois {
  const capScale = options.capScale ?? 1
  const group = new THREE.Group()
  group.name = 'ski-pois'
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const buildingGeoms: THREE.BufferGeometry[] = []
  const roofs: number[] = []
  const water: number[] = []
  const parking: number[] = []
  const cannons: THREE.Matrix4[] = []
  const boxes: THREE.Matrix4[] = []
  const cands: Array<LabelCandidate & { text: string; y: number }> = []
  const cannonCap = Math.floor(MAX_SNOW_CANNONS * capScale)
  let lakes = 0; let parkings = 0

  for (const p of pois) {
    const c = proj.project(p.at[0], p.at[1])
    const gy = ground(proj, c.x, c.z)
    const ring = p.footprint?.map(([lon, lat]) => proj.project(lon, lat)) ?? null
    let top = gy
    if (p.kind === 'snow_cannon') {
      if (cannons.length < cannonCap) cannons.push(new THREE.Matrix4().makeTranslation(c.x, gy, c.z))
      continue
    }
    if (p.kind === 'lake' && ring) {
      // Flat water at the lowest shore point, so the surface never floats above the bank.
      const y = Math.min(...ring.map((r) => ground(proj, r.x, r.z))) + 0.4
      water.push(...flatPolygon(ring, y)); lakes++; top = y
    } else if (p.kind === 'parking') {
      if (ring) {
        const y = ring.reduce((n, r) => n + ground(proj, r.x, r.z), 0) / ring.length + 0.6
        parking.push(...flatPolygon(ring, y))
      }
      parkings++
    } else if ((BUILDING_KINDS as readonly string[]).includes(p.kind)) {
      const h = (p.levels ?? (p.kind === 'restaurant' ? 2 : 1.5)) * 3.4
      if (ring && ring.length >= 4) {
        const base = Math.min(...ring.map((r) => ground(proj, r.x, r.z))) - 1
        const g = extrude(ring, base, h + (gy - base))
        if (g) buildingGeoms.push(g)
        roofs.push(...flatPolygon(ring, gy + h + 0.15))
        top = gy + h
      } else {
        const [w, d] = p.kind === 'restaurant' ? [18, 12] : p.kind === 'alpine_hut' ? [10, 8] : [9, 7]
        boxes.push(new THREE.Matrix4().compose(new THREE.Vector3(c.x, gy - 1, c.z), new THREE.Quaternion(), new THREE.Vector3(w, h + 1, d)))
        top = gy + h
      }
    }
    const style = POI_STYLES[p.kind]
    const ele = p.ele ?? (options.datumM !== undefined && options.datumM !== null ? gy + options.datumM : null)
    const text = p.kind === 'parking' && !p.name ? 'P' : poiLabelText(p.name, p.kind === 'parking' ? null : ele)
    if (text && style.labelMaxM > 0) cands.push({ id: p.id, kind: p.kind, x: c.x, z: c.z, priority: style.priority + (p.name ? 0.5 : 0), text, y: top + 6 })
  }

  const wallMat = new THREE.MeshLambertMaterial({ color: WALL }); materials.push(wallMat)
  const roofMat = new THREE.MeshLambertMaterial({ color: ROOF, side: THREE.DoubleSide }); materials.push(roofMat)
  if (buildingGeoms.length) {
    const n = buildingGeoms.reduce((k, g) => k + g.getAttribute('position').count, 0)
    const pos = new Float32Array(n * 3); let off = 0
    for (const g of buildingGeoms) { pos.set(g.getAttribute('position').array as Float32Array, off); off += g.getAttribute('position').count * 3; g.dispose() }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.computeVertexNormals()
    geometries.push(geo)
    const m = new THREE.Mesh(geo, wallMat); m.name = 'ski-poi-buildings'; group.add(m)
  }
  const flat = (arr: number[], material: THREE.Material, name: string, renderOrder = 0) => {
    if (!arr.length) return
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); geo.computeVertexNormals()
    geometries.push(geo)
    const m = new THREE.Mesh(geo, material); m.name = name; m.renderOrder = renderOrder; group.add(m)
  }
  flat(roofs, roofMat, 'ski-poi-roofs')
  const waterMat = new THREE.MeshLambertMaterial({ color: WATER, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  materials.push(waterMat)
  flat(water, waterMat, 'ski-lakes', 1)
  const parkMat = new THREE.MeshLambertMaterial({ color: PARKING, side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  materials.push(parkMat)
  flat(parking, parkMat, 'ski-parkings', 1)

  const inst = (geo: THREE.BufferGeometry, material: THREE.Material, ms: THREE.Matrix4[], name: string) => {
    geometries.push(geo)
    if (!ms.length) return
    const im = new THREE.InstancedMesh(geo, material, ms.length)
    ms.forEach((m, i) => im.setMatrixAt(i, m))
    im.instanceMatrix.needsUpdate = true
    im.computeBoundingSphere()
    im.name = name; group.add(im)
  }
  inst(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), wallMat, boxes, 'ski-poi-boxes')
  inst(new THREE.BoxGeometry(1.1, 0.06, 1.1).translate(0, 1.0, 0), roofMat, boxes.map((m) => m.clone()), 'ski-poi-box-roofs')
  const cannonMat = new THREE.MeshLambertMaterial({ color: '#9aa3ab' }); materials.push(cannonMat) // theme-allow-color: 3D scene material
  const pole = new THREE.CylinderGeometry(0.09, 0.12, 4.5, 5).translate(0, 2.25, 0)
  const head = new THREE.CylinderGeometry(0.35, 0.25, 0.9, 6).rotateX(Math.PI / 2.6).translate(0, 4.6, 0.2)
  const cannonGeo = new THREE.BufferGeometry()
  const pa = pole.toNonIndexed().getAttribute('position'); const ha = head.toNonIndexed().getAttribute('position')
  const cp = new Float32Array((pa.count + ha.count) * 3); cp.set(pa.array as Float32Array, 0); cp.set(ha.array as Float32Array, pa.count * 3)
  cannonGeo.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cannonGeo.computeVertexNormals()
  pole.dispose(); head.dispose()
  inst(cannonGeo, cannonMat, cannons, 'ski-snow-cannons')

  let labels = 0
  if (options.labels !== false) {
    for (const c of declutter(cands)) {
      const style = POI_STYLES[c.kind]
      const s = iconLabelSprite(c.text, c.kind, style.color)
      if (!s) continue
      s.position.set(c.x, c.y, c.z)
      s.name = `ski-poi-label-${c.kind}`
      fadeWithDistance(s, style.labelMaxM)
      materials.push(s.material)
      group.add(s)
      labels++
    }
  }

  let disposed = false
  return {
    group,
    stats: { buildings: buildingGeoms.length + boxes.length, lakes, parkings, cannons: cannons.length, labels },
    dispose() {
      if (disposed) return
      disposed = true
      group.removeFromParent()
      for (const c of group.children) if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).dispose()
      for (const g of geometries) g.dispose()
      for (const m of materials) { (m as THREE.SpriteMaterial).map?.dispose(); m.dispose() }
      group.clear()
    },
  }
}
