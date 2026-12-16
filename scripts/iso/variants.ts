// Explainer VARIANTS: other ways of drawing the same four ideas (clash, IDS,
// BCF, delivery), so each page gets its own picture instead of the same one.
// Same renderer, same Wukang geometry, same marks and tokens as scenes.ts.
//
//   clash-void      section through the ceiling void with the clearance band
//   clash-reroute   before / after: the duct lowered under the beams
//   clash-layers    structure / MEP / architecture exploded, clashes aligned
//   ids-sieve       applicability gate → requirement gate → three trays
//   ids-inspector   one wall, property by property
//   ids-heatmap     a whole storey coloured by compliance per zone
//   bcf-viewpoints  three issues, three numbered cameras
//   bcf-lifecycle   open → assigned → fixed → closed, same elements
//   bcf-roundtrip   one issue between two teams' programs
//   flow-versions   v1 → v4 stacked, score rising
//   flow-gate       contractor → gate (opens only when green) → client

import { f1, renderPrisms, screen, type Prism, type Vec2, type Vec3, type View } from './iso-render'
import { centroid, cropPrism, floor, overlap, toWing, toWorld, wingBox, type Crop, type ScenePrism } from './geometry'
import {
  CROP, DUCT_MAIN, SCALE, VIEW, clashes, defs, floor2, layersSvg, pathOf, pin, shadow, sphere, storeyElev, wallStatus,
  type Drawing, type Layer, type Note, type Scene,
} from './scenes'
import { loadWukang } from './wukang'
import { isoStrings, type IsoStrings } from './strings'
import { variantStrings, type VariantStrings } from './strings-variants'
import { beat, type Story } from './stories'

export const VARIANTS = [
  'clash-void', 'clash-reroute', 'clash-layers',
  'ids-sieve', 'ids-inspector', 'ids-heatmap',
  'bcf-viewpoints', 'bcf-lifecycle', 'bcf-roundtrip',
  'flow-versions', 'flow-gate',
] as const
export type VariantId = (typeof VARIANTS)[number]
export const isVariant = (id: string): id is VariantId => (VARIANTS as readonly string[]).includes(id)

// ── small marks ──────────────────────────────────────────────────────────────

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m))

/** Rounded label with a short text (numbers, a tag): stays legible at 375 px. */
function chip(text: string, at: Vec2, tone = '', w = Math.max(34, text.length * 8.4 + 16)): string {
  return `<g class="chip ${tone}"><rect x="${f1(at[0] - w / 2)}" y="${f1(at[1] - 12)}" width="${f1(w)}" height="24" rx="12"/><text x="${f1(at[0])}" y="${f1(at[1] + 4.5)}">${text}</text></g>`
}

function check(at: Vec2, r = 11): string {
  return `<g class="chk"><circle cx="${f1(at[0])}" cy="${f1(at[1])}" r="${r}"/><path d="M${f1(at[0] - r * 0.45)} ${f1(at[1])}l${f1(r * 0.32)} ${f1(r * 0.34)}l${f1(r * 0.6)} ${f1(-r * 0.68)}"/></g>`
}

/** Polyline arrow with an open head at its last point. */
function arrow(pts: Vec2[], tone = ''): string {
  const a = pts[pts.length - 2], b = pts[pts.length - 1]
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
  const h = (s: number): Vec2 => [b[0] - 9 * Math.cos(ang + s), b[1] - 9 * Math.sin(ang + s)]
  const [h1, h2] = [h(0.5), h(-0.5)]
  return `<path class="arw ${tone}" d="${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`).join('')}M${f1(h1[0])} ${f1(h1[1])}L${f1(b[0])} ${f1(b[1])}L${f1(h2[0])} ${f1(h2[1])}"/>`
}

type Box = { x0: number; y0: number; x1: number; y1: number }
const vb = (b: Box, l: number, t: number, r: number, bo: number): [number, number, number, number] => [b.x0 - l, b.y0 - t, b.x1 - b.x0 + l + r, b.y1 - b.y0 + t + bo]
const boxOf = (r: { minX: number; minY: number; maxX: number; maxY: number }): Box => ({ x0: r.minX, y0: r.minY, x1: r.maxX, y1: r.maxY })
const grow = (b: Box, p: Vec2[]): Box => p.reduce((q, [x, y]) => ({ x0: Math.min(q.x0, x), y0: Math.min(q.y0, y), x1: Math.max(q.x1, x), y1: Math.max(q.y1, y) }), b)

const box = (x: number, y: number, w: number, d: number, z0: number, z1: number, mat: string, cls?: string): Prism => ({ pts: [[x, y], [x + w, y], [x + w, y + d], [x, y + d]], z0, z1, mat, cls })

/** Camera icon + view cone (BCF viewpoint), screen space. */
function frustum(cam3: Vec3, tgt3: Vec3, view: View, scale: number, n: number | string, w = 1.6, h = 1): { svg: string; cam: Vec2; tgt: Vec2 } {
  const dir = [tgt3[0] - cam3[0], tgt3[1] - cam3[1], tgt3[2] - cam3[2]]
  const dl = Math.hypot(dir[0], dir[1], dir[2])
  const fwd = dir.map((v) => v / dl)
  const hl = Math.hypot(fwd[0], fwd[1]) || 1
  const right = [fwd[1] / hl, -fwd[0] / hl, 0]
  const up = [right[1] * fwd[2], -right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]]
  const corner = (sx: number, sy: number): Vec3 => [tgt3[0] + right[0] * sx + up[0] * sy, tgt3[1] + right[1] * sx + up[1] * sy, tgt3[2] + right[2] * sx + up[2] * sy]
  const cs = [corner(-w, h), corner(w, h), corner(w, -h), corner(-w, -h)].map((c) => screen(c, view, scale))
  const cam = screen(cam3, view, scale), tgt = screen(tgt3, view, scale)
  const svg = `<g class="fr f${n}"><path class="frf" d="${pathOf(cs)}"/>${cs.map((c) => `<path class="frl" d="M${f1(cam[0])} ${f1(cam[1])}L${f1(c[0])} ${f1(c[1])}"/>`).join('')}<path class="frw" d="${pathOf(cs)}"/><g class="cam" transform="translate(${f1(cam[0])} ${f1(cam[1])})"><rect x="-13" y="-9" width="22" height="18" rx="3"/><path d="M9 -5L17 -9V9L9 5Z"/><circle cx="-2" cy="0" r="4.5" class="lens"/></g></g>`
  void n
  return { svg, cam, tgt }
}

const midT = -11.7 // (DUCT_MAIN.t0 + DUCT_MAIN.t1) / 2, literal: scenes.ts imports this module
const sOf = (p: Prism) => toWing(centroid(p)[0], centroid(p)[1])[0]
const cosEl = (v: View) => Math.cos((v.el * Math.PI) / 180)
/** CSS vars of a slide: from the screen offset of a world move back to rest. */
const from = (d: Vec2, o0 = 0) => `;--dx:${f1(d[0])}px;--dy:${f1(d[1])}px${o0 ? `;--o0:${o0}` : ''}`
const along = (view: View, sc: number, ds: number, dt = 0): Vec2 => { const a = screen([...toWorld(10, -11), 0] as Vec3, view, sc), b = screen([...toWorld(10 + ds, -11 + dt), 0] as Vec3, view, sc); return [b[0] - a[0], b[1] - a[1]] }

function scene(id: VariantId, t: { title: string; desc: string; kicker: string }, drawing: Drawing, notes: Note[], legend: Scene['legend'], cards: Scene['cards'] = [], story?: Story): Scene {
  return { id, title: t.title, desc: t.desc, kicker: t.kicker, drawing, notes, legend, cards, story }
}

// ── Clash: section through the ceiling void ──────────────────────────────────

function clashVoid(V: VariantStrings, S: IsoStrings): Scene {
  const id = 'isx-cv'
  const C: Crop = { s0: 9.4, s1: 12.4, t0: -13.3, t1: -10.4 }
  const view: View = { az: -62, el: 24 }
  const sc = 78
  const beam = floor({ storey: 1, crop: C, skip: [] }).filter((p) => p.el?.cls === 'beam').sort((a, b) => Math.abs(sOf(a) - 10.87) - Math.abs(sOf(b) - 10.87))[0]
  const TOL = 0.1
  const prisms: Prism[] = []
  const ceil = 6.2
  prisms.push({ ...wingBox(C.s0, C.s1, C.t0, C.t1, ceil - 0.03, ceil, 's'), cutEdges: [0, 1, 3] })
  // slab above, cut back so the void stays open to the viewer
  const slabZ0 = beam ? beam.z1 : 7.23
  prisms.push({ ...wingBox(C.s0, C.s1, -11.0, C.t1, slabZ0, slabZ0 + 0.2, 's'), cutEdges: [0, 1, 3] })
  if (beam) {
    prisms.push({ ...beam, mat: 'F', cls: 'r-hit' })
    prisms.push({ ...beam, z0: beam.z0 - TOL, z1: beam.z0, mat: 'T', cls: 'tol r-tol' })
  }
  prisms.push({ ...wingBox(C.s0, C.s1, DUCT_MAIN.t0, DUCT_MAIN.t1, DUCT_MAIN.z0, DUCT_MAIN.z1, 'd'), cutEdges: [1, 3], cls: 'r-duct' })
  prisms.push({ ...wingBox(C.s0, C.s1, -12.95, -12.82, 6.34, 6.47, 'p'), cutEdges: [1, 3], cls: 'r-pipe' })
  // hangers of the pipe and the duct
  for (const s of [9.9, 11.9]) {
    prisms.push(wingBox(s - 0.015, s + 0.015, -12.9, -12.87, 6.47, slabZ0 - 0.45, 'f'))
  }
  const r = renderPrisms(prisms, view, sc)
  const b = boxOf(r)
  const P = (s: number, t: number, z: number) => screen([...toWorld(s, t), z] as Vec3, view, sc)
  const mm = beam ? Math.round((DUCT_MAIN.z1 - beam.z0) * 1000) : 0
  const pins: string[] = []
  const bs = beam ? sOf(beam) : 10.9
  const aBeam = P(bs, -10.9, beam ? beam.z1 - 0.1 : 7)
  pins.push(pin(1, [aBeam[0] + 40, aBeam[1] - 40], aBeam, 'muted'))
  const aDuct = P(C.s0 + 0.35, DUCT_MAIN.t0, (DUCT_MAIN.z0 + DUCT_MAIN.z1) / 2)
  pins.push(pin(2, [aDuct[0] - 46, aDuct[1] - 26], aDuct, 'danger'))
  const aTol = P(bs - 0.16, -13.0, (beam ? beam.z0 : 6.78) - TOL / 2)
  pins.push(pin(3, [aTol[0] - 50, aTol[1] + 12], aTol, 'danger'))
  const aPipe = P(C.s1 - 0.4, -12.95, 6.4)
  pins.push(pin(4, [aPipe[0] + 44, aPipe[1] + 22], aPipe, 'ok'))
  const aCeil = P(C.s0 + 0.6, C.t0 + 0.3, ceil)
  pins.push(pin(5, [aCeil[0] - 70, aCeil[1] + 34], aCeil, 'muted'))
  // dimension: duct top to beam soffit, on the near face of the beam
  let dim = ''
  if (beam) {
    const A = P(bs + 0.25, DUCT_MAIN.t0, DUCT_MAIN.z1), B = P(bs + 0.25, DUCT_MAIN.t0, beam.z0)
    const xo = Math.max(A[0], B[0]) + 30
    const tick = (y: number) => `M${f1(xo - 5)} ${f1(y + 5)}L${f1(xo + 5)} ${f1(y - 5)}`
    dim = `<g class="dim"><path class="ext" d="M${f1(A[0])} ${f1(A[1])}H${f1(xo + 8)}M${f1(B[0])} ${f1(B[1])}H${f1(xo + 8)}"/><path class="r-dl" d="M${f1(xo)} ${f1(A[1])}V${f1(B[1])}${tick(A[1])}${tick(B[1])}"/><text x="${f1(xo + 12)}" y="${f1((A[1] + B[1]) / 2 + 4.5)}">${mm} mm</text></g>`
  }
  if (beam) {
    // the clearance band, outlined on the beam's visible faces
    const ring = (z: number) => beam.pts.map(([x, y]) => screen([x, y, z], view, sc))
    dim += `<path class="tolh" d="${pathOf(ring(beam.z0 - TOL))}"/>`
  }
  return scene('clash-void', { ...V.clashVoid, desc: fill(V.clashVoid.desc, { mm }) }, {
    defs: defs(id),
    body: `<g class="fc">${r.svg}</g>${dim}${pins.join('')}`,
    viewBox: vb(b, 80, 60, 110, 50),
  }, V.clashVoid.notes.map((text, i) => ({ n: i + 1, text: fill(text, { mm, tol: TOL * 1000 }), tone: (['muted', 'danger', 'danger', 'ok', 'muted'] as const)[i] })), [
    { mat: 'F', label: S.legend.clash }, { mat: 'd', label: S.legend.duct }, { mat: 'b', label: S.legend.structure }, { mat: 'k', label: S.legend.cut },
  ], [], {
    // the beam, then the duct slides in and touches it, the clearance band and the overlap are drawn, the pipe is clear
    notes: [0.4, 1.3, 3, 4.6, 5.4],
    end: 6,
    beats: [
      beat('.r-duct', 'isx-slide', 1.3, 1.2, from(along(view, sc, -1.6))),
      beat('.r-hit', 'isx-pulse', 2.5, 1.1),
      beat('.r-tol,.tolh', 'isx-in', 3, 0.6),
      beat('.dim .ext', 'isx-in', 3.5, 0.4),
      beat('.r-dl', 'isx-draw', 3.6, 0.8),
      beat('.dim text', 'isx-in', 4.2, 0.4),
      beat('.r-pipe', 'isx-rise', 4.6, 0.7),
    ],
  })
}

// ── Clash: before / after ────────────────────────────────────────────────────

function bayPrisms(C: Crop, wallsCut = 1.1) {
  const e1 = storeyElev(1)
  const struct = floor({ storey: 1, crop: C, skip: ['sanitary', 'proxy', 'light', 'covering', 'wall', 'door', 'window', 'railing', 'stair', 'duct', 'pipe'] }).filter((p) => !(p.el?.cls === 'slab' && p.z0 > e1 + 1))
  const walls = floor({ storey: 1, crop: C, skip: ['sanitary', 'proxy', 'light', 'covering', 'slab', 'beam', 'column', 'duct', 'pipe', 'railing', 'stair', 'window'], cutHeight: wallsCut })
  return { struct, walls }
}

function clashReroute(V: VariantStrings, S: IsoStrings): Scene {
  const C: Crop = { s0: 6.2, s1: 16.6, t0: -15.4, t1: -7.4 }
  const sc = 17
  const { struct, walls } = bayPrisms(C)
  const beams = struct.filter((p) => p.el?.cls === 'beam')
  const DROP = 0.5
  const ductA = wingBox(C.s0 - 0.4, C.s1 + 0.4, DUCT_MAIN.t0, DUCT_MAIN.t1, DUCT_MAIN.z0, DUCT_MAIN.z1, 'd')
  const ductB = { ...ductA, z0: DUCT_MAIN.z0 - DROP, z1: DUCT_MAIN.z1 - DROP }
  const hitBeams = beams.filter((p) => overlap(ductA, p) > 0)
  const hitKeys = new Set(hitBeams.map((p) => (p as ScenePrism).key))
  const n = hitBeams.length
  const slab = struct.filter((p) => p.el?.cls === 'slab').map((p) => p.pts)
  const mk = (after: boolean, k: number) => {
    const id = `isx-rr${k}`
    const prisms: Prism[] = [...walls, ...struct.map((p) => (!after && hitKeys.has((p as ScenePrism).key) ? { ...p, mat: 'F', cls: 'r-hit' } : p)), after ? { ...ductB, cls: 'r-duct' } : ductA]
    const r = renderPrisms(prisms, VIEW, sc)
    const marks = hitBeams.map((p) => {
      const [x, y] = toWorld(sOf(p), midT)
      return after ? '' : sphere(screen([x, y, DUCT_MAIN.z1 + 0.05], VIEW, sc), 5.5)
    }).join('')
    const endA = screen([...toWorld(C.s1 - 0.3, midT), (after ? DUCT_MAIN.z1 - DROP : DUCT_MAIN.z1)] as Vec3, VIEW, sc)
    const badge = after ? check([endA[0] + 30, endA[1] - 34]) + `<path class="ld" d="M${f1(endA[0])} ${f1(endA[1])}L${f1(endA[0] + 22)} ${f1(endA[1] - 26)}"/>` : chip(String(n), [endA[0] + 30, endA[1] - 34], 'danger') + `<path class="ld" d="M${f1(endA[0])} ${f1(endA[1])}L${f1(endA[0] + 20)} ${f1(endA[1] - 24)}"/>`
    const sh = shadow(slab, storeyElev(1) - 0.3, VIEW, sc, id, 0.3).replace(`url(#${id}-blur)`, 'url(#isx-rr-blur)')
    // after: the red markers of the before state, only while the story plays, fade into the check
    const was = screen([...toWorld(C.s1 - 0.3, midT), DUCT_MAIN.z1] as Vec3, VIEW, sc)
    const ghost = after ? `<g class="r-ghost">${hitBeams.map((p) => sphere(screen([...toWorld(sOf(p), midT), DUCT_MAIN.z1 + 0.05] as Vec3, VIEW, sc), 5.5)).join('')}${chip(String(n), [was[0] + 30, was[1] - 34], 'danger')}</g>` : ''
    return { defs: k === 0 ? `<filter id="isx-rr-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>` : '', body: `<g class="fc">${sh}${r.svg}</g><g class="marks">${marks}</g>${badge}${ghost}`, viewBox: vb(boxOf(r), 16, 56, 40, 16) } as Drawing
  }
  const T = V.clashReroute
  const mm = Math.round(DROP * 1000)
  const steps = [
    { title: fill(T.before[0], { n }), body: fill(T.before[1], { n }), drawing: mk(false, 0) },
    { title: fill(T.after[0], { n }), body: fill(T.after[1], { mm }), drawing: mk(true, 1) },
  ]
  const L1 = '.isx-flow li:nth-child(1) ', L2 = '.isx-flow li:nth-child(2) '
  const story: Story = {
    steps: [0, 3],
    end: 6,
    beats: [
      beat(L1 + '.r-hit', 'isx-pulse', 0.9, 1.1),
      ...hitBeams.map((_, i) => beat(`${L1}.marks .cl:nth-child(${i + 1})`, 'isx-pop', 0.9 + i * 0.15, 0.5)),
      beat(L1 + '.chip', 'isx-pop', 1.7, 0.5),
      beat(L2 + '.r-duct', 'isx-slide', 3.7, 1.4, from([0, -DROP * cosEl(VIEW) * sc], 1)),
      beat(L2 + '.r-ghost>*', 'isx-gone', 4.9, 0.6),
      beat(L2 + '.chk', 'isx-pop', 5.3, 0.5),
    ],
  }
  return { id: 'clash-reroute', story, title: T.title, desc: fill(T.desc, { n }), kicker: T.kicker, drawing: steps[0].drawing, notes: [], legend: [{ mat: 'F', label: S.legend.clash, count: n }, { mat: 'd', label: S.legend.duct }, { mat: 'b', label: S.legend.structure }], cards: [], steps, cols: 2 }
}

// ── Clash: disciplines exploded ──────────────────────────────────────────────

function clashLayers(V: VariantStrings, S: IsoStrings): Scene {
  const id = 'isx-cl'
  const { rest, main, mainHits, branchHits } = clashes()
  const hitKeys = new Set([...mainHits.map((h) => (h.p as ScenePrism).key), ...branchHits.map((h) => h.p.key)])
  const mark = (p: ScenePrism): Prism => (hitKeys.has(p.key) ? { ...p, mat: 'F' } : p)
  const struct = rest.filter((p) => p.el?.cls === 'beam').map(mark)
  const mep = [...rest.filter((p) => p.el?.cls === 'duct'), { ...main, key: 'duct-main' } as ScenePrism]
  const arch = floor({ storey: 1, crop: CROP, skip: ['sanitary', 'proxy', 'light', 'covering', 'beam', 'column', 'duct', 'pipe', 'railing', 'stair'], cutHeight: 2.4 }).filter((p) => ['wall', 'door', 'window', 'slab'].includes(p.el?.cls ?? '') && !(p.el?.cls === 'slab' && p.z0 > storeyElev(1) + 1)).map(mark)
  const DZ = { arch: -4.6, mep: 0, struct: 3.0 }
  const layers: Layer[] = [
    { prisms: arch, dz: DZ.arch, cls: 'l0' },
    { prisms: mep, dz: DZ.mep, cls: 'l1' },
    { prisms: struct, dz: DZ.struct, cls: 'l2' },
  ]
  const slab = arch.filter((p) => (p as ScenePrism).el?.cls === 'slab').map((p) => p.pts)
  const L = layersSvg(layers, VIEW, SCALE, (i) => (i === 0 ? shadow(slab, storeyElev(1) - 0.3, VIEW, SCALE, id, 0.3) : ''))
  const up = (dz: number) => -dz * Math.cos((VIEW.el * Math.PI) / 180) * SCALE
  const lines: string[] = []
  for (const h of mainHits) {
    const [x, y] = toWorld(sOf(h.p), midT)
    const a = screen([x, y, DUCT_MAIN.z1], VIEW, SCALE), top = screen([x, y, h.p.z1], VIEW, SCALE)
    const A: Vec2 = [a[0], a[1] + up(DZ.mep)], B: Vec2 = [top[0], top[1] + up(DZ.struct)]
    lines.push(`<g class="r-h"><path class="vl" d="M${f1(A[0])} ${f1(A[1])}L${f1(B[0])} ${f1(B[1])}"/><circle class="ring" cx="${f1(B[0])}" cy="${f1(B[1])}" r="5"/>${sphere(A, 5.5)}</g>`)
  }
  for (const h of branchHits) {
    const a = centroid(h.d), c = centroid(h.p)
    const x = (a[0] + c[0]) / 2, y = (a[1] + c[1]) / 2
    const A0 = screen([x, y, h.d.z0], VIEW, SCALE), B0 = screen([x, y, storeyElev(1) + 2.4], VIEW, SCALE)
    const A: Vec2 = [A0[0], A0[1] + up(DZ.mep)], B: Vec2 = [B0[0], B0[1] + up(DZ.arch)]
    lines.push(`<g class="r-h"><path class="vl" d="M${f1(A[0])} ${f1(A[1])}L${f1(B[0])} ${f1(B[1])}"/><circle class="ring" cx="${f1(B[0])}" cy="${f1(B[1])}" r="5"/>${sphere(A, 4.5)}</g>`)
  }
  const b = L.b
  // layer pins on the left edge of each layer
  const leftOf = (ps: Prism[], dz: number, z: number): Vec2 => {
    let best: Vec2 = [Infinity, 0]
    for (const p of ps) for (const q of p.pts) { const s = screen([q[0], q[1], z], VIEW, SCALE); if (s[0] < best[0]) best = [s[0], s[1] + up(dz)] }
    return best
  }
  const pS = leftOf(struct.filter((p) => (p as ScenePrism).el?.cls === 'beam'), DZ.struct, 7.2)
  const pM = leftOf(mep, DZ.mep, DUCT_MAIN.z1)
  const pA = leftOf(arch.filter((p) => (p as ScenePrism).el?.cls === 'wall'), DZ.arch, storeyElev(1) + 2.4)
  const pins = [pin(1, [pS[0] - 44, pS[1] - 34], pS, 'muted'), pin(2, [pM[0] - 44, pM[1] + 26], pM, 'accent'), pin(3, [pA[0] - 40, pA[1] - 10], pA, 'muted')]
  const T = V.clashLayers
  const n = mainHits.length, m = branchHits.length
  return scene('clash-layers', T, { defs: defs(id), body: `<g id="${id}-draw">${L.svg}</g><g class="marks">${lines.join('')}</g>${pins.join('')}`, viewBox: vb(b, 80, 40, 30, 30) },
    T.notes.map((text, i) => ({ n: i < 3 ? i + 1 : undefined, text: fill(text, { n, m }), tone: (['muted', 'accent', 'muted', 'danger', 'danger'] as const)[i] })),
    [{ mat: 'b', label: S.legend.structure }, { mat: 'd', label: S.legend.duct }, { mat: 'w', label: S.legend.walls }, { mat: 'F', label: S.legend.clash, count: n + m }], [], {
      // the three models pull apart, then every clash lights up through them, the duct clashes first
      notes: [1.4, 1.8, 2.2, 3, 3 + 0.3 * n],
      counts: [{ li: 4, to: n + m, t: 3, d: 0.3 * (n + m) }],
      end: 0.2,
      beats: [
        beat('.l0,.l2', 'isx-sep', 0.2, 1.4),
        ...lines.map((_, k) => beat(`.marks .r-h:nth-child(${k + 1})`, 'isx-in', 3 + 0.3 * k, 0.5)),
        ...lines.map((_, k) => beat(`.marks .r-h:nth-child(${k + 1}) .cl`, 'isx-pop', 3 + 0.3 * k, 0.5)),
      ],
    })
}

// ── IDS: two sieves ──────────────────────────────────────────────────────────

/** Element classes of floor 2 seen by the IDS scene, and its three counts. */
function idsPopulation() {
  const { rest } = floor2(undefined, ['sanitary', 'proxy', 'light', 'covering', 'duct', 'pipe'])
  const seen = new Set<number>()
  const cls: Record<string, number> = {}
  let pass = 0, fail = 0
  for (const p of rest) {
    if (!p.el || seen.has(p.el.id) || p.el.cls === 'slab') continue
    seen.add(p.el.id)
    if (p.el.cls === 'wall') { if (wallStatus(p.el) === 'fail') fail++; else pass++ } else cls[p.el.cls] = (cls[p.el.cls] ?? 0) + 1
  }
  return { pass, fail, untested: Object.values(cls).reduce((a, b) => a + b, 0), cls }
}

function idsSieve(V: VariantStrings, S: IsoStrings): Scene {
  const id = 'isx-sv'
  const view: View = { az: -62, el: 30 }
  const sc = 26
  const pop = idsPopulation()
  const P: Prism[] = []
  // world: +y runs right on screen, +x comes toward the viewer
  const belt = (y0: number, y1: number) => P.push(box(0, y0, 2.2, y1 - y0, 0, 0.08, 'c'))
  belt(-0.6, 3.4); belt(4.4, 8.4)
  const gate = (y: number, mat: string) => {
    P.push(box(-0.25, y - 0.09, 0.18, 0.18, 0, 2.3, mat), box(2.27, y - 0.09, 0.18, 0.18, 0, 2.3, mat), box(-0.25, y - 0.09, 2.7, 0.18, 2.1, 2.36, mat))
    // the mesh: three thin bars that only the right shape passes
    for (const z of [1.2, 1.6]) P.push(box(-0.07, y - 0.03, 2.34, 0.06, z, z + 0.05, mat))
  }
  gate(3.9, 'f'); gate(8.9, 'f')
  const tray = (x: number, y: number, w: number, d: number, mat: string) => {
    P.push(box(x, y, w, d, 0, 0.06, mat))
    P.push(box(x, y, w, 0.08, 0, 0.4, mat), box(x, y + d - 0.08, w, 0.08, 0, 0.4, mat), box(x, y, 0.08, d, 0, 0.4, mat), box(x + w - 0.08, y, 0.08, d, 0, 0.4, mat))
  }
  tray(3.4, 3.2, 3.0, 4.2, 'U')
  tray(-0.1, 10.0, 2.8, 4.2, 'P')
  tray(3.6, 10.0, 2.8, 4.2, 'F')
  // tokens: walls are thin plates, columns tall squares, doors and windows flat panels
  const token = (cls: string, x: number, y: number, mat: string, role?: string): Prism =>
    cls === 'wall' ? box(x, y, 0.5, 0.12, 0.08, 0.62, mat, role) : cls === 'column' ? box(x, y, 0.22, 0.22, 0.08, 0.72, mat, role) : cls === 'door' ? box(x, y, 0.36, 0.08, 0.08, 0.7, mat, role) : box(x, y, 0.44, 0.08, 0.26, 0.6, mat, role)
  const matOf: Record<string, string> = { wall: 'w', column: 'b', door: 'o', window: 'g', stair: 's', beam: 'b', railing: 'f' }
  // the pile on the first belt: a sample of every class
  const pile = ['wall', 'column', 'wall', 'door', 'window', 'wall', 'column', 'wall', 'window', 'door', 'wall', 'wall']
  pile.forEach((c, i) => P.push(token(c, 0.25 + (i % 3) * 0.66, -0.3 + Math.floor(i / 3) * 0.95, matOf[c] ?? 'f', 'r-pile')))
  // walls between the gates
  for (let i = 0; i < 4; i++) P.push(token('wall', 0.3 + (i % 2) * 0.9, 5.0 + Math.floor(i / 2) * 1.4, 'w', 'r-mid'))
  // tray contents, one token per two elements
  const rows: Record<string, number> = {}
  const fillTray = (x: number, y: number, kinds: [string, string, number][], tag: string) => {
    let k = 0
    for (const [cls, mat, n] of kinds) for (let i = 0; i < Math.ceil(n / 2); i++, k++) {
      const col = k % 4, row = Math.floor(k / 4)
      if (row > 5) return
      rows[tag] = row + 1
      P.push(token(cls, x + 0.25 + col * 0.62, y + 0.3 + row * 0.62, mat, `r-${tag}${row}`))
    }
  }
  fillTray(3.4, 3.2, Object.entries(pop.cls).sort().map(([c, n]) => [c, matOf[c] ?? 'f', n] as [string, string, number]), 'u')
  fillTray(-0.1, 10.0, [['wall', 'P', pop.pass]], 'p')
  fillTray(3.6, 10.0, [['wall', 'F', pop.fail]], 'f')
  const r = renderPrisms(P, view, sc)
  const at = (x: number, y: number, z: number) => screen([x, y, z], view, sc)
  const arrows = [
    arrow([at(2.2, 3.0, 0.3), at(3.3, 3.4, 0.6), at(4.2, 4.3, 0.5)]),
    arrow([at(1.1, 8.4, 0.3), at(1.1, 9.9, 0.45)], 'ok'),
    arrow([at(2.2, 8.6, 0.3), at(3.4, 9.6, 0.6), at(4.2, 10.4, 0.5)], 'danger'),
  ]
  const g1 = at(1.1, 3.9, 2.36), g2 = at(1.1, 8.9, 2.36)
  const tP = at(1.3, 12.1, 0.4), tF = at(6.4, 12.1, 0.4), tU = at(6.4, 5.3, 0.4)
  const pins = [
    pin(1, [g1[0], g1[1] - 46], g1, 'accent'), pin(2, [g2[0], g2[1] - 46], g2, 'accent'),
    pin(3, [tP[0] + 40, tP[1] - 36], tP, 'ok'), pin(4, [tF[0] + 40, tF[1] + 30], tF, 'danger'), pin(5, [tU[0] - 30, tU[1] + 40], tU, 'muted'),
  ]
  const chips = [chip(String(pop.pass), [tP[0] + 40, tP[1] - 8], 'ok'), chip(String(pop.fail), [tF[0] + 82, tF[1] + 30], 'danger'), chip(String(pop.untested), [tU[0] + 10, tU[1] + 40])]
  void chips
  const T = V.idsSieve
  const b = grow(boxOf(r), [[g1[0], g1[1] - 66], [g2[0], g2[1] - 66], [tF[0] + 60, tF[1] + 50], [tU[0] - 50, tU[1] + 60]])
  // story: the pile is fed through gate 1 (what the rule does not apply to drops into
  // the grey tray), the walls go on through gate 2 into pass and fail; the counters tick
  const dv = (dy: number): Vec2 => { const a = at(0, 0, 0), q = at(0, dy, 0); return [q[0] - a[0], q[1] - a[1]] }
  const landing = (tag: string, t: number) => Array.from({ length: rows[tag] ?? 0 }, (_, k) => beat(`.r-${tag}${k}`, 'isx-slide', t + k * 0.2, 0.5, ';--dy:-14px'))
  const story: Story = {
    notes: [1, 3.1, 4.1, 4.5, 1.9],
    end: 0.3,
    counts: [{ li: 1, to: pop.pass, t: 3.8, d: 1.2 }, { li: 2, to: pop.fail, t: 4, d: 1 }, { li: 3, to: pop.untested, t: 1.7, d: 1.2 }],
    beats: [
      beat('.r-pile', 'isx-feed', 1, 1.6, from(dv(1.4))),
      beat('.marks .arw:nth-child(1)', 'isx-in', 1.5, 0.5),
      ...landing('u', 1.7),
      beat('.r-mid', 'isx-feed', 3.1, 1.6, from(dv(1.6))),
      beat('.marks .arw:nth-child(2)', 'isx-in', 3.6, 0.5),
      beat('.marks .arw:nth-child(3)', 'isx-in', 3.8, 0.5),
      ...landing('p', 3.8),
      ...landing('f', 4),
    ],
  }
  return scene('ids-sieve', T, { defs: defs(id), body: `<g class="fc">${r.svg}</g><g class="marks">${arrows.join('')}</g>${pins.join('')}`, viewBox: vb(b, 20, 20, 30, 20) },
    T.notes.map((text, i) => ({ n: i + 1, text: fill(text, pop), tone: (['accent', 'accent', 'ok', 'danger', 'muted'] as const)[i] })),
    [{ mat: 'P', label: S.legend.pass, count: pop.pass }, { mat: 'F', label: S.legend.fail, count: pop.fail }, { mat: 'U', label: S.legend.untested, count: pop.untested }],
    [{ kind: 'rule', title: S.ids.rule, lines: [S.ids.applies, S.ids.requires] }], story)
}

// ── IDS: property inspector on one wall ──────────────────────────────────────

function idsInspector(V: VariantStrings, S: IsoStrings): Scene {
  const id = 'isx-pi'
  const m = loadWukang()
  const e1 = storeyElev(1)
  // a partition with a door in it, inside the scene's bay
  const doors = m.els.filter((e) => e.storey === 1 && e.cls === 'door').filter((e) => { const [s, t] = toWing(e.cx, e.cy); return s > 9 && s < 18 && t > -11 && t < -4 }).sort((a, b) => a.id - b.id)
  const door = doors[0] ?? m.els.find((e) => e.storey === 1 && e.cls === 'door')!
  const [ds, dt] = toWing(door.cx, door.cy)
  const C: Crop = { s0: ds - 2.6, s1: ds + 2.6, t0: dt - 2.2, t1: dt + 2.2 }
  const all = floor({ storey: 1, crop: C, skip: ['sanitary', 'proxy', 'light', 'covering', 'duct', 'pipe', 'beam', 'railing', 'stair'] }).filter((p) => !(p.el?.cls === 'slab' && p.z0 > e1 + 1))
  const walls = all.filter((p) => p.el?.cls === 'wall')
  const dist = (p: ScenePrism) => Math.hypot(centroid(p)[0] - door.cx, centroid(p)[1] - door.cy)
  const target = [...walls].sort((a, b) => dist(a) - dist(b))[0]
  // one element, alone on a strip of floor: the wall and the door hosted in it
  const near = (p: ScenePrism) => Math.hypot(centroid(p)[0] - centroid(target)[0], centroid(p)[1] - centroid(target)[1]) < 2.2
  const [ws, wt] = toWing(centroid(target)[0], centroid(target)[1])
  const pad = cropPrism(wingBox(ws - 2.8, ws + 2.8, wt - 1.4, wt + 1.4, e1 - 0.2, e1, 's'), C)
  const prisms: Prism[] = [...(pad ? [{ ...pad, cutEdges: [] }] : []), { ...target, mat: 'F', cutEdges: [], cls: 'r-hit' }, ...all.filter((p) => p.el?.cls === 'door' && near(p)).map((p) => ({ ...p, mat: 'U', cls: 'r-u' }))]
  const view: View = { az: -64, el: 28 }
  const sc = 58
  const slab = pad ? [pad.pts] : []
  const r = renderPrisms(prisms, view, sc)
  const sh = shadow(slab, e1 - 0.3, view, sc, id, 0.3)
  const top = (p: Prism): Vec2 => screen([centroid(p)[0], centroid(p)[1], p.z1], view, sc)
  const dp = all.find((p) => p.el?.id === door.id)
  void dp
  const pins = [pin(1, [top(target)[0] + 40, top(target)[1] - 48], top(target), 'danger')]
  const T = V.idsInspector
  return scene('ids-inspector', T, { defs: defs(id), body: `<g class="fc">${sh}${r.svg}</g>${pins.join('')}`, viewBox: vb(boxOf(r), 40, 70, 40, 30) },
    T.notes.filter((_, i) => i !== 1).map((text, i) => ({ n: i === 0 ? 1 : undefined, text, tone: 'danger' as const })),
    [{ mat: 'F', label: S.legend.fail }, { mat: 'U', label: S.legend.untested }],
    [{ kind: 'rule', title: T.card, lines: T.lines, status: { label: S.legend.fail, tone: 'danger' } }], {
      // the wall is picked, then each property row is read and gets its tick or cross; one cross fails the wall
      notes: [0.5, 1.4 + 0.8 * T.lines.length],
      rows: T.lines.map((_, i) => 1.4 + 0.8 * i),
      end: 1.4 + 0.8 * T.lines.length + 0.6,
      beats: [beat('.r-u', 'isx-in', 0.9, 0.6), beat('.isx-card .isx-st', 'isx-pop', 1.4 + 0.8 * T.lines.length, 0.5), beat('.r-hit', 'isx-pulse', 1.4 + 0.8 * T.lines.length, 1.1)],
    })
}

// ── IDS: compliance heat map of a storey ─────────────────────────────────────

const hash = (n: number) => ((n * 2654435761) >>> 0) % 1000

function idsHeatmap(V: VariantStrings, S: IsoStrings): Scene {
  const id = 'isx-hm'
  const e1 = storeyElev(1)
  const BIG: Crop = { s0: -40, s1: 31, t0: -17, t1: 23 }
  const all = floor({ storey: 1, crop: BIG, skip: ['sanitary', 'proxy', 'light', 'covering', 'duct', 'pipe', 'beam', 'railing', 'stair', 'window', 'door', 'column'], cutHeight: 0.9 }).filter((p) => !(p.el?.cls === 'slab' && p.z0 > e1 + 1))
  const walls = all.filter((p) => p.el?.cls === 'wall')
  const slabs = all.filter((p) => p.el?.cls === 'slab')
  const CELL = 7.5
  const zoneOf = (s: number, t: number) => `${Math.floor((s - BIG.s0) / CELL)}:${Math.floor((t - BIG.t0) / CELL)}`
  const zones = new Map<string, { pass: number; tot: number; i: number; j: number }>()
  for (const w of walls) {
    const [s, t] = toWing(centroid(w)[0], centroid(w)[1])
    const k = zoneOf(s, t)
    const [i, j] = k.split(':').map(Number)
    const z = zones.get(k) ?? { pass: 0, tot: 0, i, j }
    const quality = 380 + hash(i * 31 + j * 7 + 3) * 0.62
    z.tot++; if (hash(w.el!.id + 11) < quality) z.pass++
    zones.set(k, z)
  }
  const pct = (z: { pass: number; tot: number }) => Math.round((z.pass / z.tot) * 100)
  const band = (p: number) => (p >= 90 ? 'P' : p >= 60 ? 'M' : 'F')
  const tiles: Prism[] = []
  for (const [, z] of zones) {
    if (z.tot < 3) continue
    const c: Crop = { s0: BIG.s0 + z.i * CELL, s1: BIG.s0 + (z.i + 1) * CELL, t0: BIG.t0 + z.j * CELL, t1: BIG.t0 + (z.j + 1) * CELL }
    for (const sl of slabs) {
      const q = cropPrism({ ...sl, cutEdges: [] }, c)
      if (q) tiles.push({ ...q, cutEdges: [], z0: sl.z1 - 0.02, z1: sl.z1 + 0.01, mat: band(pct(z)), topOnly: true, cls: `r-z${z.i}` })
    }
  }
  const view: View = { az: -70, el: 40 }
  const sc = 7.4
  const r = renderPrisms([...slabs.map((p) => ({ ...p, mat: 'c' })), ...tiles, ...walls.map((w) => ({ ...w, mat: 'w' }))], view, sc)
  const sh = shadow(slabs.map((p) => p.pts), e1 - 0.3, view, sc, id, 0.3)
  const list = [...zones.values()].filter((z) => z.tot >= 3)
  const best = list.reduce((a, z) => (pct(z) > pct(a) ? z : a), list[0])
  const worst = list.reduce((a, z) => (pct(z) < pct(a) ? z : a), list[0])
  const centre = (z: { i: number; j: number }) => screen([...toWorld(BIG.s0 + (z.i + 0.5) * CELL, BIG.t0 + (z.j + 0.5) * CELL), e1 + 0.2] as Vec3, view, sc)
  const cb = centre(best), cw = centre(worst)
  const all2 = list.reduce((a, z) => ({ pass: a.pass + z.pass, tot: a.tot + z.tot }), { pass: 0, tot: 0 })
  const pins = [pin(1, [cb[0] + 30, cb[1] - 46], cb, 'ok'), pin(2, [cw[0] - 30, cw[1] - 46], cw, 'danger')]
  const chips = [chip(`${pct(best)}%`, [cb[0] + 30 + 40, cb[1] - 46], 'ok'), chip(`${pct(worst)}%`, [cw[0] - 30 - 40, cw[1] - 46], 'danger')]
  const T = V.idsHeatmap
  const b = grow(boxOf(r), [[cb[0] + 110, cb[1] - 70], [cw[0] - 110, cw[1] - 70]])
  const cols = [...new Set(list.map((z) => z.i))].sort((a, c) => a - c)
  const TE = 0.8 + cols.length * 0.22 + 0.4
  return scene('ids-heatmap', T, { defs: defs(id), body: `<g class="fc">${sh}${r.svg}</g>${pins.join('')}${chips.join('')}`, viewBox: vb(b, 20, 20, 20, 20) },
    T.notes.map((text, i) => ({ n: i < 2 ? i + 1 : undefined, text: fill(text, { pct: pct(best), low: pct(worst), pct2: pct(all2) }), tone: (['ok', 'danger', 'muted'] as const)[i] })),
    [{ mat: 'P', label: T.band[0] }, { mat: 'M', label: T.band[1] }, { mat: 'F', label: T.band[2] }], [], {
      // the zones fill with their colour in a sweep along the building, then the best and worst % appear
      notes: [TE, TE + 0.8, TE + 1.6],
      end: 0.6,
      beats: [...cols.map((c, k) => beat(`.r-z${c}`, 'isx-in', 0.8 + k * 0.22, 0.5)), beat('.chip.ok', 'isx-pop', TE + 0.2, 0.5), beat('.chip.danger', 'isx-pop', TE + 1, 0.5)],
    })
}

// ── BCF: three viewpoints ────────────────────────────────────────────────────

function bcfViewpoints(V: VariantStrings, S: IsoStrings): Scene {
  const id = 'isx-vp'
  const { rest, main, mainHits, branchHits } = clashes()
  const hitKeys = new Set([...mainHits.map((h) => (h.p as ScenePrism).key), ...branchHits.map((h) => h.p.key)])
  const prisms = rest.map((p) => (hitKeys.has(p.key) ? { ...p, mat: 'F' } : p))
  prisms.push({ ...main, key: 'duct-main' } as ScenePrism)
  const slab = rest.filter((p) => p.el?.cls === 'slab').map((p) => p.pts)
  const L = layersSvg([{ prisms, dz: 0, cls: 'l1' }], VIEW, SCALE, () => shadow(slab, storeyElev(1) - 0.3, VIEW, SCALE, id, 0.32))
  const onDuct = (h: { p: Prism }): Vec3 => [...toWorld(sOf(h.p), midT), 6.85] as Vec3
  const t1 = onDuct(mainHits[1] ?? mainHits[0]), t2 = onDuct(mainHits[mainHits.length - 1])
  const bh = branchHits[0]
  const t3: Vec3 = bh ? (() => { const a = centroid(bh.d), c = centroid(bh.p); return [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, bh.d.z1] as Vec3 })() : t1
  const [s1] = toWing(t1[0], t1[1]), [s3, tt3] = toWing(t3[0], t3[1])
  const cams = [
    frustum([...toWorld(s1 - 5, -2.2), 9] as Vec3, t1, VIEW, SCALE, 1),
    frustum([...toWorld(CROP.s1 + 4.5, midT + 1.2), 8.2] as Vec3, t2, VIEW, SCALE, 2, 1.2, 0.8),
    frustum([...toWorld(s3 + 1.5, tt3 + 3), 12.5] as Vec3, t3, VIEW, SCALE, 3, 1.3, 0.9),
  ]
  const tones = ['danger', 'danger', 'danger']
  const pins = cams.map((c, i) => pin(i + 1, [c.cam[0] + (i === 1 ? 34 : -36), c.cam[1] - 32], c.cam, 'accent'))
  const spheres = cams.map((c, i) => sphere(c.tgt, i === 2 ? 5 : 6.5))
  void tones
  const b = grow(L.b, cams.flatMap((c) => [[c.cam[0] - 70, c.cam[1] - 60], [c.cam[0] + 70, c.cam[1] + 20]] as Vec2[]))
  const T = V.bcfViewpoints
  // story: the cameras appear one by one and a highlight snaps to each
  const TV = [0.8, 2.6, 4.4], D = 4.6
  const pc = (t: number) => `${f1(((t - TV[0]) / D) * 100)}%`
  const xy = (c: { cam: Vec2 }) => `translate:${f1(c.cam[0])}px ${f1(c.cam[1])}px`
  const snap = `@keyframes isx-vp-snap{0%{${xy(cams[0])};opacity:0}5%{opacity:1}${pc(TV[1] - 0.1)}{${xy(cams[0])}}${pc(TV[1] + 0.25)}{${xy(cams[1])}}${pc(TV[2] - 0.1)}{${xy(cams[1])}}${pc(TV[2] + 0.25)}{${xy(cams[2])}}90%{opacity:1}100%{${xy(cams[2])};opacity:0}}`
  return scene('bcf-viewpoints', T, { defs: defs(id), body: `<g id="${id}-draw">${L.svg}</g>${cams.map((c) => c.svg).join('')}<g class="marks">${spheres.join('')}</g><g class="r-ghost"><circle class="r-snap" cx="0" cy="0" r="24"/></g>${pins.join('')}`, viewBox: vb(b, 20, 20, 20, 30) },
    T.notes.map((text, i) => ({ n: i + 1, text, tone: 'accent' as const })),
    [{ mat: 'F', label: S.legend.clash, count: mainHits.length + branchHits.length }, { mat: 'd', label: S.legend.duct }, { mat: 'b', label: S.legend.structure }], [], {
      notes: TV,
      end: 5.4,
      kf: snap,
      beats: [
        ...TV.flatMap((t, i) => [beat(`.fr.f${i + 1}`, 'isx-in', t, 0.7), beat(`.fr.f${i + 1} .cam`, 'isx-pop', t, 0.5), beat(`.marks .cl:nth-child(${i + 1})`, 'isx-pop', t + 0.5, 0.5)]),
        beat('.r-snap', 'isx-vp-snap', TV[0], D),
      ],
    })
}

// ── BCF: lifecycle ───────────────────────────────────────────────────────────

const LIFE: Crop = { s0: 8.4, s1: 13.4, t0: -14.8, t1: -8.6 }

function lifePrisms(state: 0 | 1 | 2 | 3) {
  const { struct, walls } = bayPrisms(LIFE, 1.0)
  const DROP = state >= 2 ? 0.5 : 0
  const duct = wingBox(LIFE.s0 - 0.3, LIFE.s1 + 0.3, DUCT_MAIN.t0, DUCT_MAIN.t1, DUCT_MAIN.z0 - DROP, DUCT_MAIN.z1 - DROP, 'd')
  const beam = struct.filter((p) => p.el?.cls === 'beam' && Math.abs(sOf(p) - 10.87) < 0.6)[0]
  const prisms: Prism[] = [...walls, ...struct.map((p) => (p === beam && state < 2 ? { ...p, mat: 'F', cls: 'r-hit' } : p)), { ...duct, cls: 'r-duct' }]
  const hit: Vec3 = [...toWorld(beam ? sOf(beam) : 10.87, midT), DUCT_MAIN.z1 - DROP + 0.05] as Vec3
  return { prisms, hit, slab: struct.filter((p) => p.el?.cls === 'slab').map((p) => p.pts) }
}

function bcfLifecycle(V: VariantStrings, S: IsoStrings): Scene {
  const T = V.bcfLifecycle
  const sc = 19
  const steps = T.steps.map(([title, body], i) => {
    const st = i as 0 | 1 | 2 | 3
    const { prisms, hit, slab } = lifePrisms(st)
    const r = renderPrisms(prisms, VIEW, sc)
    const id = `isx-lc${i}`
    const sh = shadow(slab, storeyElev(1) - 0.3, VIEW, sc, id, 0.3).replace(`url(#${id}-blur)`, 'url(#isx-lc-blur)')
    const h = screen(hit, VIEW, sc)
    const tag: Vec2 = [h[0] + 34, h[1] - 44]
    const lead = `<path class="ld" d="M${f1(h[0])} ${f1(h[1])}L${f1(tag[0] - 8)} ${f1(tag[1] + 10)}"/>`
    const was = screen([hit[0], hit[1], hit[2] + 0.5], VIEW, sc)
    const mark = st === 0 ? sphere(h, 6) + lead + chip('#14', tag, 'danger')
      : st === 1 ? sphere(h, 6) + lead + chip(T.tag, tag, 'accent')
        : st === 2 ? lead + chip('#14', tag, 'ok') + `<g class="r-ghost">${sphere(was, 6)}</g>`
          : lead + check(tag)
    return {
      title, body,
      drawing: { defs: i === 0 ? `<filter id="isx-lc-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>` : '', body: `<g class="fc">${sh}${r.svg}</g>${mark}`, viewBox: vb(boxOf(r), 14, 70, 24, 14) } as Drawing,
    }
  })
  // story: the same issue, step after step; at "fixed" the duct drops and the red marker goes
  const TL = [0, 1.8, 3.6, 5.4]
  const li = (i: number) => `.isx-flow li:nth-child(${i + 1}) `
  const story: Story = {
    steps: TL,
    end: 6.4,
    beats: [
      ...TL.flatMap((t, i) => [beat(li(i) + '.cl', 'isx-pop', t + 0.5, 0.5), beat(li(i) + '.chip', 'isx-pop', t + 0.8, 0.5), beat(li(i) + '.chk', 'isx-pop', t + 0.8, 0.5)]),
      beat(li(0) + '.r-hit', 'isx-pulse', 0.5, 1.1),
      beat(li(2) + '.r-duct', 'isx-slide', TL[2] + 0.3, 1.2, from([0, -0.5 * cosEl(VIEW) * sc], 1)),
      beat(li(2) + '.r-ghost>*', 'isx-gone', TL[2] + 0.9, 0.6),
    ],
  }
  return { id: 'bcf-lifecycle', story, title: T.title, desc: T.desc, kicker: T.kicker, drawing: steps[0].drawing, notes: [], legend: [{ mat: 'F', label: S.legend.clash }, { mat: 'd', label: S.legend.duct }, { mat: 'b', label: S.legend.structure }], cards: [], steps, cols: 4 }
}

// ── BCF: round trip between two programs ─────────────────────────────────────

function bcfRoundtrip(V: VariantStrings, S: IsoStrings): Scene {
  const id = 'isx-rt'
  const W = 380, H = 280, GAP = 150
  const { prisms, hit } = lifePrisms(0)
  const win = (x: number, view: View, withCam: boolean) => {
    const r0 = renderPrisms(prisms, view, 1)
    const k = Math.min((W - 40) / (r0.maxX - r0.minX), (H - 70) / (r0.maxY - r0.minY))
    const r = renderPrisms(prisms, view, k)
    const ox = x + W / 2 - (r.minX + r.maxX) / 2, oy = 34 + (H - 34) / 2 - (r.minY + r.maxY) / 2 + 6
    const h = screen(hit, view, k)
    let cam = ''
    if (withCam) {
      const [hs] = toWing(hit[0], hit[1])
      cam = frustum([...toWorld(hs - 2.2, -9.6), 7.9] as Vec3, hit, view, k, '', 0.6, 0.4).svg
    }
    const frame = `<rect class="win" x="${x}" y="0" width="${W}" height="${H}" rx="10"/><path class="wbar" d="M${x + 10} 0h${W - 20}a10 10 0 0 1 10 10v18h-${W}v-18a10 10 0 0 1 10-10z"/>${[0, 1, 2].map((i) => `<circle class="wdot" cx="${x + 18 + i * 14}" cy="14" r="4"/>`).join('')}`
    return { svg: `${frame}<g transform="translate(${f1(ox)} ${f1(oy)})"><g class="fc">${r.svg}</g>${cam}${sphere(h, 6)}</g>`, at: [h[0] + ox, h[1] + oy] as Vec2 }
  }
  const A = win(0, VIEW, true)
  const B = win(W + GAP, { az: 24, el: 30 }, false)
  const x0 = W + 14, x1 = W + GAP - 14
  const top = arrow([[x0, 92], [x1, 92]], 'accent') + chip('.bcf', [(x0 + x1) / 2, 92], 'accent', 56)
  const bot = arrow([[x1, 196], [x0, 196]], 'ok') + check([(x0 + x1) / 2, 196], 12)
  // the travelling issue: out to team B as a .bcf, back to team A fixed (only while the story plays)
  const ghost = `<g class="r-ghost"><g class="r-go">${chip('.bcf', [(x0 + x1) / 2, 92], 'accent', 56)}</g><g class="r-back">${check([(x0 + x1) / 2, 196], 12)}</g></g>`
  const half = (W + GAP) / 2
  const kf = `@keyframes isx-rt-go{0%{translate:${-half}px 0;opacity:0}12%,88%{opacity:1}100%{translate:${half}px 0;opacity:0}}@keyframes isx-rt-back{0%{translate:${half}px 0;opacity:0}12%,88%{opacity:1}100%{translate:${-half}px 0;opacity:0}}`
  const pins = [pin(1, [40, H + 34], [60, H - 6], 'accent'), pin(2, [(x0 + x1) / 2, 50], [(x0 + x1) / 2, 78], 'accent'), pin(3, [W + GAP + W - 40, H + 34], [W + GAP + W - 60, H - 6], 'accent'), pin(4, [(x0 + x1) / 2, 240], [(x0 + x1) / 2, 210], 'ok')]
  const T = V.bcfRoundtrip
  return scene('bcf-roundtrip', T, { defs: defs(id), body: `${A.svg}<g class="r-b">${B.svg}</g>${top}${bot}${ghost}${pins.join('')}`, viewBox: [-14, -14, W * 2 + GAP + 28, H + 70] },
    T.notes.map((text, i) => ({ n: i + 1, text, tone: (['accent', 'accent', 'accent', 'ok'] as const)[i] })),
    [{ mat: 'F', label: S.legend.clash }, { mat: 'd', label: S.legend.duct }, { mat: 'b', label: S.legend.structure }], [], {
      notes: [0.5, 1.5, 3.1, 4.4],
      end: 6.2,
      kf,
      beats: [
        beat('.fr', 'isx-in', 0.6, 0.7),
        beat('.arw.accent', 'isx-in', 1.3, 0.5),
        beat('.r-go', 'isx-rt-go', 1.5, 1.6),
        beat('.chip.accent', 'isx-pop', 2.4, 0.5),
        beat('.r-b', 'isx-in', 2.9, 0.7),
        beat('.arw.ok', 'isx-in', 4.2, 0.5),
        beat('.r-back', 'isx-rt-back', 4.4, 1.6),
        beat('.chk', 'isx-pop', 5.3, 0.5),
      ],
    })
}

// ── Delivery: versions stacked ───────────────────────────────────────────────

const MINI: Crop = { s0: 6.2, s1: 18.0, t0: -15.4, t1: -1.6 }

function miniWalls(cut = 1.0) {
  const walls = floor({ storey: 1, crop: MINI, skip: ['sanitary', 'proxy', 'light', 'covering', 'duct', 'pipe', 'beam', 'railing', 'window', 'door', 'stair'], cutHeight: cut }).filter((p) => !(p.el?.cls === 'slab' && p.z0 > storeyElev(1) + 1))
  const ws = walls.filter((p) => p.el?.cls === 'wall')
  const sorted = [...ws].sort((a, b) => hash(a.el!.id) - hash(b.el!.id))
  return { walls, sorted }
}

function flowVersions(V: VariantStrings, S: IsoStrings): Scene {
  const id = 'isx-fv'
  const sc = 15
  const view: View = { az: VIEW.az, el: 30 }
  const { walls, sorted } = miniWalls(0.9)
  const fr = [0.5, 0.24, 0.07, 0]
  const scores = fr.map((f) => Math.round(100 - f * 70))
  const DZ = 3.4
  const layers: Layer[] = fr.map((f, i) => {
    const fail = new Set(sorted.slice(0, Math.round(sorted.length * f)).map((p) => p.key))
    return { prisms: walls.map((p) => ({ ...p, mat: p.el?.cls === 'slab' ? 's' : fail.has(p.key) ? 'F' : 'P' })), dz: i * DZ, cls: `v${i}` }
  })
  const slab = walls.filter((p) => p.el?.cls === 'slab').map((p) => p.pts)
  const L = layersSvg(layers, view, sc, () => shadow(slab, storeyElev(1) - 0.3, view, sc, id, 0.26))
  const up = (dz: number) => -dz * Math.cos((view.el * Math.PI) / 180) * sc
  // right-most and left-most corners of the slab, per layer
  let R: Vec2 = [-Infinity, 0], Lf: Vec2 = [Infinity, 0]
  for (const p of slab) for (const q of p) { const s = screen([q[0], q[1], storeyElev(1)], view, sc); if (s[0] > R[0]) R = s; if (s[0] < Lf[0]) Lf = s }
  const marks = fr.map((_, i) => {
    const r: Vec2 = [R[0], R[1] + up(i * DZ)], l: Vec2 = [Lf[0], Lf[1] + up(i * DZ)]
    const tone = i === 3 ? 'ok' : i === 0 ? 'danger' : 'warn'
    return `<g class="r-v${i}"><path class="ld" d="M${f1(r[0] + 6)} ${f1(r[1])}H${f1(r[0] + 34)}"/>${chip(`v${i + 1} · ${scores[i]}`, [r[0] + 78, r[1]], tone, 88)}${i === 3 ? check([r[0] + 140, r[1]], 11) : ''}${pin(i + 1, [l[0] - 34, l[1] - 4], l, tone === 'warn' ? 'muted' : tone)}</g>`
  })
  const b = grow(L.b, [[R[0] + 160, R[1]], [Lf[0] - 60, Lf[1]]])
  const T = V.flowVersions
  const v: Record<string, number> = { s1: scores[0], s2: scores[1], s3: scores[2], s4: scores[3] }
  return scene('flow-versions', T, { defs: defs(id), body: `<g id="${id}-draw">${L.svg}</g>${marks.join('')}`, viewBox: vb(b, 20, 30, 20, 30) },
    T.notes.map((text, i) => ({ n: i + 1, text: fill(text, v), tone: (['danger', 'muted', 'muted', 'ok'] as const)[i] })),
    [{ mat: 'P', label: S.legend.pass }, { mat: 'F', label: S.legend.fail }], [], {
      // each version lands on the stack, fewer red walls each time, its score beside it
      notes: [0.9, 2.2, 3.5, 4.8],
      end: 6,
      beats: [
        ...fr.flatMap((_, i) => [beat(`.v${i}`, 'isx-slide', 0.4 + i * 1.3, 0.9, ';--dy:-28px'), beat(`.r-v${i}`, 'isx-in', 0.9 + i * 1.3, 0.5), beat(`.r-v${i} .chip`, 'isx-pop', 0.9 + i * 1.3, 0.5)]),
        beat('.chk', 'isx-pop', 5.3, 0.5),
      ],
    })
}

// ── Delivery: the acceptance gate ────────────────────────────────────────────

function flowGate(V: VariantStrings, S: IsoStrings): Scene {
  const id = 'isx-fg'
  const view: View = { az: -66, el: 32 }
  const sc = 30
  const { walls, sorted } = miniWalls(1.2)
  const failSet = new Set(sorted.slice(0, 5).map((p) => p.key))
  const K = 0.3
  const e1 = storeyElev(1)
  // the real floor, shrunk and placed on a pad: wing frame → pad frame
  const place = (ox: number, oy: number, mat: (p: ScenePrism) => string): Prism[] => walls.map((p) => ({
    ...p,
    pts: p.pts.map(([x, y]) => { const [s, t] = toWing(x, y); return [ox + (t - MINI.t0) * K, oy + (s - MINI.s0) * K] as Vec2 }),
    z0: (p.z0 - e1) * K + 0.1, z1: (p.z1 - e1) * K + 0.1 + (p.el?.cls === 'slab' ? 0.02 : 0), mat: mat(p), cutEdges: [],
  }))
  const P: Prism[] = []
  const pads = renderPrisms([box(-0.6, 0.4, 11.4, 5.6, 0, 0.1, 'c'), box(-0.6, 8.6, 11.4, 6.0, 0, 0.1, 'c')], view, sc)
  P.push(...place(0.2, 1.4, (p) => (p.el?.cls === 'slab' ? 's' : failSet.has(p.key) ? 'F' : 'P')).map((p) => (p.mat === 'F' ? { ...p, cls: 'r-f' } : p)))
  P.push(...place(5.8, 9.6, (p) => (p.el?.cls === 'slab' ? 's' : 'P')).map((p) => ({ ...p, cls: 'r-c' })))
  const post = (x: number, y: number) => box(x, y, 0.22, 0.22, 0, 1.7, 'f')
  P.push(post(-0.3, 7.0), post(4.6, 7.0), post(5.4, 7.0), post(10.3, 7.0))
  P.push(box(-0.1, 7.04, 4.7, 0.14, 1.0, 1.22, 'F', 'r-bar'))
  P.push(box(5.5, 7.04, 0.14, 0.14, 1.0, 5.4, 'P', 'r-pole'))
  const r0 = renderPrisms(P, view, sc)
  const r = { ...r0, svg: pads.svg + r0.svg, minX: Math.min(r0.minX, pads.minX), minY: Math.min(r0.minY, pads.minY), maxX: Math.max(r0.maxX, pads.maxX), maxY: Math.max(r0.maxY, pads.maxY) }
  const at = (x: number, y: number, z: number) => screen([x, y, z], view, sc)
  const arrows = [arrow([at(2.3, 5.9, 0.4), at(2.3, 6.8, 0.4)], 'danger'), arrow([at(8.0, 5.2, 0.4), at(8.0, 9.2, 0.4)], 'ok')]
  const g1 = at(2.3, 7.1, 1.22), g2 = at(5.57, 7.1, 5.4), c1 = at(2.3, 0.9, 0.1), c2 = at(8.0, 14.4, 0.1)
  const pins = [pin(1, [c1[0] - 30, c1[1] + 40], c1, 'muted'), pin(2, [g1[0] - 20, g1[1] - 44], g1, 'danger'), pin(3, [g2[0] + 34, g2[1] - 20], g2, 'ok'), pin(4, [c2[0] + 30, c2[1] + 36], c2, 'ok')]
  const b = grow(boxOf(r), [[c1[0] - 60, c1[1] + 60], [c2[0] + 60, c2[1] + 56], [g1[0], g1[1] - 64]])
  const T = V.flowGate
  return scene('flow-gate', T, { defs: defs(id), body: `<g class="fc">${r.svg}</g><g class="marks">${arrows.join('')}${check([g2[0] + 34, g2[1] + 18], 10)}</g>${pins.join('')}`, viewBox: vb(b, 20, 20, 20, 20) },
    T.notes.map((text, i) => ({ n: i + 1, text: fill(text, { fail: failSet.size }), tone: (['muted', 'danger', 'ok', 'ok'] as const)[i] })),
    [{ mat: 'P', label: S.legend.pass }, { mat: 'F', label: S.legend.fail }], [], {
      // the contractor's model with red walls is stopped at the closed barrier; the gate
      // lifts only for the green model, which reaches the client
      notes: [0.4, 1.8, 3.4, 4.8],
      end: 6,
      beats: [
        beat('.r-f', 'isx-pulse', 1, 1.1),
        beat('.marks .arw:nth-child(1)', 'isx-in', 1.8, 0.5),
        beat('.r-bar', 'isx-pulse', 2.2, 1.1),
        beat('.r-pole', 'isx-slide', 3.4, 1.1, ';--dy:46px'),
        beat('.marks .chk', 'isx-pop', 4.2, 0.5),
        beat('.marks .arw:nth-child(2)', 'isx-in', 4.5, 0.5),
        beat('.r-c', 'isx-rise', 4.8, 0.9),
      ],
    })
}

export function buildVariant(id: VariantId, lang = 'en'): Scene {
  const V = variantStrings(lang), S = isoStrings(lang)
  switch (id) {
    case 'clash-void': return clashVoid(V, S)
    case 'clash-reroute': return clashReroute(V, S)
    case 'clash-layers': return clashLayers(V, S)
    case 'ids-sieve': return idsSieve(V, S)
    case 'ids-inspector': return idsInspector(V, S)
    case 'ids-heatmap': return idsHeatmap(V, S)
    case 'bcf-viewpoints': return bcfViewpoints(V, S)
    case 'bcf-lifecycle': return bcfLifecycle(V, S)
    case 'bcf-roundtrip': return bcfRoundtrip(V, S)
    case 'flow-versions': return flowVersions(V, S)
    case 'flow-gate': return flowGate(V, S)
  }
}
