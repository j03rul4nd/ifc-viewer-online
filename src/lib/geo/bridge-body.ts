// ─── bridge-body ──────────────────────────────────────────────────────────────
// What a street bridge is built of, under the street that runs over it: girder
// or arches, piers with cutwaters, abutments, cornice, parapet.
//
// The street on top is drawn with the streets (street-bridges). This stands a
// hand below it, closed on every side, and writes depth: whatever passes under
// the bridge is hidden by it and never by the asphalt, which writes none.
//
// ESTIMATED, all of it: span, depth and pier are the ordinary ones for the kind
// of bridge (bridge-form), and the mesh it goes into says so.

import type { P2 } from './earthworks'
import { FROM_BELOW, HINOKI, HINOKI_DARK, timberRail, type RGB, type StructureSink } from './road-structures'
import type { StreetBridge } from './street-bridges'
import { appendGreatSpan, spanLine } from './bridge-spans'

const CONCRETE: RGB = [0.342, 0.33, 0.296]
const PALE: RGB = [0.502, 0.487, 0.445]
const STONE: RGB = [0.379, 0.324, 0.233]
const STONE_PALE: RGB = [0.531, 0.473, 0.366]

/** Pavement over the level of the bridge; its core under the asphalt, and lower still at the banks, where the street bends. */
const PAVEMENT_M = 0.30
const CORE_M = -0.1
/** Parapet and handrail, metres. */
const PARAPET_M = 0.95
/** Solid end of the bridge at each bank: this long at most, metres. */
const ABUTMENT_M = 5
const FOOT_M = 2.5
/** Widest strip of a deck laid as one quad: the banks need not be level across. */
const LANE_M = 5

const mix = (a: number, b: number, t: number): number => a + (b - a) * t
const lerp = (a: P2, b: P2, t: number): P2 => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) })

/** `hangs`: a higher deck of the same bridge carries this one (bridge-decks). */
export function appendStreetBridge(sink: StructureSink, bridge: StreetBridge, streetZ: (p: P2) => number, lowZ: number, hangs = false): void {
  const m = sink.frame.mToN, { lengthM: L, slices } = bridge, great = bridge.form.kind !== 'arch' && bridge.form.kind !== 'girder'
  // Under an arch, a truss or cables there is only a thin deck, and no pier.
  const held = great || hangs, form = held ? { ...bridge.form, kind: 'girder' as const, spans: 1 } : bridge.form
  const body = form.stone ? STONE : CONCRETE, pale = form.stone ? STONE_PALE : bridge.form.timber ? HINOKI_DARK : PALE
  const cut = (s: number): { a: P2; b: P2 } => {
    const at = Math.max(0, Math.min(1, s)) * (slices.length - 1), i = Math.min(slices.length - 2, Math.floor(at))
    return { a: lerp(slices[i].a, slices[i + 1].a, at - i), b: lerp(slices[i].b, slices[i + 1].b, at - i) }
  }
  /** Both edges of a cut, `inM` metres in from them, and which way is out of the right one. */
  const edges = (s: number, inM = 0): { a: P2; b: P2; out: P2 } => {
    const c = cut(s), l = Math.hypot(c.a.x - c.b.x, c.a.y - c.b.y) || 1, out = { x: (c.a.x - c.b.x) / l, y: (c.a.y - c.b.y) / l }
    return { a: { x: c.a.x - out.x * inM, y: c.a.y - out.y * inM }, b: { x: c.b.x + out.x * inM, y: c.b.y + out.y * inM }, out }
  }
  const lanes = Math.max(1, Math.ceil(bridge.widthM / LANE_M))
  const footZ = lowZ - FOOT_M * m

  // ── Where its piers stand ───────────────────────────────────────────────────
  const abut = Math.min(ABUTMENT_M, L * 0.08) / L, n = form.spans
  const pierM = form.kind === 'arch' ? Math.min(3.4, 0.12 * (L / n)) : form.timber ? 0.85 : 1.5
  const t = pierM / L, clear = (1 - 2 * abut - (n - 1) * t) / n
  const spanM = clear * L

  // ── The underside, in each span ─────────────────────────────────────────────
  const room = (streetZ(lerp(cut(0.5).a, cut(0.5).b, 0.5)) - lowZ) / m
  const midM = held ? 1.05 : Math.max(0.55, Math.min(1.5, spanM / 36, room * 0.4)), overM = held ? midM : Math.max(midM, Math.min(2.8, spanM / 17, room * 0.62))
  /** Level under the deck, `q` from -1 to 1 across the span. */
  const under = (top: number, q: number): number => {
    if (form.kind === 'girder') return top - mix(midM, overM, q * q) * m
    const spring = lowZ + 0.5 * m, crown = top - (0.85 + PAVEMENT_M) * m
    return Math.min(crown, spring + (crown - spring) * Math.sqrt(Math.max(0, 1 - q * q)))
  }

  const side = (s0: number, s1: number, z0: (top: number) => number, z1: (top: number) => number, solid: boolean): void => {
    const p = edges(s0), r = edges(s1)
    // Top of the core: covered by the street, and what keeps the river off it.
    for (let k = 0; k < lanes; k++) {
      const c = [lerp(p.a, p.b, k / lanes), lerp(r.a, r.b, k / lanes), lerp(r.a, r.b, (k + 1) / lanes), lerp(p.a, p.b, (k + 1) / lanes)] as const
      const c0 = (CORE_M - 0.3 * Math.max(0, 1 - Math.min(s0, 1 - s0) * 8)) * m, c1 = (CORE_M - 0.3 * Math.max(0, 1 - Math.min(s1, 1 - s1) * 8)) * m
      sink.flat(c, [streetZ(c[0]) + c0, streetZ(c[1]) + c1, streetZ(c[2]) + c1, streetZ(c[3]) + c0], body)
    }
    const inset = form.kind === 'girder' && !solid ? Math.min(1.7, bridge.widthM * 0.13) : 0
    const web = edges(s0, inset), web1 = edges(s1, inset)
    for (const [e, f, w, w1, k] of [[p.a, r.a, web.a, web1.a, 1], [p.b, r.b, web.b, web1.b, -1]] as const) {
      const out = { x: p.out.x * k, y: p.out.y * k }, ze = streetZ(e), zf = streetZ(f), up = PAVEMENT_M * m
      const lowE = z0(ze), lowF = z1(zf), move = (q: P2, d: number): P2 => ({ x: q.x + out.x * d, y: q.y + out.y * d })
      // Cornice: a hand proud of what is under it, and its own shadow line.
      const c0 = move(e, 0.14), c1 = move(f, 0.14), band = 0.34 * m
      sink.wall(c0, c1, ze + up - band, zf + up - band, ze + up, zf + up, out, pale)
      sink.flat([e, f, c1, c0], [ze + up, zf + up, zf + up, ze + up], pale)
      sink.down([e, f, c1, c0], [ze + up - band, zf + up - band, zf + up - band, ze + up - band], body)
      if (inset > 0) {
        const fascia = 0.62 * m
        sink.wall(e, f, ze + up - fascia, zf + up - fascia, ze + up - band, zf + up - band, out, body, 0.82, 0.82)
        // The wing of the girder, tapering to its web.
        sink.quad([e, f, w1, w], [ze + up - fascia, zf + up - fascia, Math.min(zf - 0.45 * m, lowF + 0.5 * m), Math.min(ze - 0.45 * m, lowE + 0.5 * m)], [0, 0, -1], body, [0.8, 0.8, 0.72, 0.72], FROM_BELOW)
        sink.wall(w, w1, lowE, lowF, Math.min(ze - 0.45 * m, lowE + 0.5 * m), Math.min(zf - 0.45 * m, lowF + 0.5 * m), out, body, 0.72, 0.8)
      } else {
        sink.wall(e, f, Math.min(lowE, ze + up - band), Math.min(lowF, zf + up - band), ze + up - band, zf + up - band, out, body, 0.92, 0.86)
        if (form.kind === 'arch' && !solid) {
          // The ring of voussoirs along the arch.
          const ring = 0.5 * m, a0 = move(e, 0.07), a1 = move(f, 0.07)
          sink.wall(a0, a1, lowE, lowF, Math.min(ze + up - band, lowE + ring), Math.min(zf + up - band, lowF + ring), out, pale, 0.95, 0.95)
        }
      }
    }
    if (solid) return
    // Seen by the light that comes in from the sides: darker in the middle.
    const rows = bridge.widthM > 12 ? [0, 0.16, 0.5, 0.84, 1] : [0, 0.5, 1], shade = (v: number): number => 0.62 + 0.2 * Math.abs(v * 2 - 1)
    for (let k = 1; k < rows.length; k++) {
      const v0 = rows[k - 1], v1 = rows[k], za = z0(streetZ(p.a)), zb = z0(streetZ(p.b)), ya = z1(streetZ(r.a)), yb = z1(streetZ(r.b))
      sink.quad([lerp(web.a, web.b, v0), lerp(web1.a, web1.b, v0), lerp(web1.a, web1.b, v1), lerp(web.a, web.b, v1)],
        [mix(za, zb, v0), mix(ya, yb, v0), mix(ya, yb, v1), mix(za, zb, v1)], [0, 0, -1], body, [shade(v0), shade(v0), shade(v1), shade(v1)], FROM_BELOW)
    }
  }

  /** Straight across the deck, from the foot to the underside. */
  const across = (s: number, inM: number, face: 1 | -1, top: (z: number) => number): void => {
    const e = edges(s, inM), l = edges(s + 0.001), d = Math.hypot(l.a.x - e.a.x, l.a.y - e.a.y) || 1
    const normal = { x: -e.out.y, y: e.out.x }, ahead = (l.a.x - edges(s).a.x) * normal.x + (l.a.y - edges(s).a.y) * normal.y > 0 ? 1 : -1
    void d
    sink.wall(e.a, e.b, footZ, footZ, top(streetZ(e.a)), top(streetZ(e.b)), { x: normal.x * ahead * face, y: normal.y * ahead * face }, body, 0.7, 0.62)
  }

  // ── Abutments ───────────────────────────────────────────────────────────────
  for (const [s0, s1] of [[0, abut], [1 - abut, 1]]) {
    const parts = 2
    for (let k = 0; k < parts; k++) side(mix(s0, s1, k / parts), mix(s0, s1, (k + 1) / parts), () => footZ, () => footZ, true)
  }
  across(abut, 0, 1, (z) => under(z, 1))
  across(1 - abut, 0, -1, (z) => under(z, 1))

  // ── Spans, and the piers between them ───────────────────────────────────────
  for (let i = 0; i < n; i++) {
    const s0 = abut + i * (clear + t), parts = Math.max(6, Math.min(16, Math.ceil(spanM / 3)))
    // Closer together toward the piers, where an arch turns down.
    const q = (k: number): number => (form.kind === 'arch' ? -Math.cos((Math.PI * k) / parts) : (2 * k) / parts - 1)
    for (let k = 0; k < parts; k++) {
      const a = q(k), b = q(k + 1)
      side(s0 + clear * (a + 1) / 2, s0 + clear * (b + 1) / 2, (z) => under(z, a), (z) => under(z, b), false)
    }
    if (i === n - 1) continue
    const p0 = s0 + clear, p1 = p0 + t, inM = form.kind === 'arch' ? 0 : Math.min(2, bridge.widthM * 0.16)
    side(p0, p1, (z) => under(z, 1), (z) => under(z, 1), form.kind === 'arch')
    across(p0, inM, -1, (z) => under(z, 1))
    across(p1, inM, 1, (z) => under(z, 1))
    // The ends of the pier, pointed against the stream.
    const e = edges(p0, inM), f = edges(p1, inM), capZ = form.kind === 'arch' ? lowZ + 1.5 * m : Infinity
    for (const [x, y, k] of [[e.a, f.a, 1], [e.b, f.b, -1]] as const) {
      const out = { x: e.out.x * k, y: e.out.y * k }, tip = { x: (x.x + y.x) / 2 + out.x * pierM * 0.62, y: (x.y + y.y) / 2 + out.y * pierM * 0.62 }
      const head = Math.min(capZ, under(streetZ(x), 1)), along = { x: (y.x - x.x) / pierM, y: (y.y - x.y) / pierM }
      const norm = (sx: number): P2 => { const v = { x: out.x * 0.63 + along.x * 0.78 * sx, y: out.y * 0.63 + along.y * 0.78 * sx }; return v }
      sink.wall(x, tip, footZ, footZ, head, head, norm(-1), body, 0.85, 1)
      sink.wall(tip, y, footZ, footZ, head, head, norm(1), body, 0.85, 1)
      // Its cap slopes back to the wall.
      const back = { x: (x.x + y.x) / 2, y: (x.y + y.y) / 2 }, rise = form.kind === 'arch' ? 1.1 * m : 0
      sink.tri([x, tip, back], [head, head, head + rise], [0, 0, 1], pale)
      sink.tri([tip, y, back], [head, head, head + rise], [0, 0, 1], pale)
    }
  }

  if (great && !hangs) {
    const from = abut * 0.8, cuts = Array.from({ length: Math.max(8, Math.ceil(L / 6)) + 1 }, (_, i, all = Math.max(8, Math.ceil(L / 6))) => {
      const s = mix(from, 1 - from, i / all)
      return { s, ...cut(s), e: 0, g: 0 }
    })
    appendGreatSpan(sink, { kind: bridge.form.kind as Exclude<typeof bridge.form.kind, 'arch' | 'girder'>, metal: bridge.form.metal || bridge.form.kind === 'truss', through: bridge.form.through },
      spanLine({ slices: cuts, lengthM: L * (1 - 2 * from) }, (c) => ({ z: streetZ(lerp(c.a, c.b, 0.5)) / m + PAVEMENT_M, low: lowZ / m })))
  }

  // ── What people lean on ─────────────────────────────────────────────────────
  const parts = Math.max(4, Math.ceil(L / 4))
  for (let k = 0; k < parts; k++) {
    const p = edges(k / parts, 0.16), r = edges((k + 1) / parts, 0.16)
    for (const [a, b] of [[p.a, r.a], [p.b, r.b]] as const) {
      const za = streetZ(a) + PAVEMENT_M * m, zb = streetZ(b) + PAVEMENT_M * m
      // Its posts stand inside the line `timberRail` is given.
      if (bridge.form.timber) { const c = edges((k + 0.5) / parts), w = a === p.a ? c.out : { x: -c.out.x, y: -c.out.y }, o = (q: P2): P2 => ({ x: q.x + w.x * 0.16, y: q.y + w.y * 0.16 }); timberRail(sink, o(a), o(b), za, zb, w) }
      else if (form.stone || form.kind === 'arch') {
        sink.beam(a, b, za, zb, PARAPET_M - 0.12, 0.3, body)
        sink.beam(a, b, za + (PARAPET_M - 0.12) * m, zb + (PARAPET_M - 0.12) * m, 0.12, 0.42, pale)
      } else {
        sink.beam(a, b, za, zb, 0.2, 0.32, pale)
        sink.handrail(a, b, za + 0.2 * m, zb + 0.2 * m, PARAPET_M)
      }
    }
  }
  // A pillar at each of the four corners: it starts and ends the parapet.
  for (const s of [0.4 / L, 1 - 0.4 / L]) {
    const e = edges(s, 0.2), d = { x: -e.out.y * 0.45, y: e.out.x * 0.45 }
    for (const p of [e.a, e.b]) {
      const z = streetZ(p) - 0.2 * m, h = PARAPET_M + PAVEMENT_M + 0.4
      const a = { x: p.x - d.x, y: p.y - d.y }, b = { x: p.x + d.x, y: p.y + d.y }, l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
      sink.beam(a, b, z, z, h, 0.62, bridge.form.timber ? HINOKI : body)
      sink.beam({ x: a.x - u.x * 0.06, y: a.y - u.y * 0.06 }, { x: b.x + u.x * 0.06, y: b.y + u.y * 0.06 }, z + h * m, z + h * m, 0.14, 0.76, pale)
      for (const [q, k] of [[a, -1], [b, 1]] as const) {
        const w = { x: e.out.x * 0.31, y: e.out.y * 0.31 }
        sink.wall({ x: q.x - w.x, y: q.y - w.y }, { x: q.x + w.x, y: q.y + w.y }, z, z, z + h * m, z + h * m, { x: u.x * k, y: u.y * k }, body)
      }
    }
  }
}
