// ─── port-waterfront ──────────────────────────────────────────────────────────
// Everything built at the edge of the water, each on what really carries it:
//
//   • a PONTOON floats: low, thin, held by guide piles taller than itself;
//   • a PIER or a jetty stands on piles, with a dark underside and water under it;
//   • a QUAY area is solid down past the waterline;
//   • a BREAKWATER or groyne is a mound of armour stone, not a slab;
//   • along a mapped quay there are bollards, fenders and ladders.
//
// The outline is OSM's. Which of the first two a deck is comes from `floating=*`
// when it is there, and else from where it lies: a narrow deck inside a mapped
// marina, or a narrow one that touches no land, floats. Freeboards, pile spacing and
// block sizes are the usual ones of each kind and nothing measured.
//
// Heights are over the level of the water it stands in, lake or sea: never over the
// elevation, which over a harbour is moored ships (see buildPierLayer).

import * as THREE from 'three'
import { latLonToNormalized } from './geo-math'
import { variate } from './feature-variation'
import { ringTester } from './pond-carve'
import { propCapScale } from './scene-budget'
import { armourStone, bollardShape, fenderShape, ladderShape, pileShape } from './port-shapes'
import { outlineDistance } from './beach-profile'
import { applyGroundDepthNudge } from './ground-depth-nudge'
import { fetchAt, waterField } from './water-field'
import { groundFrameFor, type LayerMesh, type LayerMeshOptions } from './osm-scene'
import type { LatLonPoint, OsmFeature } from './osm-features'

type P = { x: number; y: number }

export const PONTOON_DECK_M = 0.55
/** A pier over the sea, and a jetty on a lake, which has no tide and little swell. */
export const PIER_DECK_M = 1.5
export const JETTY_DECK_M = 0.75
export const MOLE_CREST_M = 3.0
/** A pontoon is a walkway: wider than this, metres, and it is a pier or a platform. */
const PONTOON_MAX_M = 6.5

const MAX_STONES = Math.round(9000 * propCapScale())
const MAX_PILES = Math.round(3000 * propCapScale())
const MAX_FITTINGS = Math.round(1500 * propCapScale())

/** An outline as decks and boats both read it: open, counter-clockwise, no point twice. */
export function deckRing(line: ReadonlyArray<P>): P[] {
  const r = line.filter((p, i) => i === 0 || Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) > 0.05)
  if (r.length > 2 && Math.hypot(r[0].x - r[r.length - 1].x, r[0].y - r[r.length - 1].y) < 0.05) r.pop()
  return signedArea(r) < 0 ? r.reverse() : r
}

/** Metres between boats along one side of a pontoon: berths are let by the metre, one size to a side. */
export function berthSpacingM(id: string, side: number): number {
  const roll = variate(`${id}:${side}`, 4)
  return roll < 0.25 ? 3.4 : roll < 0.8 ? 4.5 : 5.6
}
/** Where the first berth of a side starts, metres from its corner. */
export const BERTH_START_M = 0.8

export type DeckKind = 'pontoon' | 'pier' | 'quay'

/** Mean width of an outline: area over half the perimeter. Exact for a long rectangle. */
export function meanWidthM(ring: ReadonlyArray<P>): number {
  let area = 0, round = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    area += ring[j].x * ring[i].y - ring[i].x * ring[j].y
    round += Math.hypot(ring[i].x - ring[j].x, ring[i].y - ring[j].y)
  }
  return round > 0 ? Math.abs(area) / round : 0
}

/** The two sides of a centreline, mitred so a bend has neither a gap nor a fold. */
export function ribbon(line: ReadonlyArray<P>, half: number): P[] {
  const pts = line.filter((p, i) => i === 0 || Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) > 0.05)
  if (pts.length < 2) return []
  const left: P[] = [], right: P[] = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(pts.length - 1, i + 1)]
    const n = (p: P, q: P): P => { const l = Math.hypot(q.x - p.x, q.y - p.y) || 1; return { x: -(q.y - p.y) / l, y: (q.x - p.x) / l } }
    const n0 = i > 0 ? n(a, b) : n(b, c), n1 = i < pts.length - 1 ? n(b, c) : n0
    const mx = n0.x + n1.x, my = n0.y + n1.y, l2 = mx * mx + my * my
    // Past a right angle and a half the mitre runs away: held to twice the width.
    const k = l2 < 0.5 ? 1 : Math.min(2, 2 / l2)
    left.push({ x: b.x + mx * half * k, y: b.y + my * half * k })
    right.push({ x: b.x - mx * half * k, y: b.y - my * half * k })
  }
  return [...right, ...left.reverse()]
}

const signedArea = (r: ReadonlyArray<P>): number => {
  let a = 0
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j].x * r[i].y - r[i].x * r[j].y
  return a / 2
}

/** Whether a deck floats, from its tags, its width and where it is. */
export function deckKind(f: OsmFeature, ring: ReadonlyArray<P>, inMarina: boolean, landed: boolean): DeckKind {
  if (f.style.pierKind === 'quay') return 'quay'
  if (f.style.floating !== undefined) return f.style.floating ? 'pontoon' : 'pier'
  const narrow = (f.widthM ?? meanWidthM(ring)) <= PONTOON_MAX_M
  return narrow && f.style.roadClass === undefined && (inMarina || !landed) ? 'pontoon' : 'pier'
}

// ── Armour ────────────────────────────────────────────────────────────────────

export interface Stone { x: number; y: number; z: number; size: number; turn: number; tilt: number; tone: number }

/**
 * Blocks over the slopes of a mound along `line` (its crest), `half` metres to each
 * foot, `crest` over the water. Laid in courses from the crest down past the water,
 * thick enough to hide the mound. `keep` says where there is room for one.
 */
export function armourStones(
  id: string, line: ReadonlyArray<P>, half: number, crest: number, sides: ReadonlyArray<1 | -1>,
  keep: (x: number, y: number) => boolean, size = 1.7,
): Stone[] {
  const out: Stone[] = []
  const courses = Math.max(2, Math.round(Math.hypot(half, crest + 1.2) / (size * 0.72)))
  let at = 0
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.1) continue
    const ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, n = Math.max(1, Math.round(l / (size * 0.8)))
    for (let s = 0; s < n; s++) for (const side of sides) for (let c = 0; c <= courses; c++) {
      const key = `${id}:${at + s}:${side}:${c}`
      const t = c / courses, along = ((s + (c % 2) * 0.5 + (variate(key, 1) - 0.5) * 0.5) / n) * l, off = side * (0.25 + (half - 0.25) * t) + (variate(key, 2) - 0.5) * 0.4
      const x = a.x + ux * along - uy * off, y = a.y + uy * along + ux * off
      if (!keep(x, y)) continue
      out.push({
        x, y, z: crest - (crest + 1.2) * t + (variate(key, 3) - 0.5) * 0.35 - size * 0.2,
        size: size * (0.8 + 0.65 * variate(key, 4)), turn: variate(key, 5) * Math.PI * 2, tilt: (variate(key, 6) - 0.5) * 1.1, tone: 0.82 + 0.30 * variate(key, 7),
      })
    }
    at += n
  }
  return out
}

// ── The deck's surface ────────────────────────────────────────────────────────

/**
 * What stands in or on the water. The water is pulled toward the eye with the rest of
 * the ground (ground-depth-nudge) and biased besides, and is drawn after everything
 * solid: a deck half a metre over it lost to it from a hundred metres away. With the
 * same pull on both, only their heights decide.
 */
export function overWater<M extends THREE.Material>(material: M): M {
  material.polygonOffset = true
  material.polygonOffsetFactor = -4
  material.polygonOffsetUnits = -8
  return applyGroundDepthNudge(material)
}

/** Boards 14 cm wide, or slabs with a joint every five metres: `aDeck` is along, across, and which. */
function deckMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 })
  m.name = 'port-deck'
  m.customProgramCacheKey = () => 'port-deck'
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aDeck;\nvarying vec3 vDeck;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeck = aDeck;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDeck;\nfloat deckHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        if ( vDeck.z > 0.5 ) {
          float boards = step( 1.5, vDeck.z );
          vec2 size = mix( vec2( 5.0, 5.0 ), vec2( 0.145, 3.6 ), boards );
          vec2 q = vDeck.xy;
          q.y += boards * 1.7 * deckHash( vec2( floor( q.x / size.x ), 3.0 ) );
          vec2 reach = max( fwidth( vDeck.xy ), vec2( 1.0e-4 ) );
          float gap = mix( 0.03, 0.011, boards );
          vec2 d = abs( fract( q / size + 0.5 ) - 0.5 ) * size;
          vec2 w = max( vec2( gap ), reach );
          vec2 line = ( 1.0 - smoothstep( w * 0.5, w, d ) ) * gap / w;
          float near = 1.0 - smoothstep( 0.2, 0.7, max( reach.x / size.x, reach.y / size.y ) );
          float tone = deckHash( floor( q / size ) ) - 0.5;
          diffuseColor.rgb *= ( 1.0 + tone * mix( 0.05, 0.26, boards ) * near ) * ( 1.0 - 0.6 * max( line.x, line.y ) );
        }`)
  }
  return overWater(m)
}

const WOOD = [0.23, 0.155, 0.10], CONCRETE = [0.30, 0.285, 0.25], FLOAT = [0.342, 0.354, 0.342], UNDER = [0.10, 0.10, 0.10], RUBBER = [0.06, 0.06, 0.065]
const DECK_TONES: Partial<Record<string, readonly number[]>> = {
  wood: WOOD, metal: [0.162, 0.178, 0.196], concrete: CONCRETE, paving_stones: [0.264, 0.233, 0.196], gravel: [0.26, 0.23, 0.185], asphalt: [0.075, 0.075, 0.08],
}

export interface WaterfrontOptions extends LayerMeshOptions {
  waterAt: ((nx: number, ny: number) => boolean) | null
}

/** Where the scene's metres are, for everything that is placed in them. */
export function waterfrontFrame(opts: LayerMeshOptions): {
  toLocal: (p: LatLonPoint) => P
  /** Scene metres (z) of the water at a point: the body it is in, else the sea. */
  waterZ: (x: number, y: number) => number
  /** The same of the ground as drawn. */
  groundZ: (x: number, y: number) => number
  isWater: (x: number, y: number) => boolean
  group: (name: string) => THREE.Group
} {
  const frame = groundFrameFor(opts), mToN = frame.mToN
  const o = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0)
  const level = opts.waterLevelM ?? null
  return {
    toLocal: (p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN } },
    waterZ: (x, y) => frame.zAtElevationM(level?.(o.nx + x * mToN, o.ny + y * mToN) ?? frame.seaLevelM) / mToN,
    groundZ: (x, y) => frame.groundZ(o.nx + x * mToN, o.ny + y * mToN) / mToN,
    isWater: (x, y) => level?.(o.nx + x * mToN, o.ny + y * mToN) !== null && level !== null,
    group: (name) => {
      const g = new THREE.Group()
      g.name = name
      g.position.set(o.nx, o.ny, 0)
      g.scale.setScalar(mToN)
      return g
    },
  }
}

/** The water a structure stands in: the first of its corners, or points just off them, that is wet. */
function levelOf(ring: ReadonlyArray<P>, at: ReturnType<typeof waterfrontFrame>): number {
  for (const r of [0, 3, 8]) for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
    for (const c of r === 0 ? [p, m] : [{ x: m.x + r, y: m.y }, { x: m.x - r, y: m.y }, { x: m.x, y: m.y + r }, { x: m.x, y: m.y - r }]) if (at.isWater(c.x, c.y)) return at.waterZ(c.x, c.y)
  }
  return at.waterZ(ring[0].x, ring[0].y)
}

interface Placed { x: number; y: number; z: number; yaw?: number; sx?: number; sz?: number; tone?: readonly number[] }

export function instanced(name: string, shape: THREE.BufferGeometry, at: ReadonlyArray<Placed>, material: THREE.Material): THREE.InstancedMesh | null {
  if (at.length === 0) { shape.dispose(); return null }
  const mesh = new THREE.InstancedMesh(shape, material, at.length)
  mesh.name = name
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color()
  at.forEach((p, i) => {
    mesh.setMatrixAt(i, m.compose(v.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw ?? 0), s.set(p.sx ?? 1, p.sx ?? 1, p.sz ?? p.sx ?? 1)))
    if (p.tone) mesh.setColorAt(i, c.setRGB(p.tone[0], p.tone[1], p.tone[2]))
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
  return mesh
}

/** The whole waterfront as one group, or null when nothing of it is mapped. */
export function buildWaterfront(features: ReadonlyArray<OsmFeature>, opts: WaterfrontOptions): LayerMesh<THREE.Group> | null {
  const mapped = features.filter((f) => f.kind === 'pier' && f.ring && f.ring.length >= 2)
  if (mapped.length === 0) return null
  const at = waterfrontFrame(opts)
  const marinas = mapped.filter((f) => f.style.pierKind === 'marina').map((f) => ringTester(f.ring!.map(at.toLocal)))
  const decks = mapped.filter((f) => f.widthM === undefined && (f.style.pierKind ?? 'deck') === 'deck' && f.ring!.length >= 3).map((f) => ringTester(f.ring!.map(at.toLocal)))
  const pos: number[] = [], col: number[] = [], deck: number[] = [], idx: number[] = []
  const piles: Placed[] = [], stones: Array<Stone & { base: number }> = [], bollards: Placed[] = [], fenders: Placed[] = [], ladders: Placed[] = []
  let count = 0, dropped = 0

  const vertex = (x: number, y: number, z: number, tone: readonly number[], k: number, a = 0, b = 0, w = 0): number => {
    pos.push(x, y, z); col.push(tone[0] * k, tone[1] * k, tone[2] * k); deck.push(a, b, w)
    return pos.length / 3 - 1
  }
  const face = (ring: ReadonlyArray<P>, z: number, tone: readonly number[], up: boolean, pattern: number, dir: P): boolean => {
    let tris: number[][]
    try { tris = THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(p.x, p.y)), []) } catch { return false }
    if (tris.length === 0) return false
    const base = pos.length / 3
    for (const p of ring) vertex(p.x, p.y, z, tone, 1, p.x * dir.x + p.y * dir.y, -p.x * dir.y + p.y * dir.x, pattern)
    for (const [a, b, c] of tris) {
      const ccw = (ring[b].x - ring[a].x) * (ring[c].y - ring[a].y) - (ring[b].y - ring[a].y) * (ring[c].x - ring[a].x) > 0
      if (ccw === up) idx.push(base + a, base + b, base + c); else idx.push(base + a, base + c, base + b)
    }
    return true
  }
  /** The faces round a deck, as bands from the top down. `ring` counter-clockwise. */
  const skirt = (ring: ReadonlyArray<P>, bands: ReadonlyArray<{ z0: number; z1: number; tone: readonly number[]; out: number }>): void => {
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.y - p.y)
      if (l < 0.02) continue
      const nx = (q.y - p.y) / l, ny = -(q.x - p.x) / l
      for (const b of bands) {
        const v = [
          vertex(p.x + nx * b.out, p.y + ny * b.out, b.z0, b.tone, 0.8), vertex(q.x + nx * b.out, q.y + ny * b.out, b.z0, b.tone, 0.8),
          vertex(q.x + nx * b.out, q.y + ny * b.out, b.z1, b.tone, 1), vertex(p.x + nx * b.out, p.y + ny * b.out, b.z1, b.tone, 1),
        ]
        idx.push(v[0], v[1], v[2], v[0], v[2], v[3])
      }
    }
  }

  for (const f of mapped) {
    const kind = f.style.pierKind
    if (kind === 'marina' || kind === 'yard' || kind === 'crane') continue
    const line = f.ring!.map(at.toLocal)
    const open = f.widthM !== undefined
    const areaRing = (): P[] => {
      return deckRing(open ? ribbon(line, f.widthM! / 2) : line)
    }

    if (kind === 'mole') {
      // Water by the elevation's own say is no help here: a mole is often land to the
      // coastline. Stones go wherever its slope is not on dry ground inland.
      const level = levelOf(line, at)
      const crest = (f.vertical?.eleM !== undefined && f.vertical.eleM !== null) ? f.vertical.eleM : MOLE_CREST_M
      if (open) {
        // Where the coastline goes round it the mound is the ground itself, and only
        // its flanks at the water are dressed: see rockShores.
        const wet = (x: number, y: number): boolean => at.isWater(x, y)
        const half = Math.max(4.5, f.widthM! / 2 + 2)
        for (const s of armourStones(f.id, line, half, crest, [1, -1], wet)) stones.push({ ...s, base: level })
        for (const s of armourStones(`${f.id}c`, line, 1.6, crest, [1], wet)) stones.push({ ...s, z: crest - 0.3, base: level })
      } else {
        const ring = areaRing()
        const inside = ringTester(ring as P[])
        const loop = [...ring, ring[0]]
        // Inward from the outline: up the slope to a crest with a rough top.
        const narrow = meanWidthM(ring)
        const slope = Math.min(6, Math.max(2, narrow * 0.55))
        for (const s of armourStones(f.id, loop, slope, crest, [1], (x, y) => inside(x, y) || nearWater(at, x, y, 2))) {
          // armourStones counts down from the line; from an outline it climbs.
          const t = (crest - s.z) / (crest + 1.2)
          stones.push({ ...s, z: -1.2 + (crest + 1.2) * t, base: level })
        }
        if (face(ring, level + crest - 0.55, [0.42, 0.40, 0.37], true, 0, { x: 1, y: 0 })) skirt(ring, [])
      }
      count++
      continue
    }

    if (kind === 'quay' && open) { fitQuay(line); count++; continue }

    const ring = areaRing()
    if (ring.length < 3) { dropped++; continue }
    if (kind === 'slipway') { if (slip(ring)) count++; else dropped++; continue }
    const mid = { x: (ring[0].x + ring[ring.length >> 1].x) / 2, y: (ring[0].y + ring[ring.length >> 1].y) / 2 }
    const dry = ring.filter((p) => !at.isWater(p.x, p.y) && !nearWater(at, p.x, p.y, 1.5))
    const inMarina = marinas.some((m) => m(mid.x, mid.y))
    const what = deckKind(f, open ? line : ring, inMarina, dry.length > 0)
    const level = levelOf(ring, at)
    const inland = Math.abs(level - at.waterZ(1e7, 1e7)) > 0.5 && opts.waterLevelM != null
    const ele = f.vertical?.eleM
    // A pier starts at the height of the land it leaves from, within reason.
    const landing = dry.length ? dry.map((p) => at.groundZ(p.x, p.y) - level).sort((a, b) => a - b)[dry.length >> 1] : -Infinity
    const usual = what === 'pontoon' ? PONTOON_DECK_M : inland ? JETTY_DECK_M : PIER_DECK_M
    const lie = (variate(f.id, 9) - 0.5) * 0.03
    const top = ele !== null && ele !== undefined ? groundFrameFor(opts).zAtElevationM(ele) / groundFrameFor(opts).mToN
      : level + lie + (what === 'pontoon' ? usual : Math.max(usual, Math.min(3, landing + 0.04)))
    const surface = f.style.surface ?? (what === 'pontoon' || inland ? 'wood' : 'concrete')
    const tone = DECK_TONES[surface] ?? CONCRETE
    // Boards lie across the walk: along the longest side.
    let dir = { x: 1, y: 0 }, long = 0
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.y - p.y); if (l > long) { long = l; dir = { x: (q.x - p.x) / l, y: (q.y - p.y) / l } } }
    if (!face(ring, top, tone, true, surface === 'wood' ? 2 : 1, dir)) { dropped++; continue }
    count++
    if (what === 'pontoon') {
      if (!open && (inMarina || f.style.floating)) fingers(f.id, ring, top, level)
      skirt(ring, [{ z0: top - 0.16, z1: top - 0.02, tone: RUBBER, out: 0.05 }, { z0: level - 0.3, z1: top, tone: FLOAT, out: 0 }])
    } else if (what === 'quay') {
      skirt(ring, [{ z0: level - 1, z1: top, tone: CONCRETE, out: 0 }])
      continue
    } else {
      const deep = inland || surface === 'wood' ? 0.32 : 0.6
      skirt(ring, [{ z0: top - deep, z1: top, tone: surface === 'wood' ? WOOD : CONCRETE, out: 0 }])
      face(ring, top - deep, UNDER, false, 0, dir)
      // Legs, a row under each side a step in, wherever there is water to stand in.
      const r = inland || surface === 'wood' ? 0.16 : 0.32, step = inland ? 3.5 : 6
      edges(ring, step, (x, y, nx, ny) => {
        const px = x - nx * (r + 0.25), py = y - ny * (r + 0.25)
        if (piles.length < MAX_PILES && at.isWater(px, py)) piles.push({ x: px, y: py, z: level - 1.2, sx: r, sz: top - deep - level + 1.25, tone: surface === 'wood' ? [0.24, 0.18, 0.13] : [0.36, 0.35, 0.33] })
      })
      continue
    }
    // Guide piles, on alternate sides, standing well over the deck.
    let k = 0
    edges(ring, 13, (x, y, nx, ny) => {
      if (k++ % 2 || piles.length >= MAX_PILES || !at.isWater(x + nx * 0.4, y + ny * 0.4)) return
      piles.push({ x: x + nx * 0.22, y: y + ny * 0.22, z: level - 1, sx: 0.17, sz: 3.1, tone: [0.30, 0.31, 0.32] })
    })
  }

  rockShores()

  /** Narrow arms between every second pair of berths, where there is water to lie in. */
  function fingers(id: string, ring: ReadonlyArray<P>, top: number, level: number): void {
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.y - p.y)
      if (l < 12) continue
      const ux = (q.x - p.x) / l, uy = (q.y - p.y) / l, nx = uy, ny = -ux, step = berthSpacingM(id, i), reach = step * 1.7
      for (let s = BERTH_START_M + step * 2; s < l - step; s += step * 2) {
        const x = p.x + ux * s, y = p.y + uy * s, w = 0.38
        const clear = [2, reach, reach + 5].every((d) => { const a = x + nx * d, b = y + ny * d; return at.isWater(a, b) && !decks.some((on) => on(a, b)) })
        if (!clear) continue
        const arm = [{ x: x - ux * w, y: y - uy * w }, { x: x - ux * w + nx * reach, y: y - uy * w + ny * reach }, { x: x + ux * w + nx * reach, y: y + uy * w + ny * reach }, { x: x + ux * w, y: y + uy * w }]
        if (signedArea(arm) < 0) arm.reverse()
        if (face(arm, top - 0.05, FLOAT, true, 0, { x: nx, y: ny })) skirt(arm, [{ z0: level - 0.1, z1: top - 0.05, tone: FLOAT, out: 0 }])
      }
    }
  }

  /** A slipway: from the ground it leaves down under the water, on the straight between the two. */
  function slip(ring: ReadonlyArray<P>): boolean {
    const mean = (l: ReadonlyArray<P>): P => ({ x: l.reduce((s, p) => s + p.x, 0) / l.length, y: l.reduce((s, p) => s + p.y, 0) / l.length })
    const wet = ring.filter((p) => nearWater(at, p.x, p.y, 1.5)), dry = ring.filter((p) => !nearWater(at, p.x, p.y, 1.5))
    if (!wet.length || !dry.length) return false
    const w = mean(wet), d = mean(dry), ux = w.x - d.x, uy = w.y - d.y, l2 = ux * ux + uy * uy || 1
    const from = Math.max(...dry.map((p) => at.groundZ(p.x, p.y))) + 0.06, to = at.waterZ(w.x, w.y) - 0.7, base = pos.length / 3
    if (!face(ring, 0, CONCRETE, true, 1, { x: ux / Math.sqrt(l2), y: uy / Math.sqrt(l2) })) return false
    const z = (p: P): number => from + (to - from) * Math.max(0, Math.min(1, ((p.x - d.x) * ux + (p.y - d.y) * uy) / l2))
    ring.forEach((p, i) => { pos[(base + i) * 3 + 2] = z(p) })
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length]
      const v = [vertex(p.x, p.y, z(p) - 0.8, CONCRETE, 0.7), vertex(q.x, q.y, z(q) - 0.8, CONCRETE, 0.7), vertex(q.x, q.y, z(q), CONCRETE, 0.95), vertex(p.x, p.y, z(p), CONCRETE, 0.95)]
      idx.push(v[0], v[1], v[2], v[0], v[2], v[3])
    }
    return true
  }

  /** Shores of a breakwater, a groyne or bare rock: armour from the edge of the ground down into the water. */
  function rockShores(): void {
    if (!opts.shoreLine) return
    const { edges: shore, ox, oy } = opts.shoreLine, o = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0), mToN = groundFrameFor(opts).mToN
    const dx = (ox - o.nx) / mToN, dy = (oy - o.ny) / mToN
    const moles = mapped.filter((f) => f.style.pierKind === 'mole')
    const rocks = features.filter((f) => f.kind === 'rock' && f.ring && f.ring.length >= 3).map((f) => f.ring!.map(at.toLocal))
    const near = outlineDistance([...moles.filter((f) => f.widthM === undefined).map((f) => f.ring!.map(at.toLocal)), ...rocks], 5)
    const spines = moles.filter((f) => f.widthM !== undefined).map((f) => f.ring!.map(at.toLocal))
    const bySpine = outlineDistance(spines.map((l) => [...l, ...l.slice(1, -1).reverse()]), 18)
    // A narrow finger of land out into open sea is a breakwater even where nobody tagged
    // it: an ESTIMATE. In a harbour the same shape is a quay, and on sand a spit.
    const field = waterField(), sands = features.filter((f) => f.kind === 'sand' && f.ring && f.ring.length >= 3).map((f) => ringTester(f.ring!.map(at.toLocal)))
    const tongue = (m: P, nx: number, ny: number): boolean => {
      if (!field) return false
      let over = 0
      for (let t = 6; t <= 56 && !over; t += 4) if (at.isWater(m.x - nx * t, m.y - ny * t)) over = t
      const open = (d: number): number => fetchAt(field, m.x + nx * d - dx, m.y + ny * d - dy)
      return over > 0 && Math.max(open(10), open(-over - 10)) > 0.4 && !sands.some((on) => on(m.x - nx * 3, m.y - ny * 3))
    }
    shore.forEach(({ a, b }, i) => {
      const l = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l
      const m = { x: (a.x + b.x) / 2 + dx, y: (a.y + b.y) / 2 + dy }
      if (near(m.x, m.y) === Infinity && bySpine(m.x, m.y) === Infinity && !tongue(m, nx, ny)) return
      const back = (p: P): P => ({ x: p.x + dx - nx * 1.6, y: p.y + dy - ny * 1.6 }), level = at.waterZ(m.x + nx, m.y + ny)
      const top = Math.max(0.9, Math.min(4, at.groundZ(m.x - nx * 2.5, m.y - ny * 2.5) - level + 0.5))
      for (const s of armourStones(`shore${i}`, [back(a), back(b)], 5.2, top, [1], () => true)) stones.push({ ...s, base: level })
    })
  }

  /** Points along an outline every `step` metres, with the way out. */
  function edges(ring: ReadonlyArray<P>, step: number, put: (x: number, y: number, nx: number, ny: number) => void): void {
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.y - p.y)
      if (l < 1.2) continue
      const n = Math.max(1, Math.round(l / step)), nx = (q.y - p.y) / l, ny = -(q.x - p.x) / l
      for (let s = 0; s < n; s++) { const t = (s + 0.5) / n; put(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, nx, ny) }
    }
  }

  /** What a quay is worked with, on the shore itself: found from the mapped line, which is seldom exactly on it. */
  function fitQuay(line: ReadonlyArray<P>): void {
    let next = 6, s0 = 0
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.y - a.y)
      if (l < 0.5) continue
      const ux = (b.x - a.x) / l, uy = (b.y - a.y) / l
      for (; next < s0 + l; next += 6) {
        if (fenders.length + bollards.length > MAX_FITTINGS) return
        const x = a.x + ux * (next - s0), y = a.y + uy * (next - s0)
        // Out across the line, to the first water on either side.
        let hit: { x: number; y: number; nx: number; ny: number } | null = null
        for (const k of [1, -1]) {
          const nx = -uy * k, ny = ux * k
          if (at.isWater(x - nx * 9, y - ny * 9) || !at.isWater(x + nx * 9, y + ny * 9)) continue
          let lo = -9, hi = 9
          for (let q = 0; q < 12; q++) { const m = (lo + hi) / 2; if (at.isWater(x + nx * m, y + ny * m)) hi = m; else lo = m }
          hit = { x: x + nx * lo, y: y + ny * lo, nx, ny }
        }
        if (!hit) continue
        const level = at.waterZ(hit.x + hit.nx, hit.y + hit.ny), top = at.groundZ(hit.x - hit.nx * 1.2, hit.y - hit.ny * 1.2)
        if (top - level < 0.8) continue
        const yaw = Math.atan2(hit.ny, hit.nx), n = Math.round(next / 6)
        fenders.push({ x: hit.x + hit.nx * 0.03, y: hit.y + hit.ny * 0.03, z: top, yaw, sz: Math.min(1.4, (top - level + 0.1) / 1.5) })
        if (n % 3 === 0) bollards.push({ x: hit.x - hit.nx * 0.9, y: hit.y - hit.ny * 0.9, z: top, yaw })
        if (n % 7 === 0) ladders.push({ x: hit.x + ux * 3 + hit.nx * 0.03, y: hit.y + uy * 3 + hit.ny * 0.03, z: top + 0.05, yaw })
      }
      s0 += l
    }
  }

  const group = at.group('osm-waterfront')
  const add = (o: THREE.Mesh | null): void => {
    if (!o) return
    o.renderOrder = 4
    o.userData.standsUp = true
    group.add(o)
  }
  if (idx.length) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setAttribute('aDeck', new THREE.Float32BufferAttribute(deck, 3))
    g.setIndex(idx)
    const flat = g.toNonIndexed()
    flat.computeVertexNormals()
    flat.computeBoundingSphere()
    g.dispose()
    const mesh = new THREE.Mesh(flat, deckMaterial())
    mesh.name = 'osm-piers'
    add(mesh)
  }
  const plain = (): THREE.MeshStandardMaterial => overWater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }))
  add(instanced('port-piles', pileShape(), piles, plain()))
  add(instanced('port-bollards', bollardShape(), bollards, plain()))
  add(instanced('port-fenders', fenderShape(), fenders, plain()))
  add(instanced('port-ladders', ladderShape(), ladders, plain()))
  addStones(stones, group)
  group.userData.estimated = 'freeboard, piles, fingers, armour and fittings are the usual ones, not surveyed'
  return count > 0 ? { object: group, count, dropped } : null
}

function nearWater(at: { isWater: (x: number, y: number) => boolean }, x: number, y: number, r: number): boolean {
  return at.isWater(x, y) || at.isWater(x + r, y) || at.isWater(x - r, y) || at.isWater(x, y + r) || at.isWater(x, y - r)
}

/** Three shapes of block, so no two neighbours are the same stone turned round. */
export function addStones(all: ReadonlyArray<Stone & { base: number }>, group: THREE.Group): void {
  if (all.length === 0) return
  // Over the cap the blocks are thinned evenly and grow to close the gaps.
  const keep = Math.min(1, MAX_STONES / all.length), grow = 1 / Math.sqrt(keep)
  const used = keep === 1 ? all : all.filter((_, i) => Math.floor(i * keep) !== Math.floor((i + 1) * keep))
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color()
  for (let k = 0; k < 3; k++) {
    const mine = used.filter((_, i) => i % 3 === k)
    if (!mine.length) continue
    const mesh = new THREE.InstancedMesh(armourStone(k + 1), overWater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true })), mine.length)
    mesh.name = 'port-armour'
    mine.forEach((b, i) => {
      const size = b.size * grow
      mesh.setMatrixAt(i, m.compose(v.set(b.x, b.y, b.base + b.z), q.setFromEuler(e.set(b.tilt, b.tilt * 0.6, b.turn)), s.set(size * 1.15, size, size * 0.95)))
      // Wet and weedy at the waterline.
      const wet = b.z < 0.35 ? 0.55 : b.z < 0.8 ? 0.8 : 1
      mesh.setColorAt(i, c.setRGB(0.46 * b.tone * wet, 0.44 * b.tone * wet, (0.40 - 0.02 * (1 - wet)) * b.tone * wet))
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    mesh.renderOrder = 4
    mesh.userData.standsUp = true
    group.add(mesh)
  }
}
