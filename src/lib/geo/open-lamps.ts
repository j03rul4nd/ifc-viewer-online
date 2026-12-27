// ─── open-lamps ───────────────────────────────────────────────────────────────
// The lamps of a model under the open sky: the lanterns of a bridge, the posts of
// a car park, the bollards of a garden. The light of a room (room-light) is worked
// out for what has a roof, so by night these stayed dark among the lit streets.
//
// They take the light of the map's own street lamps: the same uniform, colour and
// hour (STREET_GLOW, surface-shaders), nothing by day. A street has no known lamps
// and is lit evenly in made-up pools; here the file says where each one stands, so
// the pools are laid there, once, in one small picture seen from above that every
// material of the models reads. No light is added to the scene, and a model without
// lamps, or a map by day, is never touched.
//
// ONLY WITH THE FILE'S OWN COLOURS, as the interior light: what glows is known by
// its colour, and a model painted by class or in clay has none of its own.

import * as THREE from 'three'
import { colourKey, glowOf, lampsOf, type RoomSource } from './room-light'
import { STREET_GLOW } from './surface-shaders'

/** One place light comes from, in world metres. `floorY`: what it stands over. */
export interface OpenLamp { x: number; y: number; z: number; floorY: number; power: number }
/** A lamp as the file has it, before the model is put in its place. */
interface OwnLamp { at: THREE.Vector3; footY: number; tall: boolean; power: number }

export interface OpenLampModel { object: THREE.Object3D; source?: RoomSource }
/** Highest thing any model has over a point; null: nothing there; undefined: not measured yet. */
export type PeakAt = (x: number, z: number) => number | null | undefined

/** A piece of a long lamp, metres, and its share of a post's light: they stand close together. */
const PIECE_M = 1.5, PIECE_POWER = 0.08
/** This much of the model over a lamp is its own shade or a handrail, more is a roof. */
const COVER_M = 0.7
/** What a lamp stands over when nothing of the model is under it. */
const DROP_M = 2.5
const LAMPS_MAX = 600, SIDE_MAX = 384, CELL_MIN = 0.25

/** The lamps with nothing over them, and what is under each. Null: the models are not measured yet. */
export function underSky(own: ReadonlyArray<OwnLamp>, at: THREE.Matrix4, peakAt: PeakAt): OpenLamp[] | null {
  const out: OpenLamp[] = [], v = new THREE.Vector3()
  for (const l of own) {
    v.copy(l.at).applyMatrix4(at)
    const over = peakAt(v.x, v.z)
    if (over === undefined) return null
    if (over !== null && over > v.y + COVER_M) continue
    let floorY = -Infinity
    for (const r of [0.5, 1, 1.6]) for (let k = 0; k < 8; k++) {
      const p = peakAt(v.x + r * Math.cos((k * Math.PI) / 4), v.z + r * Math.sin((k * Math.PI) / 4))
      if (typeof p === 'number' && p < v.y - 0.3) floorY = Math.max(floorY, p)
    }
    const foot = v.y - (l.at.y - l.footY)
    // The rail beside a post is nearer than the floor under it: a post says itself where it stands.
    if (l.tall) floorY = foot
    else if (floorY < v.y - 12) floorY = v.y - DROP_M
    out.push({ x: v.x, y: v.y, z: v.z, floorY, power: l.power })
    if (out.length >= LAMPS_MAX) break
  }
  return out
}

export interface LampMap { data: Float32Array; w: number; h: number; x0: number; z0: number; cell: number; baseY: number }

/** How far a lamp reaches, metres from its foot. */
export const reachOf = (heightM: number): number => Math.min(16, 3 + 3 * heightM)

/**
 * The pools from above. Red: light on a floor, 1 under one post. Green and blue: height of
 * the lamp and of its floor over `baseY`, each times the red, so that a blend of two lamps
 * is told by a division.
 */
export function lampMap(lamps: ReadonlyArray<OpenLamp>): LampMap | null {
  if (lamps.length === 0) return null
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, baseY = Infinity
  for (const l of lamps) {
    const r = reachOf(l.y - l.floorY)
    x0 = Math.min(x0, l.x - r); x1 = Math.max(x1, l.x + r); z0 = Math.min(z0, l.z - r); z1 = Math.max(z1, l.z + r); baseY = Math.min(baseY, l.floorY)
  }
  const cell = Math.max(CELL_MIN, (x1 - x0) / SIDE_MAX, (z1 - z0) / SIDE_MAX)
  const w = Math.max(2, Math.ceil((x1 - x0) / cell)), h = Math.max(2, Math.ceil((z1 - z0) / cell)), data = new Float32Array(w * h * 4)
  for (const l of lamps) {
    const up = Math.max(0.5, l.y - l.floorY), r = reachOf(up)
    const i0 = Math.max(0, Math.floor((l.x - r - x0) / cell)), i1 = Math.min(w - 1, Math.ceil((l.x + r - x0) / cell))
    const j0 = Math.max(0, Math.floor((l.z - r - z0) / cell)), j1 = Math.min(h - 1, Math.ceil((l.z + r - z0) / cell))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d2 = ((i + 0.5) * cell + x0 - l.x) ** 2 + ((j + 0.5) * cell + z0 - l.z) ** 2, edge = 1 - d2 / (r * r)
      if (edge <= 0) continue
      const e = l.power * Math.pow((up * up) / (up * up + d2), 2.5) * Math.min(1, edge * 2), o = (j * w + i) * 4
      data[o] += e; data[o + 1] += e * (l.y - baseY); data[o + 2] += e * (l.floorY - baseY); data[o + 3] = 1
    }
  }
  return { data, w, h, x0, z0, cell, baseY }
}

type Lambert = THREE.MeshLambertMaterial
type Patch = Lambert['onBeforeCompile'] & { openLamps?: true }

const PARS = /* glsl */ `
uniform vec3 uStreetGlow;
uniform sampler2D uLampMap;
uniform vec4 uLampAt;    // corner x and z, one over its sides
uniform vec2 uLampSet;   // height the picture counts from, on
uniform float uLampGlow; // this colour is of a lamp
vec3 openLamps( vec3 albedo, vec3 world, vec3 n ) {
  vec2 at = ( world.xz - uLampAt.xy ) * uLampAt.zw;
  if ( uLampSet.y < 0.5 || uStreetGlow.r <= 0.0 || any( lessThan( at, vec2( 0.0 ) ) ) || any( greaterThan( at, vec2( 1.0 ) ) ) ) return vec3( 0.0 );
  vec4 l = texture2D( uLampMap, at );
  if ( l.r < 0.002 ) return vec3( 0.0 );
  float top = l.g / l.r + uLampSet.x, foot = l.b / l.r + uLampSet.x;
  // The floor stops it: nothing under it is lit, nor what stands higher than the lamp.
  float here = smoothstep( foot - 0.5, foot - 0.1, world.y ) * ( 1.0 - smoothstep( top + 0.3, top + 1.0, world.y ) );
  float face = n.y > 0.0 ? 0.45 + 0.55 * n.y : 0.45 * ( 1.0 + n.y );
  vec3 lit = ( 0.03 + albedo ) * l.r / ( 1.0 + 0.4 * l.r ) * face * 18.0;
  return uStreetGlow * here * ( lit + albedo * uLampGlow * 40.0 );
}`

/** Nothing the shader could not have: a lamp map of one dark pixel. */
const darkMap = (): THREE.DataTexture => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t }

export interface OpenLamps {
  /** Every few frames, as the interior light. `glow` 0 by day, 1 by night. */
  sweep(models: ReadonlyArray<OpenLampModel>, glow: number, peakAt: PeakAt, measured: unknown): void
  /** How many are lit, for tests and pictures. */
  count(): number
  clear(): void
  dispose(): void
}

export function createOpenLamps(): OpenLamps {
  const own = new WeakMap<object, { lamps: OwnLamp[]; glow: Map<string, number> } | null>()
  const u = { uLampMap: { value: darkMap() as THREE.Texture }, uLampAt: { value: new THREE.Vector4(0, 0, 0, 0) }, uLampSet: { value: new THREE.Vector2(0, 0) } }
  const glows = new Map<string, { value: number }>()
  let made: unknown[] = [], lit = 0, gone = false

  async function read(source: RoomSource): Promise<{ lamps: OwnLamp[]; glow: Map<string, number> }> {
    const ids = await lampsOf(source), lamps: OwnLamp[] = [], none = { lamps, glow: new Map<string, number>() }
    if (ids.length === 0) return none
    const v = new THREE.Vector3(), size = new THREE.Vector3()
    // Item by item: a lantern comes in several parts, post and glass, and is one lamp.
    for (let from = 0; from < Math.min(ids.length, LAMPS_MAX); from += 100) for (const parts of await source.getItemsGeometry(ids.slice(from, Math.min(from + 100, LAMPS_MAX)))) {
      if (gone) return none
      const box = new THREE.Box3()
      let first: ArrayLike<number> | null = null, m0: THREE.Matrix4 | null = null
      for (const part of parts ?? []) {
        const p = part?.positions
        if (!p || p.length < 9) continue
        const m = part.transform ?? new THREE.Matrix4()
        first ??= p; m0 ??= m
        for (let i = 0; i < p.length; i += 3) box.expandByPoint(v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(m))
      }
      if (box.isEmpty()) continue
      box.getSize(size)
      const c = box.getCenter(new THREE.Vector3()), tall = size.y > 1, along = Math.hypot(size.x, size.z)
      if (tall || along < PIECE_M * 1.4 || !first || !m0) { lamps.push({ at: c.setY(tall ? box.max.y - Math.min(0.3, size.y * 0.1) : c.y), footY: box.min.y, tall, power: 1 }); continue }
      // Long: from its two farthest ends, whichever way it lies.
      const pts: THREE.Vector3[] = [], q: ArrayLike<number> = first
      for (let i = 0; i < q.length; i += 3) pts.push(new THREE.Vector3(q[i], q[i + 1], q[i + 2]).applyMatrix4(m0))
      const far = (from: THREE.Vector3): THREE.Vector3 => pts.reduce((a, b) => (b.distanceToSquared(from) > a.distanceToSquared(from) ? b : a), pts[0])
      const a = far(c), b = far(a), n = Math.max(1, Math.round(a.distanceTo(b) / PIECE_M))
      for (let i = 0; i < n; i++) { const at = a.clone().lerp(b, (i + 0.5) / n); lamps.push({ at, footY: at.y, tall: false, power: PIECE_POWER }) }
    }
    return { lamps, glow: await glowOf([{ source, at: new THREE.Matrix4() }], [new Set(ids)]) }
  }

  const lay = (all: ReadonlyArray<OpenLamp>): void => {
    const m = lampMap(all)
    u.uLampMap.value.dispose()
    lit = all.length
    if (!m) { u.uLampMap.value = darkMap(); u.uLampSet.value.set(0, 0); return }
    const half = new Uint16Array(m.data.length)
    for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(m.data[i])
    const t = new THREE.DataTexture(half, m.w, m.h, THREE.RGBAFormat, THREE.HalfFloatType)
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true
    u.uLampMap.value = t
    u.uLampAt.value.set(m.x0, m.z0, 1 / (m.w * m.cell), 1 / (m.h * m.cell))
    u.uLampSet.value.set(m.baseY, 1)
  }

  function patch(m: Lambert): void {
    const before = m.onBeforeCompile as Patch
    if (before.openLamps) return
    const key = m.customProgramCacheKey, k = colourKey(m.color), glow = glows.get(k) ?? { value: 0 }
    glows.set(k, glow)
    const mine: Patch = (shader, renderer) => {
      before.call(m, shader, renderer)
      if (shader.uniforms.uLampMap) return
      Object.assign(shader.uniforms, u, { uLampGlow: glow, uStreetGlow: STREET_GLOW })
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${PARS}`)
        .replace('#include <opaque_fragment>', `outgoingLight += openLamps( diffuseColor.rgb, cameraPosition + inverseTransformDirection( -vViewPosition, viewMatrix ) * length( vViewPosition ), inverseTransformDirection( normal, viewMatrix ) );
#include <opaque_fragment>`)
    }
    // Over the light of a room it still says whose that is (interior-light).
    Object.assign(mine, before, { openLamps: true })
    m.onBeforeCompile = mine
    m.customProgramCacheKey = () => `${key.call(m)}|open-lamps`
    m.needsUpdate = true
  }

  return {
    sweep(models, glow, peakAt, measured) {
      // By day the lamps are not even read.
      if (glow <= 0) return
      let waiting = false
      for (const { source } of models) if (source && !own.has(source)) {
        own.set(source, null); waiting = true
        void read(source).catch(() => ({ lamps: [], glow: new Map<string, number>() })).then((r) => { own.set(source, r) })
      } else if (source && own.get(source) === null) waiting = true
      if (waiting) return
      const having = models.filter((m) => m.source && own.get(m.source)!.lamps.length > 0)
      const now = [measured, ...having.flatMap((m) => { m.object.updateMatrixWorld(true); return [m.source, ...m.object.matrixWorld.elements.map((e) => Math.round(e * 100))] })]
      if (now.length !== made.length || now.some((v, i) => v !== made[i])) {
        const all: OpenLamp[] = []
        for (const m of having) {
          const l = underSky(own.get(m.source!)!.lamps, m.object.matrixWorld, peakAt)
          if (!l) return
          all.push(...l)
        }
        made = now
        lay(all)
        for (const g of glows.values()) g.value = 0
        if (all.length) for (const m of having) for (const [k, g] of own.get(m.source!)!.glow) if (g > 0.99) { const had = glows.get(k); if (had) had.value = 1; else glows.set(k, { value: 1 }) }
      }
      if (lit === 0) return
      for (const { object } of models) object.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
        for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) if ((m as Lambert).isMeshLambertMaterial) patch(m as Lambert)
      })
    },
    count: () => lit,
    clear() { if (made.length) { made = []; lay([]) } },
    dispose() { gone = true; u.uLampMap.value.dispose() },
  }
}
