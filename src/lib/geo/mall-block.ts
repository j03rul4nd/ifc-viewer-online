// ─── mall-block ───────────────────────────────────────────────────────────────
// A DEPARTMENT STORE IN A STREET: a tall block that shows its goods on the ground
// floor and hides everything above. What tells it from the offices beside it is
// that it has no windows to count: panels, slats, a veil of fins, two or three
// boxes stacked with light between them, a way in several floors high, a corner
// of glass, banners and a screen.
//
// Outline, height and which walls look at a street are the map's (mall-kinds).
// How it is clad, where its door is and what stands on its roof are ESTIMATES,
// one of five typical ways from its id. Signs say nothing.
//
// PURE: metres round the building's centre in, skinned triangles out.

import { deckBits } from './hall-roof'
import { insetRing, mainAxis, type P2, type RGB } from './building-soup'
import { within } from './parking-bays'
import { SkinSoup, type Skin, type WindowSkin } from './skin-soup'
import { storeFlank } from './store-flank'

export interface BlockShape {
  /** Counter-clockwise. */
  ring: ReadonlyArray<P2>
  holes: ReadonlyArray<ReadonlyArray<P2>>
  /** Foot of the walls (under the ground, or the underside of a raised part), roof deck and top of the wall. */
  footM: number; deckM: number; topM: number
  raised: boolean
  seed: number
  /** The wall's own colour when somebody mapped it. */
  tone?: RGB
  /** What a wall looks at: 0 nothing, 3 an avenue. */
  street(a: P2, b: P2): number
  blocked(a: P2, b: P2): boolean
  groundM(p: P2): number
  roof: boolean
  /** Near enough for doors, planters and rails. */
  fine: boolean
  /** A side where the building is cut open (host-section): nothing is hung there. */
  cut?(a: P2, b: P2): boolean
  /** Only what is over this height is there: the rest was taken out under it. */
  fromM?: number
}

const DARK: RGB = [0.045, 0.048, 0.053], METAL: RGB = [0.42, 0.43, 0.44], STEEL: RGB = [0.20, 0.205, 0.21], PALE: RGB = [0.72, 0.71, 0.68]
const WARM: RGB = [1.0, 0.80, 0.52], WHITE: RGB = [0.95, 0.97, 1.0]
const HEDGE: RGB = [0.085, 0.150, 0.052], LEAF: RGB = [0.110, 0.190, 0.062], DECKING: RGB = [0.30, 0.215, 0.140], TANK: RGB = [0.66, 0.64, 0.55]
/** Panels: pale stone, white metal, warm stone, grey metal, brown metal, dark metal. */
const CLAD: ReadonlyArray<RGB> = [[0.66, 0.63, 0.57], [0.78, 0.78, 0.77], [0.58, 0.50, 0.41], [0.50, 0.52, 0.54], [0.30, 0.245, 0.20], [0.135, 0.14, 0.15]]
/** What signs and banners are printed on: white mostly, a few strong flat colours. */
export const SIGN_TONES: ReadonlyArray<RGB> = [[0.82, 0.81, 0.78], [0.82, 0.81, 0.78], [0.60, 0.040, 0.035], [0.035, 0.10, 0.36], [0.78, 0.52, 0.030], [0.030, 0.22, 0.115], [0.82, 0.81, 0.78], [0.055, 0.052, 0.056], [0.70, 0.20, 0.030], [0.44, 0.045, 0.20]]

/** A ground floor of shop windows, and the storey of what is over it, metres. */
export const STORE_GROUND_M = 5.4, STORE_STOREY_M = 4.4
/** From here up a store is the podium of something else, and that has windows. */
const PODIUM_FROM_M = 58, PODIUM_M = 36

interface Edge { a: P2; b: P2; l: number; u: P2; n: P2; street: number; front: boolean; blocked: boolean; u0: number; L: number }
interface Zone { z0: number; z1: number; out: number; front: Skin | WindowSkin; side: Skin | WindowSkin }

const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const dice = (seed: number, k: number): number => { const v = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }

/** Corners that turn nowhere are the mapper's, not the building's. */
function tidy(ring: ReadonlyArray<P2>): P2[] {
  const out = ring.filter((p, i) => { const q = ring[(i + ring.length - 1) % ring.length]; return Math.hypot(p.x - q.x, p.y - q.y) > 0.25 })
  for (let i = 0; i < out.length && out.length > 3;) {
    const a = out[(i + out.length - 1) % out.length], p = out[i], b = out[(i + 1) % out.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l > 0.1 && Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / l < 0.12) out.splice(i, 1); else i++
  }
  return out
}

function edgesOf(m: BlockShape, ring: ReadonlyArray<P2>): Edge[] {
  const best = Math.max(0.01, ...ring.map((a, i) => m.street(a, ring[(i + 1) % ring.length])))
  const out = ring.map((a, i): Edge => {
    const b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1e-3, u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, blocked = m.blocked(a, b), street = blocked ? 0 : m.street(a, b)
    return { a, b, l, u, n: { x: u.y, y: -u.x }, street, front: street > 0.55 && street > best * 0.35, blocked, u0: 0, L: l }
  })
  // The chords of a round corner look where their neighbours do, and count on along it.
  const n = out.length
  for (let k = 0; k < n * 2; k++) {
    const e = out[k % n], f = out[(k + 1) % n], turn = e.u.x * f.u.x + e.u.y * f.u.y
    if (turn > 0.8 && Math.min(e.l, f.l) < 5 && !f.blocked && !e.blocked) { if (e.front) f.front = true; else if (f.front) e.front = true; if (k % n < n - 1) f.u0 = e.u0 + e.l }
  }
  return out
}

export function mallBlock(m: BlockShape): SkinSoup {
  const out = new SkinSoup(), ring = tidy(m.ring), s = m.seed, edges = edgesOf(m, ring)
  // Low, small or seen from nowhere: panels all round and nothing on them.
  const G = m.raised ? m.footM : Math.min(STORE_GROUND_M, m.topM * 0.42), body = m.topM - G
  const podium = !m.raised && m.topM > PODIUM_FROM_M ? PODIUM_M : 0, top = podium || m.topM
  const way = body < 8 ? 1 : Math.floor(dice(s, 1) * 5), clad = m.tone ?? CLAD[Math.floor(dice(s, 2) * CLAD.length)], other = CLAD[(CLAD.indexOf(clad) + 2 + Math.floor(dice(s, 3) * 3)) % CLAD.length] ?? CLAD[1]
  const light = dice(s, 4) < 0.5 ? WARM : WHITE
  const panels = (tone: RGB, w = 1.8, h = 0.9): Skin => ({ kind: 'panels', tone, p: w, q: h, seed: s })
  const big = dice(s, 5) < 0.5, clads = panels(clad, big ? 3.0 : 1.5, big ? 1.47 : 0.88)
  const fins = (tone: RGB, period: number, duty: number): Skin => ({ kind: 'fins', tone, p: period, q: duty, seed: s })
  const louvres = (tone: RGB, period: number, duty: number): Skin => ({ kind: 'louvres', tone, p: period, q: duty, seed: s })
  const band: Skin = { kind: 'band', tone: mix(light, PALE, 0.35), ink: light, seed: s }
  const windows = (h: number, tone: RGB, rhythm: number, bay: number): WindowSkin => ({ kind: 'windows', tone, storeyM: h / Math.max(1, Math.round(h / STORE_STOREY_M)), bayM: bay, windowM: bay * 0.6, ink: STEEL, code: 2 + 8 * rhythm + (Math.floor(dice(s, 6) * 256) + 0.5) / 256 })
  const quiet = panels(mix(clad, PALE, 0.25), 2.4, 1.2)

  // From the pavement up.
  const zones: Zone[] = []
  const add = (z1: number, o: number, front: Skin | WindowSkin, side: Skin | WindowSkin = quiet): void => { const z0 = zones.length ? zones[zones.length - 1].z1 : m.raised ? m.footM : 0; if (z1 - z0 > 0.05) zones.push({ z0, z1, out: o, front, side }) }
  if (!m.raised) add(G, 0, { kind: 'display', tone: STEEL, p: 2.4 + dice(s, 7) * 1.6, seed: s }, panels(mix(clad, DARK, 0.25), 1.8, 0.9))
  const veil = dice(s, 8) < 0.6 ? fins(mix(clad, WHITE, 0.25), 0.45 + dice(s, 9) * 0.5, 0.34) : louvres(clad, 0.42 + dice(s, 9) * 0.3, 0.42)
  const at = (k: number): number => G + (top - G) * k
  if (way === 0) {
    // One veil over the whole of it, from the shop windows to over the roof.
    add(G + 0.35, 0.1, band); add(top + (podium ? 0 : 1.3), 0.55, veil)
  } else if (way === 1) {
    // Panels, and a line of light every two or three floors.
    const n = Math.max(1, Math.round((top - G) / (STORE_STOREY_M * 2.4)))
    for (let i = 1; i <= n; i++) { add(at(i / n) - 0.28, 0.25, clads); add(at(i / n), 0.05, i < n ? band : panels(STEEL)) }
  } else if (way === 2) {
    // Boxes one on another, each of its own stuff, and light in the joints.
    const cut = [0, 0.28 + dice(s, 10) * 0.14, 0.62 + dice(s, 11) * 0.12, 1], stuff: Array<Skin | WindowSkin> = dice(s, 12) < 0.5 ? [veil, clads, windows(at(1) - at(cut[2]) - 0.6, STEEL, 1, 3.6)] : [clads, windows(at(cut[2]) - at(cut[1]) - 0.6, PALE, 1, 3.6), panels(other, 2.4, 1.2)]
    add(G + 0.3, 0, band)
    for (let i = 0; i < 3; i++) { add(at(cut[i + 1]) - 0.35, [0.9, 0.15, 1.15][i], stuff[i], i === 1 ? quiet : panels(mix(clad, PALE, 0.15))); if (i < 2) add(at(cut[i + 1]), -0.25, band, panels(STEEL)) }
    add(top, 0.7, panels(STEEL))
  } else if (way === 3) {
    // The old houses: stone piers with tall windows between them, a base and an attic.
    const stone = panels(clad === CLAD[5] || clad === CLAD[4] ? CLAD[0] : clad, 1.3, 0.62), attic = Math.min(4.2, (top - G) * 0.2)
    add(G + 1.1, 0.12, stone); add(top - attic - 0.5, 0, windows(top - attic - 0.5 - G - 1.1, stone.tone, 2, 3.4 + dice(s, 10)), stone); add(top - attic, 0.55, stone); add(top, 0.05, stone)
  } else {
    // Glass behind upright fins, a blind crown.
    const crown = Math.min(5, (top - G) * 0.24)
    add(G + 0.5, 0.35, panels(PALE, 2.4, 0.6)); add(top - crown, 0, windows(top - crown - G - 0.5, STEEL, 1, 3.2), quiet); add(top - crown + 0.35, 0.1, band); add(top, 0.35, clads)
  }
  if (podium) { add(podium + 1.1, -0.4, louvres(STEEL, 0.3, 0.4)); add(m.topM, 0, windows(m.topM - podium - 1.1, mix(PALE, clad, 0.4), [0, 1, 1, 3][Math.floor(dice(s, 13) * 4)], 3.2), windows(m.topM - podium - 1.1, mix(PALE, clad, 0.4), 0, 3.2)) }

  const rings = new Map<number, P2[]>(), ringAt = (o: number): P2[] => { let r = rings.get(o); if (!r) rings.set(o, r = Math.abs(o) < 0.01 ? ring : insetRing(ring, -o)); return r }
  const gone = new Set(edges.flatMap((e, i) => (m.cut?.(e.a, e.b) ? [i] : []))), from = m.fromM ?? -Infinity
  zones.forEach((zone, k) => {
    if (zone.z1 <= from) return
    const z = zone.z0 < from ? { ...zone, z0: from } : zone, r = ringAt(z.out)
    edges.forEach((e, i) => {
      if (gone.has(i)) return
      const p = r[i], q = r[(i + 1) % r.length]
      // Below the ground the wall goes on to the foot, whatever it is over it.
      if (k === 0 && !m.raised && !m.fromM) out.wall(p, q, m.footM, 0, [0.30, 0.30, 0.29])
      if ((q.x - p.x) * e.u.x + (q.y - p.y) * e.u.y <= 0) return
      const skin = e.blocked || e.l < 0.9 && !e.front ? quiet : e.front ? z.front : z.side
      out.face(p, q, z.z0, z.z1, skin, e.u0, skin.kind === 'windows' ? e.u0 + e.l : undefined)
      if (skin.kind === 'fins' && z.z1 - z.z0 > 6 && m.fine) for (let h = z.z0 + STORE_STOREY_M; h < z.z1 - 2; h += STORE_STOREY_M) out.wall({ x: p.x + e.n.x * 0.05, y: p.y + e.n.y * 0.05 }, { x: q.x + e.n.x * 0.05, y: q.y + e.n.y * 0.05 }, h - 0.09, h + 0.09, skin.tone)
    })
    // The step to the next one: a ledge, or an underside.
    const next = zones[k + 1], inner = next ? next.out : -0.35, d = z.out - inner
    if (Math.abs(d) > 0.02) ledge(out, r, ringAt(inner), z.z1, d > 0, next ? (d > 0 ? METAL : STEEL) : mix(clad, METAL, 0.4), gone)
    // The back of what stands over the roof.
    if (!next && z.z1 > m.deckM) { const b = ringAt(inner); for (let i = 0; i < b.length; i++) out.wall(b[(i + 1) % b.length], b[i], m.deckM, z.z1, [0.42, 0.42, 0.41]) }
    if (k === 0 && m.raised && z.out > 0.02) ledge(out, r, ring, z.z0, false, STEEL)
  })
  for (const h of m.holes) h.forEach((a, i) => out.face(a, h[(i + 1) % h.length], m.footM, m.topM, quiet))

  const fronts = edges.filter((e) => e.front && e.l > 6).sort((p, q) => q.street * Math.min(q.l, 40) - p.street * Math.min(p.l, 40))
  const lead = Math.max(0, ...zones.map((z) => z.out))
  if (!m.raised && !m.fromM && fronts.length) {
    canopy(out, m, ring, edges, G, light)
    const corner = tower(out, m, edges, G, top, lead, way === 2 || way === 4 ? clads : { kind: 'fins', tone: PALE, p: 0.6, q: 0.22, seed: s + 3 }, light)
    fronts.slice(0, 3).forEach((e, i) => dress(out, m, e, i, { G, top, lead, light, clad, corner, way }))
  }
  if (!m.raised && !m.fromM) edges.forEach((e, i) => {
    if (e.front || e.blocked) return
    storeFlank(out, { a: e.a, b: e.b, street: e.street, groundM: G, deckM: podium || m.deckM, topM: top, outM: Math.max(0, ...zones.slice(1).filter((z) => z.z0 < top).map((z) => z.out)), storeyM: STORE_STOREY_M, tone: quiet.tone, sign: SIGN_TONES[Math.floor(dice(s, 60 + i) * SIGN_TONES.length)], seed: s + i * 41, fine: m.fine })
  })
  if (m.roof && !podium) rooftop(out, m, s)
  else if (m.roof) plant(out, m, s, 2)
  out.pad()
  return out
}

/** The level strip between two rings: seen from above, or from below. */
function ledge(out: SkinSoup, a: ReadonlyArray<P2>, b: ReadonlyArray<P2>, z: number, up: boolean, t: RGB, skip?: ReadonlySet<number>): void {
  for (let i = 0; i < a.length; i++) {
    if (skip?.has(i)) continue
    const j = (i + 1) % a.length, o = up ? [a[i], a[j], b[j], b[i]] : [a[i], a[j], b[j], b[i]]
    const v = o.map((p) => [p.x, p.y, z] as const)
    // Wide ring first and counter-clockwise it looks up; the other way round, down: both cases need the wide one outside.
    out.quad(v[0], v[1], v[2], v[3], t)
  }
}

/** A roof over the pavement along the shop windows: thin, lit from under its edge. */
function canopy(out: SkinSoup, m: BlockShape, ring: P2[], edges: Edge[], G: number, light: RGB): void {
  const deep = 1.5 + dice(m.seed, 20) * 1.1, z = G - 0.75, wide = insetRing(ring, -deep), t: RGB = dice(m.seed, 21) < 0.5 ? STEEL : PALE
  edges.forEach((e, i) => {
    if (!e.front || (e.l < 3 && !edges[(i + 1) % edges.length].front)) return
    const a = ring[i], b = ring[(i + 1) % ring.length], p = wide[i], q = wide[(i + 1) % ring.length]
    out.quad([p.x, p.y, z + 0.3], [q.x, q.y, z + 0.3], [b.x, b.y, z + 0.3], [a.x, a.y, z + 0.3], t)
    out.quad([a.x, a.y, z], [b.x, b.y, z], [q.x, q.y, z], [p.x, p.y, z], mix(t, PALE, 0.3))
    out.face(p, q, z, z + 0.30, { kind: 'panels', tone: t, p: 3, q: 1, seed: 1 })
    out.face(p, q, z + 0.02, z + 0.09, { kind: 'band', tone: PALE, ink: light })
    for (const [f, g] of [[a, p], [q, b]]) out.wall(f, g, z, z + 0.3, t)
  })
}

/** Where two streets meet, a corner of its own that stands out and up: what people arrange to meet at. */
function tower(out: SkinSoup, m: BlockShape, edges: Edge[], G: number, top: number, lead: number, skin: Skin, light: RGB): Edge | null {
  if (top < 18 || dice(m.seed, 30) > 0.72) return null
  let best: { e: Edge; f: Edge; score: number } | null = null
  edges.forEach((e, i) => {
    const f = edges[(i + 1) % edges.length], turn = e.u.x * f.u.y - e.u.y * f.u.x
    if (!e.front || !f.front || e.l < 9 || f.l < 9 || turn < 0.75) return
    const score = e.street + f.street
    if (!best || score > best.score) best = { e, f, score }
  })
  const got = best as { e: Edge; f: Edge } | null
  if (!got) return null
  const { e, f } = got, w = Math.max(3.4, Math.min(7.5, Math.min(e.l, f.l) * 0.24)), o = lead + 0.35, c = e.b, up = top + 2.4 + dice(m.seed, 31) * 2.2
  const add = (p: P2, a: P2, i: number, b: P2, j: number): P2 => ({ x: p.x + a.x * i + b.x * j, y: p.y + a.y * i + b.y * j })
  // The four corners of its plan: out along both streets, and back into the block.
  const r = [add(c, e.u, -w, e.n, -1), add(c, e.u, -w, e.n, o), add(add(c, e.n, o, f.n, o), e.u, 0, f.u, 0), add(c, f.u, w, f.n, o), add(c, f.u, w, f.n, -1)]
  for (const [i, j, u] of [[0, 1, 0], [1, 2, 0], [2, 3, w], [3, 4, 0]] as const) { out.face(r[i], r[j], G - 0.4, up - 0.5, skin, u); out.face(r[i], r[j], up - 0.5, up - 0.1, { kind: 'band', tone: PALE, ink: light }); out.wall(r[i], r[j], up - 0.1, up, STEEL) }
  out.wall(r[4], r[0], top - 1, up, METAL)
  for (const [z, down] of [[up, false], [G - 0.4, true]] as const) out.flat(r, [[0, 1, 2], [0, 2, 3], [0, 3, 4]], z, down ? STEEL : METAL, down)
  // A tall sign on each side of it.
  const tone = SIGN_TONES[Math.floor(dice(m.seed, 32) * SIGN_TONES.length)], h = Math.min(11, (up - G) * 0.42)
  for (const g of [e, f]) {
    const k = g === e ? -1 : 1, mid = add(g === e ? r[2] : r[2], g.u, (k * (w + o)) / 2, g.n, 0.22)
    out.board(mid, g.u, Math.min(1.5, w * 0.24), 0.3, up - 1.6 - h, up - 1.6, { kind: 'sign', tone, ink: tone, seed: m.seed + 5 }, STEEL, null)
  }
  return e
}

interface Dress { G: number; top: number; lead: number; light: RGB; clad: RGB; corner: Edge | null; way: number }

/** The way in, the screen, the banners and the sign that sticks out: on the walls people come along. */
function dress(out: SkinSoup, m: BlockShape, e: Edge, rank: number, d: Dress): void {
  const s = m.seed + rank * 131, at = (t: number, o: number): P2 => ({ x: e.a.x + e.u.x * t + e.n.x * o, y: e.a.y + e.u.y * t + e.n.y * o })
  const { G, top, lead } = d, tall = top - G, o = lead + 0.05
  let door = e.l / 2
  if (rank < 2 && e.l > 11) {
    // THE WAY IN: a frame two to four floors high with glass in it, the doors far back under a light.
    const w = Math.min(13, Math.max(5, e.l * 0.26)), h = Math.min(top - 1.5, G + Math.min(tall * 0.62, 4 + dice(s, 40) * 11)), f = 0.55, c = e.l * (0.38 + 0.24 * dice(s, 41)), deep = o + 0.75
    door = c
    const z0 = Math.min(m.groundM(at(c, deep)), 0.6), stone = d.way === 3 ? PALE : dice(s, 42) < 0.5 ? STEEL : PALE
    for (const k of [-1, 1]) out.box(at(c + k * (w / 2 + f / 2), deep / 2), e.u, f / 2, deep / 2, z0 - 1, h, stone)
    out.beam(at(c, deep / 2), e.u, w / 2 + f, deep / 2, h, h + f * 1.3, stone)
    out.face(at(c - w / 2, o * 0.55), at(c + w / 2, o * 0.55), G - 0.2, h, { kind: 'windows', tone: STEEL, storeyM: (h - G + 0.2) / Math.max(1, Math.round((h - G) / 3.6)), bayM: 2.4, windowM: 2, ink: STEEL, code: 10.5 })
    out.face(at(c - w / 2, deep + 0.01), at(c + w / 2, deep + 0.01), h + f * 0.35, h + f * 0.75, { kind: 'band', tone: PALE, ink: d.light })
    // What one sees through the open doors: a hall full of light.
    out.face(at(c - w / 2, 0.12), at(c + w / 2, 0.12), z0, G - 0.8, { kind: 'display', tone: STEEL, p: 9, seed: s })
    if (m.fine) for (let i = 0; i <= 6; i++) out.box(at(c - w / 2 + (w * i) / 6, 0.25), e.u, 0.05, 0.05, z0, z0 + 2.6, METAL)
  }
  const free = (t: number, half: number): boolean => t - half > 1 && t + half < e.l - 1 && !(d.corner === e && t + half > e.l - 9)
  // A SCREEN, big, where there is a square or an avenue to see it from.
  let screen: [number, number] | null = null
  if (rank === 0 && e.street > 1.4 && tall > 15 && dice(s, 43) < 0.62) {
    const w = Math.min(16, Math.max(6, e.l * 0.34)), h = w * (dice(s, 44) < 0.75 ? 0.58 : 1.25), z = top - 1.5 - Math.min(h, tall * 0.55), c = [door + (door > e.l / 2 ? -1 : 1) * (w * 0.72 + 3), e.l * 0.3, e.l * 0.7, e.l / 2].find((t) => free(t, w / 2))
    if (c !== undefined) { screen = [c, w / 2 + 1]; out.board(at(c, lead + 0.45), e.u, w / 2 + 0.25, 0.7, z - 0.25, z + Math.min(h, tall * 0.55) + 0.25, { kind: 'panels', tone: DARK, p: 3, q: 3 }, DARK, null); out.face(at(c - w / 2, lead + 0.83), at(c + w / 2, lead + 0.83), z, z + Math.min(h, tall * 0.55), { kind: 'screen', tone: DARK, seed: s }) }
  }
  // BANNERS in a row, one colour and its opposite.
  if (d.way !== 0 && tall > 12 && e.l > 16 && dice(s, 45) < 0.6) {
    const n = Math.min(6, Math.floor(e.l / 7)), h = Math.min(9.5, tall * 0.45), z = G + 1.6 + tall * 0.12, tone = SIGN_TONES[2 + Math.floor(dice(s, 46) * 7)]
    for (let i = 0; i < n; i++) {
      const t = (e.l * (i + 0.5)) / n
      if (Math.abs(t - door) < 8 || (screen && Math.abs(t - screen[0]) < screen[1] + 1) || !free(t, 1)) continue
      out.board(at(t, lead + 0.28), e.u, 0.85, 0.08, z, z + h, { kind: 'sign', tone: i % 2 ? SIGN_TONES[0] : tone, seed: s + (i % 2) }, STEEL, null)
    }
  }
  // THE SIGN that is read from along the street.
  if (e.l > 9 && tall > 10 && dice(s, 47) < 0.85) {
    const t = d.corner === e || dice(s, 48) < 0.5 ? 0.9 : e.l - 0.9, w = 0.75 + dice(s, 49) * 0.4, h = Math.min(14, tall * 0.55), z = top - 1.4 - h, tone = SIGN_TONES[Math.floor(dice(s, 50) * SIGN_TONES.length)]
    out.board(at(t, lead + 0.35 + w), { x: e.n.x, y: e.n.y }, w, 0.42, z, z + h, { kind: 'sign', tone, seed: s + 9 }, STEEL)
    for (const k of [0.15, 0.85]) out.box(at(t, lead + 0.2), e.n, 0.3, 0.06, z + h * k - 0.08, z + h * k + 0.08, STEEL)
  }
  // Letters would stand here: a plain lit board on the crown.
  if (rank === 0 && d.way !== 3 && !screen && e.l > 14) { const c = e.l * 0.5; if (free(c, 3.6)) out.board(at(c, lead + 0.3), e.u, 3.4, 0.24, top - 2.9, top - 0.9, { kind: 'sign', tone: SIGN_TONES[Math.floor(dice(s, 51) * SIGN_TONES.length)], seed: s + 4 }, STEEL, null) }
  // A stair down to the food floor and the metro: rails, a lit head, dark steps.
  if (m.fine && rank === 0 && e.l > 24 && dice(s, 52) < 0.6) {
    const t = door > e.l / 2 ? 5 : e.l - 5
    if (d.corner !== e || t < 6) {
      out.face(at(t - 1.7, 0.1), at(t + 1.7, 0.1), 0, 2.5, { kind: 'panels', tone: [0.016, 0.016, 0.018], p: 9, q: 9 })
      for (let i = 0; i < 6; i++) out.box(at(t, 0.22), e.u, 1.6, 0.1, 1.3 - i * 0.24, 1.38 - i * 0.24, [0.10 + i * 0.03, 0.10 + i * 0.03, 0.098 + i * 0.03])
      out.board(at(t, 0.5), e.u, 1.9, 0.8, 2.5, 3.0, { kind: 'sign', tone: SIGN_TONES[3], seed: s + 2 }, STEEL, null)
      for (const k of [-1, 1]) out.box(at(t + k * 1.8, 0.45), e.n, 0.45, 0.05, 0, 2.5, METAL)
    }
  }
}

/** A box one also sees from under. */
declare module './skin-soup' { interface SkinSoup { beam(c: P2, u: P2, hu: number, hv: number, z0: number, z1: number, t: RGB): void } }
SkinSoup.prototype.beam = function beam(c, u, hu, hv, z0, z1, t) {
  this.box(c, u, hu, hv, z0, z1, t)
  const at = (i: number, j: number): [number, number, number] => [c.x + u.x * hu * i - u.y * hv * j, c.y + u.y * hu * i + u.x * hv * j, z0]
  this.quad(at(-1, 1), at(1, 1), at(1, -1), at(-1, -1), mix(t, DARK, 0.3))
}

// ── The roof ──────────────────────────────────────────────────────────────────

interface Deck { at(a: number, b: number): P2; on(a: number, b: number, ha: number, hb: number): boolean; u: P2; s0: number; s1: number; t0: number; t1: number }
function deckOf(m: BlockShape): Deck {
  const u = mainAxis(m.ring), n = { x: -u.y, y: u.x }, s = m.ring.map((p) => p.x * u.x + p.y * u.y), t = m.ring.map((p) => p.x * n.x + p.y * n.y)
  const at = (a: number, b: number): P2 => ({ x: u.x * a + n.x * b, y: u.y * a + n.y * b })
  const on = (a: number, b: number, ha: number, hb: number): boolean => [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [1, 0], [-1, 0]].every(([i, j]) => { const p = at(a + i * (ha + 0.9), b + j * (hb + 0.9)); return within(p, m.ring) && !m.holes.some((h) => within(p, h)) })
  return { at, on, u, s0: Math.min(...s), s1: Math.max(...s), t0: Math.min(...t), t1: Math.max(...t) }
}

/** Lifts, stair, coolers behind a screen of slats, water tanks. */
function plant(out: SkinSoup, m: BlockShape, s: number, budget: number, d = deckOf(m)): Array<[number, number, number, number]> {
  const z = m.deckM, used: Array<[number, number, number, number]> = [], W = d.s1 - d.s0, D = d.t1 - d.t0
  const spot = (ha: number, hb: number, k: number): [number, number] | null => {
    for (let i = 0; i < 14; i++) {
      const a = d.s0 + W * (0.12 + 0.76 * dice(s + i * 17, k)), b = d.t0 + D * (0.12 + 0.76 * dice(s + i * 29, k + 1))
      if (d.on(a, b, ha, hb) && !used.some(([x, y, p, q]) => Math.abs(x - a) < p + ha + 0.7 && Math.abs(y - b) < q + hb + 0.7)) { used.push([a, b, ha, hb]); return [a, b] }
    }
    return null
  }
  const lift = spot(Math.min(4.6, W * 0.16), Math.min(3.2, D * 0.16), 60)
  if (lift) { const [ha, hb] = [used[0][2], used[0][3]]; out.box(d.at(...lift), d.u, ha, hb, z, z + 5.4, [0.60, 0.59, 0.56], METAL); out.box(d.at(lift[0] + ha * 0.3, lift[1]), d.u, ha * 0.4, hb * 0.6, z + 5.4, z + 6.8, METAL) }
  for (let i = 0; i < budget; i++) {
    const ha = Math.min(8, W * 0.14) * (0.7 + 0.5 * dice(s, 64 + i)), hb = Math.min(4.4, D * 0.13), p = spot(ha, hb, 70 + i * 3)
    if (!p) continue
    // The screen, and the machines' lids within it.
    const c = d.at(...p), v = { x: -d.u.y, y: d.u.x }, q = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => ({ x: c.x + d.u.x * ha * a + v.x * hb * b, y: c.y + d.u.y * ha * a + v.y * hb * b }))
    for (let k = 0; k < 4; k++) { out.face(q[k], q[(k + 1) % 4], z, z + 2.9, { kind: 'panels', tone: [0.55, 0.56, 0.56], p: 9, q: 0.18, seed: s }); out.wall(q[(k + 1) % 4], q[k], z, z + 2.9, METAL) }
    const n = Math.max(1, Math.floor(ha / 1.25))
    for (let k = 0; k < n; k++) for (const j of hb > 2.4 ? [-0.48, 0.48] : [0]) { const e = d.at(p[0] + ((k + 0.5) / n - 0.5) * 2 * (ha - 0.4), p[1] + j * hb); out.box(e, d.u, 0.95, Math.min(1, hb * 0.7), z, z + 2.3, PALE, METAL); out.box(e, d.u, 0.62, 0.6, z + 2.3, z + 2.42, DARK) }
  }
  const tank = spot(2, 1.6, 90)
  if (tank) {
    // Water in a tank of ribbed panels on its feet.
    const c = d.at(...tank)
    for (const i of [-1, 0, 1]) out.box(d.at(tank[0] + i * 1.5, tank[1]), d.u, 0.12, 1.3, z, z + 0.7, STEEL)
    out.box(c, d.u, 1.9, 1.45, z + 0.7, z + 3.2, TANK)
    for (const h of [1.5, 2.35]) out.box(c, d.u, 1.94, 1.49, z + h, z + h + 0.08, mix(TANK, METAL, 0.5))
  }
  return used
}

/** Half the roofs of these stores are used: a garden with a deck, a pergola and hedges. The rest is plant. */
function rooftop(out: SkinSoup, m: BlockShape, s: number): void {
  const d = deckOf(m), W = d.s1 - d.s0, D = d.t1 - d.t0, z = m.deckM, used = plant(out, m, s, W * D > 1500 ? 3 : 1, d)
  garden(out, d, s, z, used)
  if (m.fine) deckBits(out, d, used, z, s)
}

/** Somewhere to sit on the roof, in about half of them. */
function garden(out: SkinSoup, d: ReturnType<typeof deckOf>, s: number, z: number, used: Array<[number, number, number, number]>): void {
  const W = d.s1 - d.s0, D = d.t1 - d.t0
  if (W * D < 700 || dice(s, 80) < 0.45) return
  const free = (a: number, b: number, ha: number, hb: number): boolean => d.on(a, b, ha, hb) && !used.some(([x, y, p, q]) => Math.abs(x - a) < p + ha + 0.8 && Math.abs(y - b) < q + hb + 0.8)
  let best: [number, number, number, number] | null = null
  for (let i = 0; i < 30; i++) for (const k of [0.3, 0.22, 0.15]) {
    const a = d.s0 + W * (0.15 + 0.7 * dice(i, 81)), b = d.t0 + D * (0.15 + 0.7 * dice(i, 82)), ha = Math.min(15, W * k), hb = Math.min(10, D * k)
    if ((!best || ha * hb > best[2] * best[3]) && ha > 4 && hb > 3 && free(a, b, ha, hb)) best = [a, b, ha, hb]
  }
  if (!best) return
  const [a, b, ha, hb] = best
  used.push(best)
  out.box(d.at(a, b), d.u, ha, hb, z, z + 0.14, DECKING)
  const lawn = dice(s, 83) < 0.5 ? -1 : 1
  out.box(d.at(a + lawn * ha * 0.45, b), d.u, ha * 0.42, hb * 0.62, z + 0.14, z + 0.32, STEEL, LEAF)
  // Hedges in long boxes round it, broken so they are not walls.
  for (const [i, j, along] of [[0, -1, 1], [0, 1, 1], [-1, 0, 0], [1, 0, 0]] as const) {
    const L = along ? ha : hb, n = Math.max(2, Math.round(L / 2.2))
    for (let k = 0; k < n; k++) {
      if (dice(s + k, 84 + i * 3 + j) < 0.22) continue
      const t = ((k + 0.5) / n - 0.5) * 2 * L, c = along ? d.at(a + t, b + j * (hb - 0.5)) : d.at(a + i * (ha - 0.5), b + t), h = 0.8 + 0.5 * dice(s + k, 88 + i + j), hl = (L / n) * 0.9
      out.box(c, d.u, along ? hl : 0.42, along ? 0.42 : hl, z + 0.1, z + 0.55, PALE)
      out.box(c, d.u, (along ? hl : 0.42) * 0.93, (along ? 0.42 : hl) * 0.93, z + 0.55, z + 0.55 + h, HEDGE, LEAF)
    }
  }
  // A pergola over the tables.
  const pa = a - lawn * ha * 0.45, pw = ha * 0.36, pd = hb * 0.5
  for (const i of [-1, 1]) for (const j of [-1, 1]) out.box(d.at(pa + i * pw, b + j * pd), d.u, 0.09, 0.09, z, z + 2.9, STEEL)
  const n = Math.max(4, Math.round((2 * pw) / 0.75))
  for (const j of [-1, 1]) out.box(d.at(pa, b + j * pd), d.u, pw + 0.3, 0.08, z + 2.75, z + 2.95, STEEL)
  for (let i = 0; i <= n; i++) out.box(d.at(pa - pw + (2 * pw * i) / n, b), d.u, 0.05, pd + 0.4, z + 2.95, z + 3.07, DECKING)
}
