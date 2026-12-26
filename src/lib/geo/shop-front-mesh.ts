// ─── shop-front-mesh ──────────────────────────────────────────────────────────
// The fronts of the mapped shops, in the holes building-mesh cut for them: a stall
// riser, panes in their frame, a door that stands back from the street with its
// own cheeks and threshold, the board over it, an awning or a shutter.
//
// Which wall and which trade are the map's (shop-fronts). The fitting out is an
// ESTIMATE from the shop's id, and the board over it says nothing: a name or a
// mark would be somebody's.
//
// Behind the glass a patch follows the view ray into a room (`ROOM_GLSL`): floor,
// ceiling with its lights, side walls, a back wall, and between them two rows of
// what that trade puts in the way: tables, rails of clothes, shelves, a desk.
//
// Two draw calls, however many shops.

import * as THREE from 'three'
import type { OsmFeature } from './osm-features'
import { createBarrierMaterial, localFrame, type StreetFurnitureOptions } from './street-furniture'
import { geometryOf, Solids, solidsGeometry, type RGB } from './street-solids'
import { TRADES, type ShopTrade } from './shop-fronts'
import { hashId } from './feature-variation'
import { runSliced, type SliceOptions } from './render-scheduler'
import { runToEnd, type Steps } from './steps'
import type { WallOpening } from './wall-openings'

export interface ShopFrontLayer { object: THREE.Group; fronts: number; triangles: number }
export type ShopFrontOptions = StreetFurnitureOptions & { opened?: ReadonlyMap<string, WallOpening> | null }

const FRAMES: ReadonlyArray<RGB> = [[0.045, 0.05, 0.055], [0.33, 0.335, 0.34], [0.11, 0.062, 0.035], [0.05, 0.085, 0.066], [0.42, 0.40, 0.36], [0.17, 0.035, 0.03]]
/** Cloth and boards: worn colours, none of them somebody's. */
const TONES: Record<ShopTrade, ReadonlyArray<RGB>> = {
  table: [[0.22, 0.045, 0.036], [0.05, 0.10, 0.07], [0.34, 0.30, 0.22], [0.06, 0.06, 0.065]],
  fresh: [[0.06, 0.14, 0.07], [0.40, 0.24, 0.07], [0.42, 0.38, 0.30], [0.26, 0.06, 0.04]],
  wear: [[0.07, 0.07, 0.075], [0.40, 0.38, 0.35], [0.12, 0.09, 0.12], [0.30, 0.24, 0.19]],
  care: [[0.08, 0.17, 0.17], [0.42, 0.43, 0.42], [0.20, 0.13, 0.18], [0.06, 0.15, 0.09]],
  desk: [[0.05, 0.08, 0.16], [0.34, 0.35, 0.36], [0.17, 0.055, 0.045], [0.09, 0.12, 0.13]],
  goods: [[0.30, 0.22, 0.08], [0.07, 0.10, 0.15], [0.36, 0.33, 0.28], [0.13, 0.15, 0.10]],
}
const STEEL: RGB = [0.30, 0.31, 0.32], SLAT: RGB = [0.35, 0.36, 0.365], TILE: RGB = [0.27, 0.262, 0.245], DARK: RGB = [0.035, 0.036, 0.04]
const CREAM: RGB = [0.50, 0.47, 0.41], CROSS: RGB = [0.05, 0.95, 0.28], LIT: RGB = [1.25, 1.12, 0.88]
const FRUIT: ReadonlyArray<RGB> = [[0.55, 0.20, 0.03], [0.42, 0.04, 0.03], [0.17, 0.30, 0.05], [0.55, 0.42, 0.06]]

export function buildShopFronts(features: ReadonlyArray<OsmFeature>, opts: ShopFrontOptions): ShopFrontLayer | null {
  return runToEnd(shopFrontSteps(features, opts))
}

/** `buildShopFronts` a slice at a time; `undefined` means cancelled. */
export function buildShopFrontsSliced(features: ReadonlyArray<OsmFeature>, opts: ShopFrontOptions, slice: SliceOptions = {}): Promise<ShopFrontLayer | null | undefined> {
  return runSliced(shopFrontSteps(features, opts), slice)
}

type Patches = Record<'pos' | 'nor' | 'hole' | 'dim' | 'axis', number[]>

function* shopFrontSteps(features: ReadonlyArray<OsmFeature>, opts: ShopFrontOptions): Steps<ShopFrontLayer | null> {
  if (!opts.opened?.size) return null
  const L = localFrame(opts), solids = new Solids(), glass: Patches = { pos: [], nor: [], hole: [], dim: [], axis: [] }
  let fronts = 0
  for (const f of features) {
    const s = f.style.shopFront, cut = s && opts.opened.get(f.id)
    // No hole, no front: the wall there is another builder's, with fronts of its own.
    if (!s || !cut || L.excluded(cut.at)) continue
    if (fronts++ % 30 === 0) yield
    front(solids, glass, cut, s.trade, s.shut === true, hashId(f.id), (p) => L.groundM(p))
  }
  if (!fronts) return null
  const group = L.group('osm-shop-fronts')
  group.userData.approximate = true
  group.userData.confidence = 'estimated'
  const body = new THREE.Mesh(solidsGeometry(solids), createBarrierMaterial())
  body.name = 'osm-shop-front-solid'
  group.add(body)
  if (glass.pos.length) {
    const panes = new THREE.Mesh(geometryOf({ position: [glass.pos, 3], normal: [glass.nor, 3], aHole: [glass.hole, 3], aDim: [glass.dim, 4], aAxis: [glass.axis, 2] }), createShopRoomMaterial())
    panes.name = 'osm-shop-front-glass'
    panes.renderOrder = 5.2
    panes.userData.noShadow = true
    group.add(panes)
  }
  return { object: group, fronts, triangles: (solids.pos.length + glass.pos.length) / 9 }
}

function front(out: Solids, glass: Patches, o: WallOpening, trade: ShopTrade, shut: boolean, h: number, ground: (p: { x: number; y: number }) => number): void {
  const w = o.halfM, z = o.z0, H = o.z1 - o.z0, n = o.n, u = { x: -n.y, y: n.x }
  const low = Math.min(...[-w, w].map((k) => ground({ x: o.at.x + n.x * 0.5 + u.x * k, y: o.at.y + n.y * 0.5 + u.y * k }))) - 0.1
  const frame = FRAMES[h % FRAMES.length], tones = TONES[trade], tone = tones[(h >>> 4) % tones.length]
  out.at(o.at.x, o.at.y, Math.atan2(n.y, n.x))
  /** A pane `back` metres behind the wall, over y0..y1 and v0..v1, onto the one room of the shop. */
  const pane = (y0: number, y1: number, v0: number, v1: number, back: number): void => {
    for (const [y, v] of [[y0, v0], [y1, v0], [y1, v1], [y0, v0], [y1, v1], [y0, v1]]) {
      glass.pos.push(o.at.x - n.x * back + u.x * y, o.at.y - n.y * back + u.y * y, z + v)
      glass.nor.push(n.x, n.y, 0)
      glass.hole.push(back - 0.1, y, v)
      glass.dim.push(w * 2, H, TRADES.indexOf(trade), (h % 251) / 251)
      glass.axis.push(-n.x, -n.y)
    }
  }
  // The reveal: the thickness of the wall round it all.
  const cheek = (y: number, a: number, b: number, v0: number, v1: number, c: RGB): void => out.box(Math.min(a, b), y - 0.012, z + v0, Math.max(a, b), y + 0.012, z + v1, c)
  const shell = mix(tone, CREAM, 0.72)
  out.quad([-0.2, -w, z + H], [0, -w, z + H], [0, w, z + H], [-0.2, w, z + H], scale(shell, 0.45))
  for (const k of [-1, 1]) cheek(k * w, -0.2, 0, 0, H, scale(shell, 0.62))
  out.box(-0.2, -w, low, 0.03, w, z + 0.02, TILE)

  // ── The board over it: a box with a frame, lit from under its hood ──────────
  const top = Math.min((o.floorM ?? o.z1 + 0.6) - z - 0.12, H + 0.82), b0 = H + 0.06
  if (top - b0 > 0.25) {
    out.box(0, -w - 0.1, z + b0, 0.09, w + 0.1, z + top, frame)
    out.box(0.09, -w + 0.0, z + b0 + 0.06, 0.105, w, z + top - 0.06, tone)
    out.box(0, -w - 0.14, z + top, 0.17, w + 0.14, z + top + 0.05, frame)
    // Where the name would be, only a plain bar of its own light.
    if ((h >>> 9) % 3) out.box(0.105, -w * 0.5, z + (b0 + top) / 2 - 0.035, 0.125, w * 0.5, z + (b0 + top) / 2 + 0.035, scale(LIT, 0.55))
  }
  // Pilasters, a hand proud of the wall, down to the pavement.
  for (const k of [-1, 1]) {
    const y0 = k > 0 ? w : -w - 0.14
    out.box(0, y0, low, 0.06, y0 + 0.14, z + b0, frame)
    out.box(0, y0 - 0.02, low, 0.085, y0 + 0.16, z + 0.32, scale(frame, 0.8))
  }

  if (shut) { slats(out, -0.12, w, z, z + H); return }

  // ── The door, back from the street, and the window beside it ────────────────
  const wide = 2 * w, both = wide > 3.6 && (h >>> 6) % 3 === 0, doorW = Math.min(1.05, wide * 0.4), back = 0.72, head = Math.min(2.3, H - 0.2)
  const side = (h >>> 7) % 2 ? 1 : -1
  const d0 = both ? -doorW / 2 : side > 0 ? w - doorW - 0.02 : -w + 0.02, d1 = d0 + doorW
  const bay = (y0: number, y1: number): void => {
    if (y1 - y0 < 0.35) return
    const foot = trade === 'wear' || trade === 'desk' ? 0.16 : 0.46
    out.box(-0.16, y0, z, -0.02, y1, z + foot, mix(tone, frame, 0.5))
    out.box(-0.19, y0, z + foot, 0.02, y1, z + foot + 0.045, scale(frame, 1.15))
    pane(y0, y1, foot + 0.04, H, 0.1)
    // Posts, the transom at the height of the door, the head.
    const parts = Math.max(1, Math.round((y1 - y0) / 1.35))
    for (let i = 0; i <= parts; i++) { const y = y0 + ((y1 - y0) * i) / parts, t = i % parts ? 0.022 : 0.034; out.box(-0.13, y - t, z + foot, -0.05, y + t, z + H, frame) }
    out.box(-0.13, y0, z + head - 0.03, -0.05, y1, z + head + 0.03, frame)
    out.box(-0.13, y0, z + H - 0.07, -0.05, y1, z + H, frame)
  }
  bay(-w, d0); bay(d1, w)
  // Inside the recess: floor, soffit and the two cheeks; the one beside a window is glass too.
  out.quad([-back, d0, z + 0.022], [-0.02, d0, z + 0.022], [-0.02, d1, z + 0.022], [-back, d1, z + 0.022], scale(TILE, 0.7))
  out.quad([-0.1, d0, z + head + 0.04], [-back, d0, z + head + 0.04], [-back, d1, z + head + 0.04], [-0.1, d1, z + head + 0.04], scale(CREAM, 0.5))
  out.box(-back * 0.6 - 0.07, (d0 + d1) / 2 - 0.07, z + head + 0.02, -back * 0.6 + 0.07, (d0 + d1) / 2 + 0.07, z + head + 0.04, LIT)
  pane(d0, d1, head + 0.04, H, 0.1)
  out.box(-0.13, d0, z + head, -0.05, d1, z + head + 0.06, frame)
  for (const y of [d0, d1]) {
    cheek(y, -back, -0.1, 0, 0.34, mix(tone, frame, 0.5))
    cheek(y, -back, -0.1, 0.34, head + 0.03, Math.abs(y) > w - 0.1 ? scale(shell, 0.4) : [0.085, 0.10, 0.108])
    out.box(-back - 0.03, y - 0.03, z, -back + 0.03, y + 0.03, z + head + 0.04, frame)
  }
  pane(d0 + 0.03, d1 - 0.03, 0.02, head, back)
  // The leaf: rails, stiles and a long pull.
  for (const y of [d0 + 0.07, d1 - 0.07]) out.box(-back, y - 0.04, z + 0.03, -back + 0.045, y + 0.04, z + head - 0.02, frame)
  for (const [a, b] of [[0.03, 0.27], [head - 0.13, head - 0.02]]) out.box(-back, d0 + 0.07, z + a, -back + 0.045, d1 - 0.07, z + b, frame)
  const pull = side > 0 ? d0 + 0.17 : d1 - 0.17
  out.box(-back + 0.08, pull - 0.014, z + 0.85, -back + 0.105, pull + 0.014, z + 1.45, STEEL)
  for (const v of [0.9, 1.4]) out.box(-back + 0.04, pull - 0.01, z + v - 0.012, -back + 0.1, pull + 0.01, z + v + 0.012, STEEL)

  // ── Out over the pavement ───────────────────────────────────────────────────
  const cloth = trade === 'fresh' || trade === 'table' ? (h >>> 11) % 4 < 3 : trade === 'goods' && (h >>> 11) % 4 === 0
  if (cloth && H > 2.45) awning(out, w, z + H + 0.02, (h >>> 13) % 2 ? tone : mix(tone, CREAM, 0.25), (h >>> 14) % 2 === 1)
  else if ((h >>> 15) % 3 === 0 && top - b0 > 0.4) {
    // A small sign square to the wall, on its bracket, blank.
    const y = side * (w - 0.05), c = z + b0 + 0.02
    out.box(0.09, y - 0.012, c + 0.5, 0.74, y + 0.012, c + 0.53, STEEL)
    out.box(0.2, y - 0.045, c - 0.06, 0.72, y + 0.045, c + 0.46, frame)
    for (const k of [-1, 1]) out.box(0.23, y + k * 0.05 - 0.004, c - 0.03, 0.69, y + k * 0.05 + 0.004, c + 0.43, tone)
  }
  // The green cross every chemist has.
  if (trade === 'care' && (h >>> 17) % 2) {
    const y = -side * (w - 0.1), c = z + H + 0.42
    for (const [a, b] of [[0.3, 0.1], [0.1, 0.3]]) out.box(0.5 - a, y - 0.05, c - b, 0.5 + a, y + 0.05, c + b, CROSS)
    out.box(0.0, y - 0.02, c - 0.02, 0.22, y + 0.02, c + 0.02, STEEL)
  }
  if (trade === 'fresh') crates(out, d0, d1, w, z, h)
  else if (trade === 'table' && (h >>> 19) % 2) {
    // The board with the menu, folded open by the door.
    const y = (d0 + d1) / 2 - side * 1.0, x = 0.72
    for (const k of [-1, 1]) out.quad([x + k * 0.22, y - 0.28, z], [x + k * 0.22, y + 0.28, z], [x + k * 0.02, y + 0.26, z + 0.95], [x + k * 0.02, y - 0.26, z + 0.95], DARK)
    out.box(x - 0.03, y - 0.29, z + 0.93, x + 0.03, y + 0.29, z + 0.97, [0.16, 0.09, 0.05])
  }
}

/** Cloth let down over the front on two arms, with its valance. */
function awning(out: Solids, w: number, z: number, tone: RGB, striped: boolean): void {
  const reach = 1.15, drop = 0.52, n = striped ? Math.max(4, Math.round((2 * w) / 0.3)) : 2
  for (let i = 0; i < n; i++) {
    const a = -w + (2 * w * i) / n, b = -w + (2 * w * (i + 1)) / n, c = striped && i % 2 ? CREAM : tone
    out.quad([0.05, a, z], [reach, a, z - drop], [reach, b, z - drop], [0.05, b, z], c)
    // The valance hangs in scallops.
    const m = (a + b) / 2, e = z - drop
    out.quad([reach, a, e - 0.14], [reach, m, e - 0.2], [reach, m, e], [reach, a, e], scale(c, 0.9))
    out.quad([reach, m, e - 0.2], [reach, b, e - 0.14], [reach, b, e], [reach, m, e], scale(c, 0.9))
  }
  out.box(0.05, -w, z - 0.04, 0.17, w, z + 0.07, STEEL)
  out.box(reach - 0.03, -w, z - drop - 0.03, reach + 0.01, w, z - drop + 0.015, STEEL)
  for (const y of [-w + 0.12, w - 0.12]) out.quad([0.08, y - 0.015, z - 0.62], [reach, y - 0.015, z - drop - 0.03], [reach, y + 0.015, z - drop], [0.08, y + 0.015, z - 0.59], STEEL)
}

/** A shutter let down: slats with their joint, the box it rolls into, the bar at its foot. */
function slats(out: Solids, x: number, w: number, z0: number, z1: number): void {
  const n = Math.max(6, Math.round((z1 - z0) / 0.16)), h = (z1 - z0 - 0.08) / n
  out.box(x - 0.03, -w, z0, x - 0.01, w, z1, DARK)
  for (let i = 0; i < n; i++) out.box(x - 0.01, -w + 0.05, z0 + 0.08 + i * h, x + 0.018, w - 0.05, z0 + 0.08 + (i + 0.86) * h, i % 5 === 2 ? scale(SLAT, 0.94) : SLAT)
  out.box(x - 0.02, -w + 0.05, z0, x + 0.04, w - 0.05, z0 + 0.08, STEEL)
  for (const k of [-1, 1]) out.box(x - 0.03, k > 0 ? w - 0.06 : -w, z0, x + 0.05, k > 0 ? w : -w + 0.06, z1, STEEL)
}

/** What a greengrocer puts out: two steps of crates before the window. */
function crates(out: Solids, d0: number, d1: number, w: number, z: number, h: number): void {
  const [a, b] = d0 + w > w - d1 ? [-w + 0.1, d0 - 0.1] : [d1 + 0.1, w - 0.1], n = Math.floor((b - a) / 0.56)
  if (n < 1 || (h >>> 21) % 3 === 0) return
  const step = (b - a) / n
  for (const [x, v] of [[0.1, 0.46], [0.46, 0.26]]) for (let i = 0; i < n; i++) {
    const y0 = a + i * step + 0.02, y1 = a + (i + 1) * step - 0.02
    out.box(x, y0, z, x + 0.34, y1, z + v, [0.21, 0.14, 0.075])
    out.quad([x + 0.03, y0 + 0.03, z + v + 0.03], [x + 0.31, y0 + 0.03, z + v + 0.01], [x + 0.31, y1 - 0.03, z + v + 0.01], [x + 0.03, y1 - 0.03, z + v + 0.03], FRUIT[(h + i * 3 + (x > 0.3 ? 1 : 0)) % FRUIT.length])
  }
}

const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const scale = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k]

const ROOM_GLSL = `
varying vec3 vHole;
varying vec3 vRay;
varying vec4 vDim;
float shopHash( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yzx + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float shopIn( float v, float a, float b, float px ) { return smoothstep( a - px, a + px, v ) * smoothstep( b + px, b - px, v ); }
// What stands in the way at one depth: its colour, and in alpha how much of the view it takes.
vec4 shopRow( vec2 q, float row, float trade, float seed, float px ) {
  float v = q.y;
  if ( trade < 0.5 ) {
    // Tables with their cloth or bare, a chair either side.
    float c = ( fract( q.x / 1.7 + seed + row * 0.37 ) - 0.5 ) * 1.7, k = shopHash( vec3( floor( q.x / 1.7 + seed + row * 0.37 ), row, seed * 91.0 ) );
    float t = shopIn( v, 0.70, 0.75, px ) * shopIn( c, -0.38, 0.38, px ) + shopIn( v, 0.0, 0.7, px ) * shopIn( c, -0.03, 0.03, px );
    float seat = ( shopIn( v, 0.42, 0.47, px ) + shopIn( v, 0.47, 0.86, px ) * step( 0.0, abs( abs( c ) - 0.74 ) ) * shopIn( abs( c ), 0.70, 0.75, px ) ) * shopIn( abs( c ), 0.42, 0.76, px ) + shopIn( v, 0.0, 0.42, px ) * shopIn( abs( c ), 0.71, 0.75, px );
    float glassy = shopIn( v, 0.75, 0.93, px ) * shopIn( abs( c - 0.12 ), 0.0, 0.03, px );
    return vec4( mix( mix( vec3( 0.30, 0.19, 0.11 ), vec3( 0.52, 0.50, 0.46 ), step( 0.6, k ) ), vec3( 0.10, 0.075, 0.055 ), clamp( seat, 0.0, 1.0 ) ), clamp( t + seat + glassy * 0.4, 0.0, 1.0 ) );
  }
  if ( trade > 1.5 && trade < 2.5 ) {
    // Clothes on a rail: each its own width and length.
    float g = q.x / 0.085, k = shopHash( vec3( floor( g ), row, floor( seed * 97.0 ) ) ), part = step( 0.28, shopHash( vec3( floor( q.x / 1.5 + row ), row, 3.0 ) ) );
    float hang = shopIn( v, 0.62 + 0.38 * k, 1.42, px ) * part;
    float rail = shopIn( v, 1.45, 1.48, px ) * part;
    vec3 dye = k < 0.3 ? vec3( 0.05, 0.055, 0.07 ) : k < 0.5 ? vec3( 0.45, 0.42, 0.37 ) : k < 0.68 ? vec3( 0.12, 0.17, 0.27 ) : k < 0.84 ? vec3( 0.32, 0.10, 0.08 ) : vec3( 0.22, 0.24, 0.17 );
    dye *= 0.7 + 0.3 * smoothstep( 0.0, 0.5, fract( g ) );
    return vec4( mix( dye, vec3( 0.35 ), rail ), max( hang, rail ) );
  }
  if ( trade > 3.5 && trade < 4.5 ) {
    // A desk with its screen and somebody's chair behind.
    float c = ( fract( q.x / 2.3 + seed + row * 0.5 ) - 0.5 ) * 2.3;
    float t = shopIn( v, 0.0, 0.76, px ) * shopIn( c, -0.72, 0.72, px ), s = shopIn( v, 0.84, 1.17, px ) * shopIn( c, -0.18, 0.36, px ), seat = shopIn( v, 0.76, 1.12, px ) * shopIn( c, -0.62, -0.26, px );
    return vec4( t > 0.5 ? vec3( 0.40, 0.33, 0.25 ) * ( v > 0.72 ? 1.3 : 0.75 ) : s > 0.5 ? vec3( 0.03 ) : vec3( 0.09, 0.10, 0.12 ), max( max( t, s ), seat ) );
  }
  // Shelves and counters: rows of goods between boards, with gangways through them.
  float top = trade < 1.5 ? 1.15 : trade < 3.5 ? 1.35 : 1.5;
  float aisle = step( 0.26, fract( q.x / 2.1 + seed + row * 0.45 ) );
  float shelf = 0.36, on = fract( v / shelf ), k = shopHash( vec3( floor( q.x / 0.13 ), floor( v / shelf ) + row * 9.0, floor( seed * 83.0 ) ) );
  float body = shopIn( v, 0.0, top, px ) * aisle, thing = step( on, 0.35 + 0.5 * k ) * step( 0.09, on );
  vec3 dye = trade < 1.5 ? mix( vec3( 0.42, 0.24, 0.07 ), mix( vec3( 0.18, 0.28, 0.07 ), vec3( 0.40, 0.08, 0.05 ), step( 0.66, k ) ), step( 0.33, k ) )
    : trade < 3.5 ? mix( vec3( 0.52, 0.52, 0.50 ), vec3( 0.24, 0.40, 0.42 ), step( 0.6, k ) ) : mix( vec3( 0.14, 0.20, 0.30 ), mix( vec3( 0.40, 0.30, 0.16 ), vec3( 0.32, 0.09, 0.07 ), step( 0.7, k ) ), step( 0.4, k ) );
  float fine = smoothstep( 0.10, 0.03, px );
  vec3 c = mix( mix( vec3( 0.20, 0.17, 0.13 ), dye * 0.8, 0.55 ), on < 0.09 ? vec3( 0.36, 0.33, 0.28 ) : mix( vec3( 0.07 ), dye * ( 0.7 + 0.5 * k ), thing ), fine );
  return vec4( c, body );
}
vec3 shopRoom( vec3 p, vec3 ray, out vec3 glow ) {
  float hw = vDim.x * 0.5, H = vDim.y, trade = vDim.z, seed = vDim.w, dist = length( ray ), px = dist * 0.0009;
  vec3 d = ray / max( dist, 1e-4 );
  d.x = max( d.x, 1e-3 );
  const float DEEP = 5.4;
  float wide = hw + 0.35 + 1.6 * fract( seed * 7.0 );
  float t = ( DEEP - p.x ) / d.x, part = 0.0;
  float q = d.z < -1e-4 ? -p.z / d.z : 1e6; if ( q < t ) { t = q; part = 1.0; }
  q = d.z > 1e-4 ? ( H + 0.12 - p.z ) / d.z : 1e6; if ( q < t ) { t = q; part = 2.0; }
  q = abs( d.y ) > 1e-4 ? ( sign( d.y ) * wide - p.y ) / d.y : 1e6; if ( q < t ) { t = q; part = 3.0; }
  vec3 h = p + d * t;
  vec3 paint = mix( vec3( 0.50, 0.47, 0.41 ), mix( vec3( 0.40, 0.44, 0.45 ), vec3( 0.46, 0.37, 0.29 ), step( 0.6, fract( seed * 13.0 ) ) ), step( 0.4, fract( seed * 5.0 ) ) );
  vec3 tone = paint; float lamp = 0.0;
  float fine = smoothstep( 0.09, 0.02, px );
  if ( part == 1.0 ) {
    vec2 g = abs( fract( h.xy / 0.6 ) - 0.5 );
    vec3 wood = vec3( 0.27, 0.18, 0.11 ) * ( 0.85 + 0.3 * shopHash( vec3( floor( h.y / 0.14 ), floor( h.x / 1.3 + floor( h.y / 0.14 ) * 0.37 ), 2.0 ) ) );
    tone = trade < 0.5 || ( trade > 1.5 && trade < 2.5 ) ? wood : vec3( 0.36, 0.355, 0.34 ) * ( 1.0 - 0.22 * fine * step( 0.485, max( g.x, g.y ) ) );
  } else if ( part == 2.0 ) {
    tone = vec3( 0.55, 0.55, 0.53 );
    vec2 g = vec2( abs( fract( h.x / 1.5 + 0.1 ) - 0.5 ) * 1.5, abs( fract( h.y / 1.6 + 0.5 ) - 0.5 ) * 1.6 );
    lamp = trade < 0.5 || ( trade > 1.5 && trade < 2.5 ) ? smoothstep( 0.10 + px, 0.10 - px, length( g ) ) : smoothstep( 0.07 + px, 0.07 - px, g.x ) * smoothstep( 0.55 + px, 0.55 - px, g.y );
  } else {
    // The walls have shelves too, or a dado; the back one a door to the store.
    float along = part == 0.0 ? h.y : h.x;
    if ( trade > 0.5 && trade < 1.5 || trade > 2.5 && trade < 3.5 || trade > 4.5 ) { vec4 s = shopRow( vec2( along + 0.37, h.z * 0.62 ), 5.0 + part, trade, 0.13 + seed * 0.1, px ); tone = mix( paint, s.rgb, s.a * step( h.z, 2.15 ) ); }
    else tone = mix( paint, paint * 0.45, step( h.z, 0.95 ) * step( trade, 0.5 ) );
    if ( part == 0.0 ) tone = mix( tone, vec3( 0.10, 0.085, 0.07 ), shopIn( h.y - wide * 0.45, -0.42, 0.42, px ) * step( h.z, 2.05 ) );
  }
  float at = h.x;
  // Two rows between the glass and the back, the near one over the far one.
  for ( int i = 0; i < 2; i ++ ) {
    float x = i == 0 ? 3.7 : 1.35 + 0.3 * fract( seed * 3.0 );
    float s = ( x - p.x ) / d.x;
    if ( s < 0.0 || s > t ) continue;
    vec3 r = p + d * s;
    if ( abs( r.y ) > wide ) continue;
    vec4 c = shopRow( r.yz, float( i ), trade, seed, max( px, 0.002 ) );
    tone = mix( tone, c.rgb, c.a ); lamp *= 1.0 - c.a; at = mix( at, x, c.a );
  }
  float day = exp( -at / 2.1 );
  // Warm over tables and clothes, white over a counter.
  vec3 warm = trade < 0.5 ? vec3( 1.0, 0.80, 0.56 ) : trade > 1.5 && trade < 2.5 ? vec3( 1.0, 0.90, 0.76 ) : vec3( 0.95, 0.98, 1.0 );
  float corner = part == 3.0 || part == 0.0 ? 0.72 + 0.28 * smoothstep( 0.0, 0.5, H - h.z ) : 1.0;
  glow = tone * warm * ( 0.30 + 0.10 * sin( at * 2.0 ) ) * corner + warm * lamp * 1.9;
  return tone * day * 0.42;
}
`

export function createShopRoomMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0 })
  m.name = 'osm-shop-room'
  m.customProgramCacheKey = () => 'osm-shop-room'
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aHole;
attribute vec4 aDim;
attribute vec2 aAxis;
varying vec3 vHole;
varying vec3 vRay;
varying vec4 vDim;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  vHole = aHole; vDim = aDim;
  // Through view space, so the large offsets of a map never enter it.
  mat3 toView = mat3( modelViewMatrix );
  vec3 ax = toView * vec3( aAxis, 0.0 );
  vec3 ay = toView * vec3( aAxis.y, -aAxis.x, 0.0 );
  vec3 az = toView * vec3( 0.0, 0.0, 1.0 );
  vec3 eye = isPerspectiveMatrix( projectionMatrix ) ? mvPosition.xyz : vec3( 0.0, 0.0, -30.0 );
  vRay = vec3( dot( eye, ax ) / dot( ax, ax ), dot( eye, ay ) / dot( ay, ay ), dot( eye, az ) / dot( az, az ) );
}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${ROOM_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 shopGlow;
diffuseColor.rgb = shopRoom( vHole, vRay, shopGlow );
// The street in the glass: more of it the flatter one looks.
{
  vec3 rayN = normalize( vRay );
  float graze = pow( 1.0 - clamp( rayN.x, 0.0, 1.0 ), 4.0 );
  float sky = smoothstep( -0.15, 0.35, rayN.z );
  diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.13, 0.13, 0.13 ), vec3( 0.34, 0.40, 0.46 ), sky ), 0.10 + 0.55 * graze );
  shopGlow *= 1.0 - 0.10 - 0.55 * graze;
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += shopGlow * 0.42;`)
  }
  return m
}
