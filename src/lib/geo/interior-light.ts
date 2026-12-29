// ─── interior light ───────────────────────────────────────────────────────────
// A station under the street is lit by its own lamps, whatever the hour. The map's
// lights are the sky's: by night a model that lies below the ground was black
// inside a city full of lit windows, and by day flat.
//
// ONLY WHERE THE FILE'S OWN COLOURS ARE ASKED FOR (`?finish=file`, or `finish` in
// a scene): it changes how a model looks, and nobody else's model is touched.
//
// No lamp is added: a light more in the scene recompiles every shader of the
// city. A model with lamps of its own (IfcLightFixture) gets the light they give,
// worked out once in a worker (room-light); until that is ready, and for a model
// without lamps, the materials give back a share of their colour as under an
// even ceiling: floors most, walls less, ceilings least.

import * as THREE from 'three'
import { colourKey, lampTint, ROOM_PARS, type RoomSource, type RoomVolume } from './room-light'
import type { InteriorSetting } from '../scene-doc/scene-interior'
import { DEFAULT_INTERIOR } from '../scene-doc/scene-interior'

/** Share of its own colour a floor under the ground gives back by full night, and by day. */
export const INTERIOR_NIGHT = 0.62
export const INTERIOR_DAY = 0.3
/** Less than this under the street is a basement or a stair, not a place with its own light. */
const DEEP_M = 6

export interface InteriorModel { object: THREE.Object3D; box: THREE.Box3; /** Where its lamps are read from. */ source?: RoomSource; /** Files that stand in one bore say the same here: the lamps of one light the others. */ bore?: string }
type Lambert = THREE.MeshLambertMaterial
interface Uniforms { uRoomHouse: { value: number }; uInterior: { value: number }; uRoomA: { value: THREE.Texture | null }; uRoomB: { value: THREE.Texture | null }; uRoomGrid: { value: THREE.Matrix4 }; uRoomCells: { value: THREE.Vector4 }; uRoomTint: { value: THREE.Vector4 }; uRoomSet: { value: THREE.Vector4 } }
type Lit = Lambert['onBeforeCompile'] & { interior?: Uniforms; /** The lamps of the open air lie under it (open-lamps). */ openLamps?: true }

export function isInterior(box: THREE.Box3, groundAt: (x: number, z: number) => number | null): boolean {
  const g = groundAt((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2)
  if (g === null || !Number.isFinite(g)) return false
  return g - box.min.y >= DEEP_M && (g - box.min.y) / Math.max(box.max.y - box.min.y, 1e-3) >= 0.6
}

/** Tall enough for a stair in it: a house, whose stairs and corridors its lamps light. A shed or a garden is lit by the day. */
const HOUSE_M = 6
export function houseOf(models: ReadonlyArray<InteriorModel>, groundAt: (x: number, z: number) => number | null): InteriorModel | null {
  let best: InteriorModel | null = null, most = 0
  for (const m of models) {
    if (!m.source || isInterior(m.box, groundAt)) continue
    const g = groundAt((m.box.min.x + m.box.max.x) / 2, (m.box.min.z + m.box.max.z) / 2), up = g === null ? 0 : m.box.max.y - g
    if (up >= HOUSE_M && up > most) { best = m; most = up }
  }
  return best
}

const materialsOf = (root: THREE.Object3D, use: (m: Lambert) => void): void => root.traverse((o) => {
  const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
  for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) if ((m as Lambert).isMeshLambertMaterial) use(m as Lambert)
})

/** Adds the light to a material, over whatever patch it carries (the section fill has its own). With a room, its lamps light it. */
function light(m: Lambert, u: Uniforms, glow: { value: number } | null): void {
  const before = m.onBeforeCompile as Lit & { room?: { value: number } | null; under?: Lit; keyUnder?: () => string }
  if (before.interior && (glow === null || before.room)) return
  // Lamps came after the even light: that one goes, what it lay over stays.
  const base = before.interior ? before.under! : before, key = before.interior ? before.keyUnder! : m.customProgramCacheKey
  const patch: typeof before = (shader, renderer) => {
    base.call(m, shader, renderer)
    if (shader.uniforms.uInterior) return
    Object.assign(shader.uniforms, u)
    if (glow) shader.uniforms.uRoomGlow = glow
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uInterior;${glow ? ROOM_PARS : ''}`)
    shader.fragmentShader = glow
      ? shader.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight = roomLit( diffuseColor.rgb, diffuseColor.a, cameraPosition + inverseTransformDirection( -vViewPosition, viewMatrix ) * length( vViewPosition ), inverseTransformDirection( normal, viewMatrix ), cameraPosition, outgoingLight );
#include <opaque_fragment>`)
      : shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 roomN = inverseTransformDirection( normal, viewMatrix );
  totalEmissiveRadiance += diffuseColor.rgb * uInterior * ( 0.68 + 0.1 * abs( roomN.x ) + ( roomN.y > 0.0 ? 0.32 : 0.28 ) * roomN.y );`)
  }
  if ((base as Lit).openLamps) (patch as Lit).openLamps = true
  patch.interior = u; patch.room = glow; patch.under = base; patch.keyUnder = key
  m.onBeforeCompile = patch
  m.customProgramCacheKey = () => `${key.call(m)}|interior${glow ? '-room' : ''}`
  m.needsUpdate = true
}

/** The first answer that is one. */
async function firstOf<T, R>(list: ReadonlyArray<T>, ask: (t: T) => Promise<R | null>): Promise<R | null> {
  for (const t of list) { const r = await ask(t); if (r) return r }
  return null
}

export interface InteriorLight {
  /** Called every few frames: model tiles bring materials of their own as they stream in. `glow` 0 by day, 1 by night. */
  /** `open`: the ground over the models is cut away, and the sky sees their outside. */
  sweep(models: ReadonlyArray<InteriorModel>, groundAt: (x: number, z: number) => number | null, glow: number, open?: boolean): void
  /** What the visitor chose: on, how much, how warm. */
  set(s: InteriorSetting): void
  /** Is there a place with lamps on screen? Then its control is worth showing. */
  onLamps(cb: ((lamps: number) => void) | null): void
  /** The light worked out for the models on screen, for tests and pictures. */
  rooms(): ReadonlyArray<{ lamps: number; ms: number; cells: number }>
  clear(): void
  dispose(): void
}

export function createInteriorLight(small = false): InteriorLight {
  const even = { value: 0 }
  let setting: InteriorSetting = DEFAULT_INTERIOR, told: ((n: number) => void) | null = null, said = -1, gone = false, night = 0
  interface Room { u: Uniforms; volume: RoomVolume | null; glows: Map<string, { value: number }>; at: THREE.Matrix4; /** Of which files, and how they stand to each other. */ of: string }
  /** By the model, or by the bore its files share. */
  const rooms = new Map<unknown, Room>()
  const uniforms = (): Uniforms => ({
    uRoomHouse: { value: 0 }, uInterior: even, uRoomA: { value: null }, uRoomB: { value: null }, uRoomGrid: { value: new THREE.Matrix4() }, uRoomCells: { value: new THREE.Vector4(1, 1, 1, 1) },
    uRoomTint: { value: new THREE.Vector4(1, 1, 1, 1) }, uRoomSet: { value: new THREE.Vector4(1, 0, 1, 0) },
  })
  const bare = uniforms(), tint = new THREE.Color(), back = new THREE.Matrix4(), end = new THREE.Vector3()
  const say = (n: number): void => { if (n !== said) { said = n; told?.(n) } }
  /** Nothing of the room left on its materials. */
  const out = (r: Room): void => { r.u.uRoomHouse.value = 0; r.u.uRoomSet.value.y = -1e6 }
  const drop = (o: unknown): void => { rooms.get(o)?.volume?.dispose(); rooms.delete(o) }

  const relative = new THREE.Matrix4()
  const signature = (ms: ReadonlyArray<InteriorModel>): string => ms.map((m) => `${m.object.uuid}:${relative.copy(ms[0].object.matrixWorld).invert().multiply(m.object.matrixWorld).elements.map((e) => Math.round(e * 100)).join()}`).join('|')
  const start = (ms: ReadonlyArray<InteriorModel>, house = false): Room => {
    const m = ms[0], key = m.bore ?? m.object, had = rooms.get(key)
    // A file came or went: the materials keep the uniforms they were given, and what those say is worked out again.
    const r: Room = { u: had?.u ?? uniforms(), volume: had?.volume ?? null, glows: had?.glows ?? new Map(), at: m.object.matrixWorld.clone(), of: signature(ms) }
    rooms.set(key, r)
    const stop = (): boolean => gone || rooms.get(key) !== r
    const parts = ms.filter((q) => q.source).map((q) => ({ source: q.source!, at: q.object.matrixWorld.clone() }))
    void import('./room-light').then(async (k) => (m.bore ? await k.makeBoreVolume(parts, stop) : null) ?? (stop() ? null : await firstOf(parts, (p) => k.makeRoomVolume(p.source, p.at, small, stop, house)))).then((v) => {
      if (stop()) { v?.dispose(); return }
      r.volume?.dispose(); r.volume = null
      for (const [c, g] of r.glows) g.value = v?.glow.get(c) ?? 0
      if (!v) out(r)
      else { r.volume = v; r.u.uRoomA.value = v.a; r.u.uRoomB.value = v.b; r.u.uRoomCells.value.set(v.cells.x, v.cells.y, v.cells.z, v.cellM) }
    }).catch((e) => { if (import.meta.env?.DEV) console.error('room light', e) /* the even light stays */ })
    return r
  }

  const openEnd = (v: RoomVolume, at: THREE.Vector3, m: InteriorModel, groundAt: (x: number, z: number) => number | null): boolean => {
    at.applyMatrix4(back.copy(v.madeAt).invert()).applyMatrix4(m.object.matrixWorld)
    const g = groundAt(at.x, at.z)
    return g === null || g - at.y < 5
  }
  const place = (r: Room, v: RoomVolume, m: InteriorModel, street: number): void => {
    lampTint(setting.kelvin, tint)
    r.u.uRoomTint.value.set(tint.r, tint.g, tint.b, setting.level)
    r.u.uRoomSet.value.set(v.floor, street, setting.on ? 1 : 0.05, night)
    r.u.uRoomGrid.value.copy(v.toGrid).multiply(v.madeAt).multiply(back.copy(m.object.matrixWorld).invert())
  }
  /** Its volume says itself what is indoors, so the materials it shares with the garden beside it change nothing there. */
  const lightHouse = (m: InteriorModel): void => {
    const r = rooms.get(m.object) ?? start([m], true), v = r.volume
    if (!v) return
    place(r, v, m, setting.on ? 1e6 : -1e6)
    r.u.uRoomHouse.value = 1
    materialsOf(m.object, (x) => {
      const k = colourKey(x.color), had = r.glows.get(k) ?? { value: v.glow.get(k) ?? 0 }
      r.glows.set(k, had)
      light(x, r.u, had)
    })
  }

  return {
    sweep(models, groundAt, glow, open = false) {
      night = glow
      even.value = (INTERIOR_DAY + (INTERIOR_NIGHT - INTERIOR_DAY) * night) * (setting.on ? setting.level : 0.12)
      // The files of one bore are one place: lit together, judged together.
      const units: InteriorModel[][] = []
      for (const m of models) { const u = m.bore === undefined ? undefined : units.find((q) => q[0].bore === m.bore); if (u) u.push(m); else units.push([m]) }
      const key = (u: ReadonlyArray<InteriorModel>): unknown => u[0].bore ?? u[0].object
      const deepUnits = units.filter((u) => isInterior(u.length === 1 ? u[0].box : u.reduce((b, m) => b.union(m.box), new THREE.Box3()), groundAt)), deep = deepUnits.flat()
      for (const o of [...rooms.keys()]) if (!units.some((u) => key(u) === o)) drop(o)
      // One house, the tallest: its volume is as large as a station's. A phone goes without.
      const house = small ? null : houseOf(models.filter((m) => m.bore === undefined), groundAt)
      if (deep.length === 0) { say(0); if (house) lightHouse(house); return }
      // Models share materials of one colour: what stands on the street keeps its own. Lamps
      // light a place and not a colour, so with them it may be shared.
      const above = new Set<THREE.Material>()
      for (const m of models) if (!deep.includes(m)) materialsOf(m.object, (x) => above.add(x))
      let lamps = 0
      for (const u of deepUnits) {
        const m = u[0], had = rooms.get(key(u)), r = u.some((q) => q.source) ? (had && (m.bore === undefined || had.of === signature(u)) ? had : start(u)) : null, v = r?.volume ?? null
        if (r && v) {
          lamps += v.lamps
          r.u.uRoomHouse.value = (open ? -1 : 1) * (v.ends ? 2 : open ? 1 : 0)
          place(r, v, m, v.ends ? (openEnd(v, end.copy(v.ends[0]), m, groundAt) ? 1 : 0) + (openEnd(v, end.copy(v.ends[1]), m, groundAt) ? 2 : 0)
            : groundAt((m.box.min.x + m.box.max.x) / 2, (m.box.min.z + m.box.max.z) / 2) ?? 0)
        }
        for (const q of u) materialsOf(q.object, (x) => {
          if (!r || !v) { if (!above.has(x)) light(x, bare, null); return }
          const k = colourKey(x.color), had = r.glows.get(k) ?? { value: v.glow.get(k) ?? 0 }
          r.glows.set(k, had)
          light(x, r.u, had)
        })
      }
      say(lamps)
      if (house) lightHouse(house)
    },
    set(s) { setting = s },
    onLamps(cb) { told = cb; if (cb && said >= 0) cb(said) },
    rooms: () => [...rooms.values()].flatMap((r) => (r.volume ? [{ lamps: r.volume.lamps, ms: Math.round(r.volume.ms), cells: r.volume.cells.x * r.volume.cells.y * r.volume.cells.z }] : [])),
    // The patch stays, at nothing: another one may lie over it by now.
    clear() { even.value = 0; for (const r of rooms.values()) out(r); say(0) },
    dispose() { gone = true; for (const o of [...rooms.keys()]) drop(o) },
  }
}
