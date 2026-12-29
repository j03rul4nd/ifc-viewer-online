// ─── room-light ───────────────────────────────────────────────────────────────
// From a model with lamps to a light volume for its materials: reads the lamps
// (IfcLightFixture) and what stands in their way, hands them to a worker once,
// and keeps the answer in two small 3D textures. Loaded only when a scene shows
// a model under the ground in its own colours.

import * as THREE from 'three'
import type { FragmentsGeometrySource } from './footprint/scene-adapter'
import type { RoomLightInput } from './room-light-bake'
import { BORE_GLSL, BORE_PAD_M, boreLight } from './bore-light'
import type { RoomLightReply } from '../../workers/room-light.worker'

/** What stops light. Railings, signs and glass lifts do not. */
const BLOCKS = /^IFC(WALL|WALLSTANDARDCASE|SLAB|ROOF|COLUMN|BEAM|STAIRFLIGHT|COVERING|PLATE|DOOR|VEHICLE|FURNITURE|ELECTRICAPPLIANCE)$/i
/** What lets light through and keeps the open air out. */
const SHELL = /^IFC(WINDOW|CURTAINWALL|DOOR)$/i
/** What is a floor whichever way its faces are cut up by colour. */
const FLOORS = /^IFC(SLAB|ROOF)$/i
const LAMPS = /^IFCLIGHTFIXTURE$/i
/** What is lit from inside, and how strongly it glows beside a lamp. */
const GLOWS: Array<[RegExp, number]> = [[LAMPS, 1], [/^IFCAUDIOVISUALAPPLIANCE$/i, 0.95], [/^IFCSIGN$/i, 0.5], [/^IFCELECTRICAPPLIANCE$/i, 0.6]]
const CELLS_MAX = 2_600_000, CELLS_SMALL = 700_000

export interface RoomVolume {
  a: THREE.Data3DTexture
  b: THREE.Data3DTexture
  /** World → grid, 0 to 1 inside. */
  toGrid: THREE.Matrix4
  /** Where the model stood when it was worked out: it takes its light along. */
  madeAt: THREE.Matrix4
  cells: THREE.Vector3
  cellM: number
  /** Light of an ordinary floor in the volume's own measure. */
  floor: number
  /** How strongly each colour of the file glows, by `r,g,b` in 0..255: colours only lit things use. */
  glow: Map<string, number>
  lamps: number
  ms: number
  /** A long bore: `a` is the table of its rows of lamps (bore-light), and these are its ends, where the model stood. */
  ends?: [THREE.Vector3, THREE.Vector3]
  dispose(): void
}

interface Definition { definition: { color: THREE.Color }; localIds: number[] }
export type RoomSource = FragmentsGeometrySource & { getItemsMaterialDefinition?(ids: number[]): Promise<Definition[]>; getItemsData?(ids: number[], config?: unknown): Promise<unknown[]> }

export const colourKey = (c: { r: number; g: number; b: number }): string => [c.r, c.g, c.b].map((v) => Math.round(v * 255)).join(',')

async function eachPart(model: RoomSource, ids: number[], use: (p: ArrayLike<number>, ix: ArrayLike<number> | undefined, m: THREE.Matrix4) => void, stop: () => boolean): Promise<void> {
  for (let i = 0; i < ids.length; i += 120) {
    if (stop()) return
    for (const parts of await model.getItemsGeometry(ids.slice(i, i + 120))) for (const p of parts ?? []) if (p?.positions && p.positions.length >= 9) use(p.positions, p.indices, p.transform ?? new THREE.Matrix4())
  }
}

/** One file or several that share a place: the lamps of one light the walls of another. */
export interface RoomPart { source: RoomSource; at: THREE.Matrix4 }

/** IFC2x3 has no class for a lamp: there it is a terminal, or a proxy, and only its name says so. */
const LAMP_LIKE = /^IFC(FLOWTERMINAL|BUILDINGELEMENTPROXY)$/i
const LAMP_NAME = /(^|[^a-z])(lamps?|lumin|light(ing)? ?fixture|tunnel ?lights?|downlight|leucht|lampada|lámpara|lampara|llumin|llum|fluoresc|armatur|projector|proyector|apparecchi[oa] illum)/i
export async function lampsOf(source: RoomSource): Promise<number[]> {
  const all = Object.entries(await source.getItemsOfCategories([/.*/])), of = (re: RegExp): number[] => all.filter(([c]) => re.test(c)).flatMap(([, x]) => x)
  const said = of(LAMPS), like = said.length ? [] : of(LAMP_LIKE)
  if (like.length === 0 || !source.getItemsData) return said
  const names = (await source.getItemsData(like, { attributesDefault: false, attributes: ['Name', 'ObjectType'] }).catch(() => [])) as Array<Record<string, { value?: unknown } | undefined>>
  return like.filter((_, i) => LAMP_NAME.test(`${String(names[i]?.Name?.value ?? '')} ${String(names[i]?.ObjectType?.value ?? '')}`))
}

/** Colours only lit things wear. `lamps`: what is a lamp by its name. */
export async function glowOf(parts: ReadonlyArray<RoomPart>, lamps?: ReadonlySet<number>[]): Promise<Map<string, number>> {
  const glow = new Map<string, number>(), dull = new Set<string>()
  for (const [i, { source }] of parts.entries()) if (source.getItemsMaterialDefinition) for (const [c, ids] of Object.entries(await source.getItemsOfCategories([/.*/])).flatMap(([c, ids]): Array<[string, number[]]> => {
    const named = LAMP_LIKE.test(c) ? lamps?.[i] : undefined
    return named?.size ? [['IFCLIGHTFIXTURE', ids.filter((q) => named.has(q))], [c, ids.filter((q) => !named.has(q))]] : [[c, ids]]
  })) {
    if (ids.length === 0) continue
    const g = GLOWS.find(([re]) => re.test(c))?.[1]
    for (const d of await source.getItemsMaterialDefinition(ids).catch(() => [] as Definition[])) {
      const k = colourKey(d.definition.color)
      if (g === undefined) dull.add(k); else glow.set(k, Math.max(glow.get(k) ?? 0, g))
    }
  }
  // A lamp's own bright colour stays lit wherever else it is used.
  for (const k of dull) if ((glow.get(k) ?? 0) < 1 || Math.max(...k.split(',').map(Number)) < 200) glow.delete(k)
  return glow
}

/** The light of a long bore, read from the lamps of all its files. Null: not a bore, or no lamps. */
export async function makeBoreVolume(parts: ReadonlyArray<RoomPart>, stop: () => boolean): Promise<RoomVolume | null> {
  const t0 = performance.now(), lamps: Array<{ x: number; y: number; z: number; long: number }> = [], world = new THREE.Matrix4(), v = new THREE.Vector3(), box = new THREE.Box3(), size = new THREE.Vector3()
  const named: Set<number>[] = []
  for (const { source, at } of parts) {
    const ids = await lampsOf(source)
    named.push(new Set(ids))
    // A lamp comes in several parts, a colour each: they are one lamp.
    const seen = new Set<string>()
    await eachPart(source, ids, (p, _ix, m) => {
      world.multiplyMatrices(at, m); box.makeEmpty()
      for (let i = 0; i < p.length; i += 3) box.expandByPoint(v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(world))
      box.getSize(size); box.getCenter(v)
      const k = `${Math.round(v.x * 2)}/${Math.round(v.z * 2)}`
      if (seen.has(k)) return
      seen.add(k); lamps.push({ x: v.x, y: box.min.y, z: v.z, long: Math.hypot(size.x, size.z) })
    }, stop)
    if (stop()) return null
  }
  const made = boreLight(lamps)
  if (!made) return null
  const glow = await glowOf(parts, named)
  if (stop()) return null
  const half = new Uint16Array(made.line.length)
  for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(made.line[i])
  const a = new THREE.Data3DTexture(half, made.n, 1, 1)
  a.format = THREE.RGBAFormat; a.type = THREE.HalfFloatType; a.minFilter = a.magFilter = THREE.LinearFilter; a.needsUpdate = true
  const turn = new THREE.Matrix4().set(made.cos, 0, made.sin, 0, 0, 1, 0, 0, -made.sin, 0, made.cos, 0, 0, 0, 0, 1)
  const toGrid = new THREE.Matrix4().makeScale(1 / made.size[0], 1 / made.size[1], 1 / made.size[2]).multiply(new THREE.Matrix4().makeTranslation(-made.min[0], -made.min[1], -made.min[2])).multiply(turn)
  const end = (i: number): THREE.Vector3 => v.clone().set(made.min[0] + (i / (made.n - 1)) * made.size[0], made.min[1] + made.line[i * 4 + 1], made.min[2] + made.line[i * 4]).applyMatrix4(turn.clone().invert())
  return {
    a, b: a, toGrid, madeAt: parts[0].at.clone(), cells: new THREE.Vector3(...made.size), cellM: BORE_PAD_M, floor: 1, glow, lamps: lamps.length, ends: [end(0), end(made.n - 1)],
    ms: performance.now() - t0, dispose() { a.dispose() },
  }
}

export async function makeRoomVolume(model: RoomSource, matrixWorld: THREE.Matrix4, small: boolean, stop: () => boolean, house = false): Promise<RoomVolume | null> {
  const t0 = performance.now(), byClass = await model.getItemsOfCategories([/.*/])
  const lampIds = Object.entries(byClass).filter(([c]) => LAMPS.test(c)).flatMap(([, v]) => v)
  if (lampIds.length === 0) return null
  // Which way the building lies: the grid goes along with its lamps, or every wall would be a stair of cells.
  const turn = new THREE.Matrix4(), v = new THREE.Vector3(), world = new THREE.Matrix4(), votes = new Map<number, number>()
  const lampBoxes: THREE.Box3[] = [], raw: Array<{ p: ArrayLike<number>; m: THREE.Matrix4 }> = []
  await eachPart(model, lampIds, (p, _ix, m) => {
    world.multiplyMatrices(matrixWorld, m)
    const e = world.elements, yaw = Math.atan2(-e[2], e[0]), q = Math.PI / 2, a = Math.round((((yaw % q) + q) % q) * 200) / 200
    votes.set(a, (votes.get(a) ?? 0) + 1); raw.push({ p, m: world.clone() })
  }, stop)
  const yaw = [...votes].sort((p, q) => q[1] - p[1])[0]?.[0] ?? 0
  turn.makeRotationY(-yaw)
  const lamps: number[] = [], room = new THREE.Box3(), long = new THREE.Vector3()
  // One fixture can come in several parts: the tray, the cover. The lowest box of a place is the lamp.
  for (const { p, m } of raw) { const b = new THREE.Box3(); m.premultiply(turn); for (let i = 0; i < p.length; i += 3) b.expandByPoint(v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(m)); lampBoxes.push(b); room.union(b) }
  const taken = new Set<string>()
  let points = 0
  for (const b of lampBoxes) {
    b.getSize(long)
    const n = Math.max(1, Math.round(Math.max(long.x, long.z) / 1.5)), key = `${Math.round(b.min.x)}/${Math.round(b.min.y)}/${Math.round(b.min.z)}/${n}`
    if (taken.has(key)) continue
    taken.add(key)
    const along = long.x >= long.z
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; lamps.push(along ? b.min.x + long.x * k : (b.min.x + b.max.x) / 2, b.min.y - 0.02, along ? (b.min.z + b.max.z) / 2 : b.min.z + long.z * k, Math.max(0.35, Math.min(1, Math.max(long.x, long.z) / n / 1.3))) }
    points += n
    const fine = Math.ceil(Math.max(long.x, long.z) / 0.3)
    for (let i = 0; i < fine; i++) { const k = (i + 0.5) / fine; lamps.push(along ? b.min.x + long.x * k : (b.min.x + b.max.x) / 2, b.min.y - 0.02, along ? (b.min.z + b.max.z) / 2 : b.min.z + long.z * k, -1) }
  }
  room.min.x -= 5; room.min.z -= 5; room.max.x += 5; room.max.z += 5; room.min.y -= house ? 3.6 : 6; room.max.y += house ? 3.6 : 1.2 // the head of a stair and of a lift stands over the last lamp
  const size = room.getSize(new THREE.Vector3())
  const cellM = Math.max(0.36, Math.cbrt((size.x * size.y * size.z) / (small ? CELLS_SMALL : CELLS_MAX)))
  const cells: [number, number, number] = [Math.ceil(size.x / cellM), Math.ceil(size.y / cellM), Math.ceil(size.z / cellM)]

  const tri: number[] = [], shell: number[] = []
  const pt = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const gather = async (which: RegExp, tri: number[], flat = false): Promise<void> => eachPart(model, Object.entries(byClass).filter(([c]) => which.test(c)).flatMap(([, x]) => x), (p, ix, m) => {
    world.multiplyMatrices(matrixWorld, m).premultiply(turn)
    // What lies flat on a slab, tiles and paving, stops nothing the slab does not.
    let lo = Infinity, hi = -Infinity
    for (let i = 0; i < p.length; i += 3) { const y = v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(world).y; if (y < lo) lo = y; if (y > hi) hi = y }
    if (hi - lo < 0.03 !== flat) return
    const n = ix?.length ? ix.length : p.length / 3
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) { const j = (ix?.length ? ix[i + k] : i + k) * 3; pt[k].set(p[j], p[j + 1], p[j + 2]).applyMatrix4(world) }
      // Fine parts smaller than a cell cast no shadow a cell could show.
      if (pt[0].distanceToSquared(pt[1]) + pt[1].distanceToSquared(pt[2]) < 0.02) continue
      for (const q of pt) tri.push(q.x, q.y, q.z)
    }
  }, stop)
  await gather(BLOCKS, tri)
  // A door shuts as a wall does, and says besides where the open air ends.
  if (house) await gather(SHELL, shell)
  // A slab with one colour above and another below comes as faces that lie flat: without them the storeys are one shaft.
  if (house) await gather(FLOORS, tri, true)
  if (stop()) return null

  const glow = await glowOf([{ source: model, at: matrixWorld }])

  const input: RoomLightInput = { ...(house ? { shell: Float32Array.from(shell) } : {}), solids: Float32Array.from(tri), lamps: Float32Array.from(lamps), min: [room.min.x, room.min.y, room.min.z], cells, cellM }
  const reply = await new Promise<RoomLightReply | null>((done) => {
    const w = new Worker(new URL('../../workers/room-light.worker.ts', import.meta.url), { type: 'module' })
    const end = (r: RoomLightReply | null): void => { w.terminate(); done(r) }
    w.onmessage = (e: MessageEvent<RoomLightReply>) => end(e.data)
    w.onerror = () => end(null)
    w.postMessage(input, [input.solids.buffer, input.lamps.buffer])
  })
  if (!reply || stop()) return null
  const texture = (data: Uint8Array): THREE.Data3DTexture => {
    const t = new THREE.Data3DTexture(data, ...cells)
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter
    t.unpackAlignment = 1; t.needsUpdate = true
    return t
  }
  const a = texture(reply.a), b = texture(reply.b)
  const toGrid = new THREE.Matrix4().makeScale(1 / (cells[0] * cellM), 1 / (cells[1] * cellM), 1 / (cells[2] * cellM))
    .multiply(new THREE.Matrix4().makeTranslation(-room.min.x, -room.min.y, -room.min.z)).multiply(turn)
  return {
    a, b, toGrid, madeAt: matrixWorld.clone(), cells: new THREE.Vector3(...cells), cellM, floor: reply.floor, glow, lamps: points,
    ms: performance.now() - t0, dispose() { a.dispose(); b.dispose() },
  }
}

// ── In the shader ─────────────────────────────────────────────────────────────

export const ROOM_PARS = /* glsl */`
precision highp sampler3D;
uniform sampler3D uRoomA;
uniform sampler3D uRoomB;
uniform mat4 uRoomGrid;
uniform vec4 uRoomCells;   // cells, metres of one
uniform vec4 uRoomTint;    // colour of the light, how much
uniform vec4 uRoomSet;     // light of a floor, height of the street, on, night
uniform float uRoomGlow;
uniform float uRoomHouse;  // 1: a house over the ground, its cells say how far indoors they lie; -1: the ground over it is cut open; 2 and -2: the same of a bore (bore-light)
vec3 roomFace( vec3 at, vec3 n ) {
  vec4 a = texture( uRoomA, at ), b = texture( uRoomB, at );
  vec3 pos = vec3( a.r, a.b, b.r ), neg = vec3( a.g, a.a, b.g );
  vec3 e = mix( neg, pos, step( 0.0, n ) );
  return e * e;
}
// An eye gets used to the dark: dim halls keep their shapes.
float roomEye( float e ) { return pow( max( e, 0.0 ), 0.5 ); }
${BORE_GLSL}
vec3 roomLit( vec3 albedo, inout float alpha, vec3 world, vec3 n, vec3 eye, vec3 was ) {
  if ( abs( uRoomHouse ) > 1.5 ) return boreLit( albedo, alpha, world, n, eye, was, uRoomHouse < 0.0 );
  vec3 at = ( uRoomGrid * vec4( world, 1.0 ) ).xyz;
  vec3 edge = min( at, 1.0 - at ) * uRoomCells.xyz;
  float inside = clamp( min( edge.x, min( edge.y, edge.z ) ) * 0.5, 0.0, 1.0 ) * smoothstep( 0.4, 2.2, uRoomSet.y - world.y );
  if ( inside <= 0.0 ) return was;
  vec3 g = normalize( mat3( uRoomGrid ) * n * uRoomCells.xyz ), cell = 1.0 / uRoomCells.xyz;
  bool house = uRoomHouse > 0.5;
  // A cell and a half off the face: past the wall it belongs to, in the air it looks into.
  // Towards a wide mouth or a window the day takes over; by night there is none, and the lamps reach out as far as they shine.
  float open = 0.0;
  if ( house ) { float deep = texture( uRoomB, at + g * cell * 1.5 ).b; open = inside * ( 1.0 - deep ) * uRoomSet.w; inside *= deep; if ( inside + open <= 0.004 ) return was; }
  // On a curved or a slanted wall the next cell may be the wall's own: then the one after it.
  float free = smoothstep( 0.15, 0.75, texture( uRoomB, at + g * cell * 0.9 ).a );
  float light = dot( mix( roomFace( at + g * cell * 2.0, g ), roomFace( at + g * cell * 0.9, g ), free ), g * g ) / uRoomSet.x;
  // A corner is where the open cells run out.
  float near = texture( uRoomB, at + g * cell * 1.6 ).a, wide = texture( uRoomB, at + g * cell * 3.0 ).a;
  light *= mix( 0.45, 1.0, near ) * mix( 0.78, 1.0, wide );
  light = roomEye( light );
  // With the hill cut away the back of a lining stands in the day: what no lamp reaches keeps the light of the scene.
  if ( uRoomHouse < -0.5 && uRoomGlow <= 0.0 ) { inside *= smoothstep( 0.04, 0.2, light ); if ( inside <= 0.0 ) return was; }
  light = light * 1.45 / ( 1.0 + 0.45 * light );
  vec3 lamp = uRoomTint.rgb * uRoomTint.a * uRoomSet.z;
  // Close to a lamp the light lies thick: a small halo on what holds it.
  float halo = house ? 0.0 : texture( uRoomB, at ).b;
  vec3 lit = albedo * ( lamp * ( light * 0.74 + halo * 0.9 ) + ( house ? 0.26 * ( 1.0 - uRoomSet.w ) + 0.02 : 0.015 ) );
  bool pane = alpha < 0.95;
  if ( pane ) lit *= 0.35;
  // Polished stone and glass: what glows over them comes back, soft and only at a flat angle.
  if ( ! house && ( g.y > 0.9 || pane ) && uRoomGlow < 0.01 ) {
    vec3 look = normalize( world - eye );
    if ( dot( look, n ) > 0.0 ) n = -n;
    vec3 back = reflect( look, n );
    float f = 0.05 + 0.55 * pow( 1.0 - max( dot( -look, n ), 0.0 ), 3.5 );
    vec3 way = mat3( uRoomGrid ) * back;
    float got = 0.0, wall = 0.0, left = 1.0, t = uRoomCells.w * 1.2;
    vec3 d = -normalize( way * uRoomCells.xyz ), from = at + g * cell * 1.5;
    // What the ray meets is mixed in softly: a cell is a blurred thing, not an edge.
    for ( int i = 0; i < 20; i ++ ) {
      vec3 q = from + way * t;
      if ( any( lessThan( q, vec3( 0.0 ) ) ) || any( greaterThan( q, vec3( 1.0 ) ) ) ) break;
      vec4 b = texture( uRoomB, q );
      got = max( got, left * b.b * ( 1.0 - float( i ) / 26.0 ) );
      float hit = smoothstep( 0.1, 0.9, 1.0 - b.a );
      if ( hit > 0.0 ) { wall += left * hit * roomEye( dot( roomFace( q + d * cell * 0.8, d ), d * d ) / uRoomSet.x ); left *= 1.0 - hit; }
      if ( left < 0.05 ) break;
      t *= 1.18;
    }
    lit += lamp * f * ( got * 1.3 + 0.32 * wall + 0.05 * light ) * ( pane ? 1.6 : 1.0 );
    if ( pane ) alpha = clamp( alpha + f * 0.5, 0.0, 1.0 );
  }
  if ( uRoomGlow > 0.0 ) lit = mix( lit, albedo * mix( vec3( 1.0 ), uRoomTint.rgb, 0.6 ) * ( 0.2 + ( uRoomGlow > 0.99 ? 3.2 : 0.75 ) * min( uRoomTint.a, 1.25 ) * uRoomSet.z ), uRoomGlow );
  return mix( was, lit, inside ) + lit * open;
}`

/** 2700 K to 6500 K as a colour about as bright as white. */
export function lampTint(kelvin: number, out = new THREE.Color()): THREE.Color {
  const k = Math.max(2500, Math.min(7000, kelvin)), t = (k - 4600) / 2100
  return t < 0 ? out.setRGB(1 - 0.10 * t, 1 + 0.10 * t, 1 + 0.52 * t) : out.setRGB(1 - 0.17 * t, 1 - 0.02 * t, 1 + 0.17 * t)
}
