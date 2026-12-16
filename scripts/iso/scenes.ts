// The four explainer scenes (clash, IDS, BCF, delivery workflow), drawn from the
// Wukang Mansion geometry with the pure renderer in iso-render.ts.
//
// Each scene returns the drawing (an <svg> with numbered markers only, so it
// reads at 375 px) and the notes as data; figure.ts lays them out as an HTML
// <figure> for the landings or as one self-contained .svg file.

import { f1, project, renderPrisms, screen, type Prism, type Vec2, type Vec3, type View } from './iso-render'
import { centroid, floor, overlap, toWing, toWorld, wingBox, type Crop, type ScenePrism } from './geometry'
import { loadWukang, type Element } from './wukang'
import { isoStrings, type IsoStrings } from './strings'
import { buildVariant, isVariant, type VariantId } from './variants'
import { beat, type Story } from './stories'

export type BaseSceneId = 'clash' | 'ids' | 'bcf' | 'flow'
export type SceneId = BaseSceneId | VariantId

export interface Note { n?: number; text: string; tone?: 'ok' | 'danger' | 'accent' | 'muted' }
export interface LegendItem { mat: string; label: string; count?: number }
export interface Card { kind: 'rule' | 'issue'; n?: number; title: string; lines: string[]; status?: { label: string; tone: 'ok' | 'danger' | 'accent' } ; thumb?: string }

export interface Drawing {
  /** Inner SVG markup (no <svg> wrapper), in viewBox units. */
  body: string
  /** <defs> content (clip paths, filters). */
  defs: string
  viewBox: [number, number, number, number]
}

export interface Scene {
  id: SceneId
  title: string
  desc: string
  kicker: string
  drawing: Drawing
  notes: Note[]
  legend: LegendItem[]
  cards: Card[]
  /** Workflow only: one mini drawing per step. */
  steps?: { title: string; body: string; drawing: Drawing; counts?: { pass: number; fail: number; untested: number }; badge?: string }[]
  /** Columns of the steps strip (default 4). */
  cols?: number
  /** The animated story of the figure (stories.ts). */
  story?: Story
}

export const VIEW: View = { az: -78, el: 33 }
export const SCALE = 24

// The bay of the main wing used by every scene: three structural bays between
// gridlines, façade to corridor, cut on both ends and on the courtyard side.
export const CROP: Crop = { s0: 6.2, s1: 21.6, t0: -15.4, t1: -1.6 }

const lift = (dz: number) => -dz * Math.cos((VIEW.el * Math.PI) / 180) * SCALE

export interface Layer { prisms: Prism[]; dz: number; cls?: string; topOnly?: boolean }

function bounds(list: { minX: number; minY: number; maxX: number; maxY: number; dy: number }[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const b of list) { x0 = Math.min(x0, b.minX); x1 = Math.max(x1, b.maxX); y0 = Math.min(y0, b.minY + b.dy); y1 = Math.max(y1, b.maxY + b.dy) }
  return { x0, y0, x1, y1 }
}

export const pathOf = (pts: Vec2[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`).join('') + 'Z'

/** Soft contact shadow of plan polygons dropped on height z, in screen space. */
export function shadow(polys: Vec2[][], z: number, view: View, scale: number, id: string, opacity = 0.28): string {
  const d = polys.map((p) => pathOf(p.map(([x, y]) => screen([x + 0.25, y - 0.35, z], view, scale)))).join('')
  return `<path class="sh" d="${d}" filter="url(#${id}-blur)" opacity="${opacity}"/>`
}

export function layersSvg(layers: Layer[], view: View, scale: number, extra?: (i: number) => string) {
  const parts: string[] = []
  const bs: { minX: number; minY: number; maxX: number; maxY: number; dy: number }[] = []
  let faces = 0
  layers.forEach((l, i) => {
    const r = renderPrisms(l.topOnly ? l.prisms.map((p) => ({ ...p, topOnly: true })) : l.prisms, view, scale)
    faces += r.faces
    const dy = -l.dz * Math.cos((view.el * Math.PI) / 180) * scale
    bs.push({ ...r, dy })
    parts.push(`<g class="fc lift ${l.cls ?? ''}" style="--y:${f1(-dy)}px" transform="translate(0 ${f1(dy)})">${extra?.(i) ?? ''}${r.svg}</g>`)
  })
  return { svg: parts.join(''), b: bounds(bs), faces }
}

export function defs(id: string): string {
  return `<filter id="${id}-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>`
}

/** Numbered pin with a leader to an anchor (screen coordinates). */
export function pin(n: number | string, at: Vec2, to: Vec2, tone = 'accent'): string {
  return `<g class="pin ${tone} n${n}"><path class="ld" d="M${f1(to[0])} ${f1(to[1])}L${f1(at[0])} ${f1(at[1])}"/><circle class="dot" cx="${f1(to[0])}" cy="${f1(to[1])}" r="3.5"/><circle class="bub" cx="${f1(at[0])}" cy="${f1(at[1])}" r="15"/><text x="${f1(at[0])}" y="${f1(at[1] + 5.5)}">${n}</text></g>`
}

/** Clash sphere: flat disc, darker rim, a lit cap. Reads as a ball without a gradient. */
export function sphere(at: Vec2, r = 7, role = ''): string {
  return `<g class="cl${role ? ' ' + role : ''}"><circle cx="${f1(at[0])}" cy="${f1(at[1])}" r="${r + 3}" class="clh"/><circle cx="${f1(at[0])}" cy="${f1(at[1])}" r="${r}" class="clb"/><circle cx="${f1(at[0] - r * 0.32)}" cy="${f1(at[1] - r * 0.32)}" r="${f1(r * 0.38)}" class="clc"/></g>`
}

export function storeyElev(i: number) { return loadWukang().storeys[i].elev }

/** Floor 2 (storey 1) of the crop, the ceiling slab split off. */
export function floor2(mat?: (e: Element) => string | undefined, skip: string[] = ['sanitary', 'proxy', 'light', 'covering']) {
  const all = floor({ storey: 1, crop: CROP, skip, mat })
  const ceiling = all.filter((p) => p.el?.cls === 'slab' && p.z0 > storeyElev(1) + 1)
  const rest = all.filter((p) => !ceiling.includes(p))
  return { rest, ceiling }
}

// ── (a) Clash ────────────────────────────────────────────────────────────────

/** The proposed supply duct of the scene: along the wing, under the beams. */
export const DUCT_MAIN = { t0: -12.05, t1: -11.35, z0: 6.55, z1: 6.95 }

export function clashes() {
  const { rest } = floor2()
  const main = wingBox(CROP.s0 - 1, CROP.s1 + 1, DUCT_MAIN.t0, DUCT_MAIN.t1, DUCT_MAIN.z0, DUCT_MAIN.z1, 'd')
  const mainHits = rest
    .filter((p) => p.el?.cls === 'beam')
    .map((p) => ({ p, mm: Math.round(overlap(main, p) * 1000) }))
    .filter((h) => h.mm > 0)
    .sort((a, b) => toWing(...centroid(a.p).slice(0, 2) as Vec2)[0] - toWing(...centroid(b.p).slice(0, 2) as Vec2)[0])
  const branches = rest.filter((p) => p.el?.cls === 'duct')
  const branchHits: { p: ScenePrism; d: ScenePrism; mm: number }[] = []
  for (const d of branches) for (const p of rest) {
    if (p.el?.cls !== 'wall' && p.el?.cls !== 'beam' && p.el?.cls !== 'column') continue
    const mm = Math.round(overlap(d, p) * 1000)
    if (mm > 0) branchHits.push({ p, d, mm })
  }
  return { rest, main, mainHits, branchHits }
}

function clashScene(S: IsoStrings): Scene {
  const id = 'isx-clash'
  const { rest, main, mainHits, branchHits } = clashes()
  const hitKeys = new Set(mainHits.map((h) => (h.p as ScenePrism).key))
  const branchKeys = new Set(branchHits.map((h) => h.p.key))
  const f2 = rest.map((p) => (hitKeys.has(p.key) || branchKeys.has(p.key) ? { ...p, mat: 'F', cls: 'r-hit' } : p))
  f2.push({ ...main, key: 'duct-main', cls: 'r-duct' } as ScenePrism)
  const below = floor({ storey: 0, crop: CROP, skip: ['sanitary', 'proxy', 'light', 'covering', 'window', 'door', 'railing'], cutHeight: 1.1, mat: (e) => (e.cls === 'slab' ? 'c' : e.cls === 'column' ? 'b' : 'c') })
  const DZ_BELOW = -3.2, DZ_ABOVE = 3.4
  const e0 = storeyElev(0), e1 = storeyElev(1)
  const slab2 = rest.filter((p) => p.el?.cls === 'slab').map((p) => p.pts)
  const layers: Layer[] = [
    { prisms: below, dz: DZ_BELOW, cls: 'l0' },
    { prisms: f2, dz: 0, cls: 'l1' },
  ]
  const shadows = (i: number) =>
    i === 0 ? shadow(below.filter((p) => p.mat === 'c' && (p as ScenePrism).el?.cls === 'slab').map((p) => p.pts), e0 - 0.2, VIEW, SCALE, id, 0.35) + shadow(slab2, e0 + 0.05 - (DZ_BELOW), VIEW, SCALE, id, 0.0)
      : i === 1 ? shadow(slab2, e1 - 0.25, VIEW, SCALE, id, 0.32) : ''
  const L = layersSvg(layers, VIEW, SCALE, shadows)

  // markers on floor 2 (dz 0)
  const marks: string[] = []
  const hitPts: Vec2[] = mainHits.map((h) => {
    const [cx, cy] = centroid(h.p)
    const [s] = toWing(cx, cy)
    const [x, y] = toWorld(s, (DUCT_MAIN.t0 + DUCT_MAIN.t1) / 2)
    return screen([x, y, DUCT_MAIN.z1 + 0.05], VIEW, SCALE)
  })
  hitPts.forEach((p) => marks.push(sphere(p, 6.5)))
  const branchPts: Vec2[] = branchHits.map((h) => {
    const a = centroid(h.d), b = centroid(h.p)
    // the contact point lies between both centroids, on the duct
    const k = 0.5
    return screen([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, h.d.z1 + 0.05], VIEW, SCALE)
  })
  branchPts.forEach((p) => marks.push(sphere(p, 5)))

  const b = L.b
  const pins: string[] = []
  const deepest = mainHits.reduce((m, h) => Math.max(m, h.mm), 0)
  const near = (at: Vec2, dx: number, dy: number): Vec2 => [at[0] + dx, at[1] + dy]
  // 1 structure (the column nearest the viewer), 2 the duct, 3 the clash group, 4 section cut
  const cols = rest.filter((p) => p.el?.cls === 'column').map((p) => { const c = centroid(p); return screen([c[0], c[1], p.z1], VIEW, SCALE) })
  const col = cols.sort((u, v) => v[1] - u[1])[0]
  if (col) pins.push(pin(1, near(col, -34, -36), col))
  {
    const [x, y] = toWorld(CROP.s1 - 0.6, (DUCT_MAIN.t0 + DUCT_MAIN.t1) / 2)
    const at = screen([x, y, DUCT_MAIN.z1], VIEW, SCALE)
    pins.push(pin(2, near(at, 34, -34), at))
  }
  const mid = hitPts[Math.floor(hitPts.length / 2)] ?? [0, 0]
  pins.push(pin(3, near(mid, 0, -50), mid, 'danger'))
  {
    const [x, y] = toWorld(CROP.s0, CROP.t0 + 0.6)
    const at = screen([x, y, e1 - 0.1], VIEW, SCALE)
    pins.push(pin(4, near(at, -34, 30), at, 'muted'))
  }

  // zoom on the clash nearest the viewer, clear of callout 4
  const zi = hitPts.reduce((best, p, i) => (p[1] > hitPts[best][1] ? i : best), 0)
  const zp: Vec2 = hitPts[zi] ? [hitPts[zi][0], hitPts[zi][1] + 6] : mid
  const ZR = 104, ZK = 4.2
  const zc: Vec2 = [b.x1 - ZR + 6, b.y1 - ZR + 24]
  const hp = mainHits[zi]?.p
  let dim = ''
  if (hp) {
    const [cx, cy] = centroid(hp)
    const [s] = toWing(cx, cy)
    const [x, y] = toWorld(s + 0.2, DUCT_MAIN.t0)
    const top = screen([x, y, DUCT_MAIN.z1], VIEW, SCALE), soffit = screen([x, y, hp.z0], VIEW, SCALE)
    const map = (p: Vec2): Vec2 => [zc[0] + (p[0] - zp[0]) * ZK, zc[1] + (p[1] - zp[1]) * ZK]
    const A = map(top), B = map(soffit)
    const xo = A[0] + 34 // inside the lens, right of the crossing
    const tick = (y: number) => `M${f1(xo - 5)} ${f1(y + 5)}L${f1(xo + 5)} ${f1(y - 5)}`
    dim = `<g class="dim"><path class="ext" d="M${f1(A[0])} ${f1(A[1])}H${f1(xo + 8)}M${f1(B[0])} ${f1(B[1])}H${f1(xo + 8)}"/><path class="r-dl" d="M${f1(xo)} ${f1(A[1])}V${f1(B[1])}${tick(A[1])}${tick(B[1])}"/><text x="${f1(xo + 12)}" y="${f1((A[1] + B[1]) / 2 + 4.5)}">${deepest} mm</text></g>`
  }
  const zoomPrisms = f2.filter((p) => { const c = centroid(p); const h = hp ? centroid(hp) : c; return p.key === 'duct-main' || (p.el?.cls !== 'wall' && p.el?.cls !== 'window' && p.el?.cls !== 'door' && Math.hypot(c[0] - h[0], c[1] - h[1]) < 3) })
  const zr = renderPrisms(zoomPrisms, VIEW, SCALE * ZK)
  const zoomFaces = `<g class="fc" transform="translate(${f1(zc[0] - zp[0] * ZK)} ${f1(zc[1] - zp[1] * ZK)})">${zr.svg}</g>`
  const zoom = `<g class="zoom"><path class="ld" d="M${f1(zp[0] + 8)} ${f1(zp[1] + 6)}L${f1(zc[0] - ZR * 0.7)} ${f1(zc[1] - ZR * 0.7)}"/><circle class="zbg" cx="${f1(zc[0])}" cy="${f1(zc[1])}" r="${ZR}"/><g clip-path="url(#${id}-zc)">${zoomFaces}</g><circle class="zr" cx="${f1(zc[0])}" cy="${f1(zc[1])}" r="${ZR}"/>${dim}<text class="zcap" x="${f1(zc[0])}" y="${f1(zc[1] + ZR + 20)}">${S.clash.zoom.replace('{mm}', String(deepest))}</text></g>`
  const pad = 24
  const x0 = b.x0 - pad - 40, y0 = b.y0 - pad - 30, x1 = b.x1 + pad, y1 = b.y1 + pad + 40
  // story: the duct slides in along the wing, the contacts flash, the separate
  // clashes merge into group 3, the lens measures the deepest one, then the branches
  const slide = (() => { const [ax, ay] = toWorld(CROP.s0, (DUCT_MAIN.t0 + DUCT_MAIN.t1) / 2), [bx, by] = toWorld(CROP.s0 - 5, (DUCT_MAIN.t0 + DUCT_MAIN.t1) / 2); const A = screen([ax, ay, 0], VIEW, SCALE), B = screen([bx, by, 0], VIEW, SCALE); return `;--dx:${f1(B[0] - A[0])}px;--dy:${f1(B[1] - A[1])}px` })()
  const bub = near(mid, 0, -50)
  const ghost = `<g class="r-ghost">${hitPts.map((p) => `<circle class="r-fl" cx="${f1(p[0])}" cy="${f1(p[1])}" r="9"/>`).join('')}${hitPts.map((p) => `<path class="ld r-mg" d="M${f1(p[0])} ${f1(p[1])}L${f1(bub[0])} ${f1(bub[1])}"/>`).join('')}</g>`
  const T0 = 2.3
  const story: Story = {
    notes: [0.4, 1.3, 3.6, 6.6, 5.6],
    end: 7.2,
    beats: [
      beat('.r-duct', 'isx-slide', 1.3, 1.2, slide),
      beat('.r-hit', 'isx-pulse', T0, 1.1),
      ...hitPts.flatMap((_, i) => [beat(`.marks .cl:nth-child(${i + 1})`, 'isx-pop', T0 + i * 0.15, 0.5), beat(`.r-ghost circle:nth-of-type(${i + 1})`, 'isx-ring', T0 + i * 0.15, 1)]),
      beat('.r-mg', 'isx-flick', 3.1, 1.1),
      beat('.zoom', 'isx-in', 4.4, 0.7),
      beat('.r-dl', 'isx-draw', 4.9, 0.8),
      beat('.dim text', 'isx-in', 5.5, 0.4),
      ...branchPts.map((_, j) => beat(`.marks .cl:nth-child(${hitPts.length + j + 1})`, 'isx-pop', 5.6 + j * 0.15, 0.5)),
    ],
  }
  return {
    id: 'clash',
    story,
    title: S.clash.title,
    desc: S.clash.desc.replace('{n}', String(mainHits.length)),
    kicker: S.clash.kicker,
    drawing: {
      defs: defs(id) + `<clipPath id="${id}-zc"><circle cx="${f1(zc[0])}" cy="${f1(zc[1])}" r="${ZR}"/></clipPath>`,
      body: `<g id="${id}-draw">${L.svg}<g class="marks">${marks.join('')}</g>${ghost}</g>${pins.join('')}${zoom}`,
      viewBox: [x0, y0, x1 - x0, y1 - y0],
    },
    notes: [
      { n: 1, text: S.legend.structure + ' — ' + S.clash.notes[0], tone: 'muted' },
      { n: 2, text: S.legend.duct, tone: 'accent' },
      { n: 3, text: S.clash.group1.replace('{n}', String(mainHits.length)) + '. ' + S.clash.notes[1].replace('{n}', String(mainHits.length)), tone: 'danger' },
      { n: 4, text: S.legend.cut + ' — ' + S.legend.context, tone: 'muted' },
      { text: S.clash.group2.replace('{n}', String(branchHits.length)) + '. ' + S.clash.notes[2], tone: 'danger' },
    ],
    legend: [
      { mat: 'b', label: S.legend.structure },
      { mat: 'd', label: S.legend.duct },
      { mat: 'w', label: S.legend.walls },
      { mat: 'F', label: S.legend.clash, count: mainHits.length + branchHits.length },
      { mat: 'k', label: S.legend.cut },
    ],
    cards: [],
  }
}

// ── (b) IDS ──────────────────────────────────────────────────────────────────

/** Deterministic IDS outcome for a wall: the partitions of two flats fail. */
export function wallStatus(e: Element): 'pass' | 'fail' {
  const [s, t] = toWing(e.cx, e.cy)
  const thin = Math.min(...e.pts.map((_, i) => {
    const a = e.pts[i], b = e.pts[(i + 1) % e.pts.length]
    return Math.hypot(b[0] - a[0], b[1] - a[1])
  }))
  return s > 9.5 && s < 17.5 && t > -10.6 && thin < 0.2 ? 'fail' : 'pass'
}

function idsScene(S: IsoStrings): Scene {
  const id = 'isx-ids'
  const counts = { pass: 0, fail: 0, untested: 0 }
  const seen = new Set<number>()
  const { rest } = floor2((e) => {
    if (e.cls === 'wall') return wallStatus(e) === 'fail' ? 'F' : 'P'
    return e.cls === 'slab' ? 's' : 'U'
  }, ['sanitary', 'proxy', 'light', 'covering', 'duct', 'pipe'])
  for (const p of rest) {
    if (!p.el || seen.has(p.el.id) || p.el.cls === 'slab') continue
    seen.add(p.el.id)
    if (p.mat === 'P') counts.pass++; else if (p.mat === 'F') counts.fail++; else counts.untested++
  }
  const slab = rest.filter((p) => p.el?.cls === 'slab').map((p) => p.pts)
  const role: Record<string, string> = { P: 'r-p', F: 'r-f', U: 'r-u' }
  const L = layersSvg([{ prisms: rest.map((p) => (role[p.mat] ? { ...p, cls: role[p.mat] } : p)), dz: 0, cls: 'l1' }], VIEW, SCALE, () => shadow(slab, storeyElev(1) - 0.3, VIEW, SCALE, id, 0.32))
  const b = L.b
  // story: the slab, then what the rule does not apply to, then the walls that pass, then the ones that fail
  const story: Story = {
    notes: [4.2, 2.6, 1],
    end: 0.4,
    counts: [{ li: 1, to: counts.pass, t: 2.6, d: 1.2 }, { li: 2, to: counts.fail, t: 4.2, d: 0.9 }, { li: 3, to: counts.untested, t: 1, d: 1 }],
    beats: [beat('.r-u', 'isx-rise', 1, 0.8), beat('.r-p', 'isx-rise', 2.6, 0.9), beat('.r-f', 'isx-rise', 4.2, 0.9, ',isx-pulse 1.1s ease-in-out 5.1s both')],
  }
  // pin 1 on a failed partition, 2 on a passed façade wall, 3 on an untested column
  const pins: string[] = []
  const pick = (f: (p: ScenePrism) => boolean) => rest.filter(f).sort((a, b2) => a.key.localeCompare(b2.key))[0]
  const failed = pick((p) => p.mat === 'F' && p.pts.length > 3 && toWing(...centroid(p).slice(0, 2) as Vec2)[0] > 13)
  const passed = pick((p) => p.mat === 'P' && toWing(...centroid(p).slice(0, 2) as Vec2)[1] < -13)
  const untested = pick((p) => p.el?.cls === 'column' && toWing(...centroid(p).slice(0, 2) as Vec2)[1] > -6)
  const top = (p?: ScenePrism): Vec2 | null => (p ? screen([centroid(p)[0], centroid(p)[1], p.z1], VIEW, SCALE) : null)
  const a1 = top(failed), a2 = top(passed), a3 = top(untested)
  if (a1) pins.push(pin(1, [a1[0] + 30, a1[1] - 42], a1, 'danger'))
  if (a2) pins.push(pin(2, [a2[0] - 34, a2[1] + 36], a2, 'ok'))
  if (a3) pins.push(pin(3, [a3[0] + 34, a3[1] - 36], a3, 'muted'))
  const pad = 30
  const x0 = b.x0 - pad - 30, y0 = b.y0 - pad - 40, x1 = b.x1 + pad + 30, y1 = b.y1 + pad + 40
  return {
    id: 'ids',
    story,
    title: S.ids.title,
    desc: S.ids.desc,
    kicker: S.ids.kicker,
    drawing: { defs: defs(id), body: `<g id="${id}-draw">${L.svg}</g>${pins.join('')}`, viewBox: [x0, y0, x1 - x0, y1 - y0] },
    notes: [
      { n: 1, text: `${S.legend.fail}: ${counts.fail}. ${S.ids.notes[1]}`, tone: 'danger' },
      { n: 2, text: `${S.legend.pass}: ${counts.pass}`, tone: 'ok' },
      { n: 3, text: `${S.legend.untested}: ${counts.untested}. ${S.ids.notes[0]}`, tone: 'muted' },
    ],
    legend: [
      { mat: 'P', label: S.legend.pass, count: counts.pass },
      { mat: 'F', label: S.legend.fail, count: counts.fail },
      { mat: 'U', label: S.legend.untested, count: counts.untested },
    ],
    cards: [{ kind: 'rule', title: S.ids.rule, lines: [S.ids.applies, S.ids.requires], status: { label: `${counts.fail} ${S.legend.fail.toLowerCase()}`, tone: 'danger' } }],
  }
}

// ── (c) BCF ──────────────────────────────────────────────────────────────────

function svgWrap(d: Drawing, cls: string, label: string): string {
  const [x, y, w, h] = d.viewBox
  return `<svg class="${cls}" viewBox="${f1(x)} ${f1(y)} ${f1(w)} ${f1(h)}" role="img" aria-label="${label}"><defs>${d.defs}</defs><g class="isx">${d.body}</g></svg>`
}

function bcfScene(S: IsoStrings): Scene {
  const id = 'isx-bcf'
  const { rest, main, mainHits } = clashes()
  const hit = mainHits[Math.floor(mainHits.length / 2)]
  const hitKeys = new Set(mainHits.map((h) => (h.p as ScenePrism).key))
  const prisms = rest.map((p) => (hitKeys.has(p.key) ? { ...p, mat: 'F', cls: 'r-hit' } : p))
  prisms.push({ ...main, key: 'duct-main' } as ScenePrism)
  const slab = rest.filter((p) => p.el?.cls === 'slab').map((p) => p.pts)
  const L = layersSvg([{ prisms, dz: 0, cls: 'l1' }], VIEW, SCALE, () => shadow(slab, storeyElev(1) - 0.3, VIEW, SCALE, id, 0.32))
  const b = L.b
  const story: Story = {
    notes: [1.2, 3.4],
    end: 5.3,
    beats: [beat('.fr .cam', 'isx-pop', 1.2, 0.5), beat('.fr .frl', 'isx-in', 1.7, 0.8), beat('.fr .frf,.fr .frw', 'isx-in', 2.3, 0.8), beat('.fr .cl', 'isx-pop', 3.4, 0.5), beat('.r-ghost circle', 'isx-ring', 3.4, 1), beat('.r-hit', 'isx-pulse', 3.4, 1.1)],
  }

  // the viewpoint: camera on the corridor side, above, looking at the clash
  const tgt3: Vec3 = (() => { const c = centroid(hit.p); const [s] = toWing(c[0], c[1]); const [x, y] = toWorld(s, (DUCT_MAIN.t0 + DUCT_MAIN.t1) / 2); return [x, y, 6.85] })()
  const [ts] = toWing(tgt3[0], tgt3[1])
  const cam3: Vec3 = [...toWorld(ts - 5.5, -2.4), 9.0] as Vec3
  // frustum corners: a 2.4 m × 1.6 m window around the target, facing the camera
  const dir = [tgt3[0] - cam3[0], tgt3[1] - cam3[1], tgt3[2] - cam3[2]]
  const dl = Math.hypot(dir[0], dir[1], dir[2])
  const fwd = dir.map((v) => v / dl)
  const right = [fwd[1], -fwd[0], 0].map((v) => v / Math.hypot(fwd[0], fwd[1]))
  const up = [right[1] * fwd[2] - 0 * fwd[1], 0 * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]]
  const corner = (sx: number, sy: number): Vec3 => [tgt3[0] + right[0] * sx + up[0] * sy, tgt3[1] + right[1] * sx + up[1] * sy, tgt3[2] + right[2] * sx + up[2] * sy]
  const cs = [corner(-1.6, 1), corner(1.6, 1), corner(1.6, -1), corner(-1.6, -1)].map((c) => screen(c, VIEW, SCALE))
  const cam = screen(cam3, VIEW, SCALE)
  const tgt = screen(tgt3, VIEW, SCALE)
  const frustum = `<g class="r-ghost"><circle class="r-fl" cx="${f1(screen(tgt3, VIEW, SCALE)[0])}" cy="${f1(screen(tgt3, VIEW, SCALE)[1])}" r="9"/></g><g class="fr"><path class="frf" d="${pathOf(cs)}"/>${cs.map((c) => `<path class="frl" d="M${f1(cam[0])} ${f1(cam[1])}L${f1(c[0])} ${f1(c[1])}"/>`).join('')}<path class="frw" d="${pathOf(cs)}"/><g class="cam" transform="translate(${f1(cam[0])} ${f1(cam[1])})"><rect x="-13" y="-9" width="22" height="18" rx="3"/><path d="M9 -5L17 -9V9L9 5Z"/><circle cx="-2" cy="0" r="4.5" class="lens"/></g>${sphere(tgt, 6.5)}</g>`
  const pins = [pin(1, [cam[0] - 40, cam[1] - 30], cam, 'accent'), pin(2, [tgt[0] + 40, tgt[1] + 36], tgt, 'danger')]

  // thumbnail: the snapshot seen from the camera azimuth, cropped around the target
  const camAz = (Math.atan2(-(tgt3[0] - cam3[0]), tgt3[1] - cam3[1]) * 180) / Math.PI
  // v (away from viewer) must point from camera to target: v = x sin(az) + y cos(az)
  const tv: View = { az: (Math.atan2(dir[0], dir[1]) * 180) / Math.PI, el: 32 }
  void camAz
  const near = prisms.filter((p) => { const c = centroid(p); return Math.hypot(c[0] - tgt3[0], c[1] - tgt3[1]) < 6.5 })
  const TS = 34
  const tr = renderPrisms(near, tv, TS)
  const tc = screen(tgt3, tv, TS)
  const TW = 320, TH = 200
  const thumbD: Drawing = {
    defs: `<clipPath id="${id}-tc"><rect x="${f1(tc[0] - TW / 2)}" y="${f1(tc[1] - TH / 2)}" width="${TW}" height="${TH}"/></clipPath>`,
    body: `<rect class="tbg" x="${f1(tc[0] - TW / 2)}" y="${f1(tc[1] - TH / 2)}" width="${TW}" height="${TH}"/><g class="fc" clip-path="url(#${id}-tc)">${tr.svg}</g>${sphere(tc, 9)}`,
    viewBox: [tc[0] - TW / 2, tc[1] - TH / 2, TW, TH],
  }
  const pad = 30
  const x0 = Math.min(b.x0, cam[0] - 80) - pad, y0 = Math.min(b.y0, cam[1] - 80) - pad, x1 = b.x1 + pad, y1 = b.y1 + pad
  return {
    id: 'bcf',
    story,
    title: S.bcf.title,
    desc: S.bcf.desc,
    kicker: S.bcf.kicker,
    drawing: { defs: defs(id), body: `<g id="${id}-draw">${L.svg}</g>${frustum}${pins.join('')}`, viewBox: [x0, y0, x1 - x0, y1 - y0] },
    notes: [
      { n: 1, text: `${S.bcf.camera}. ${S.bcf.notes[0]}`, tone: 'accent' },
      { n: 2, text: `${S.bcf.issue}: ${hit.mm} mm. ${S.bcf.notes[1]}`, tone: 'danger' },
    ],
    legend: [
      { mat: 'F', label: S.legend.fail, count: mainHits.length },
      { mat: 'd', label: S.legend.duct },
      { mat: 'b', label: S.legend.structure },
    ],
    cards: [{ kind: 'issue', n: 14, title: S.bcf.issue, lines: [S.bcf.assignee, `${S.bcf.camera}: ${S.model}`], status: { label: S.bcf.status, tone: 'danger' }, thumb: svgWrap(thumbD, 'isx-thumb', S.bcf.camera) }],
  }
}

// ── (d) Workflow ─────────────────────────────────────────────────────────────

function flowScene(S: IsoStrings): Scene {
  const MINI: Crop = { s0: 6.2, s1: 18.0, t0: -15.4, t1: -1.6 }
  const view: View = { az: VIEW.az, el: 36 }
  const sc = 14
  const walls = floor({ storey: 1, crop: MINI, skip: ['sanitary', 'proxy', 'light', 'covering', 'duct', 'pipe', 'beam', 'railing', 'window', 'door', 'stair'], cutHeight: 1.6 }).filter((p) => !(p.el?.cls === 'slab' && p.z0 > storeyElev(1) + 1))
  // fail order: a fixed, deterministic ranking of the walls
  const ws = walls.filter((p) => p.el?.cls === 'wall')
  const rank = new Map(ws.map((p, i) => [p.key, ((p.el!.id * 2654435761) >>> 0) % 997 + i * 0]))
  const sorted = [...ws].sort((a, b) => rank.get(a.key)! - rank.get(b.key)!)
  const stage = [
    { fail: 0, untested: true },
    { fail: Math.round(sorted.length * 0.45), untested: false },
    { fail: 3, untested: false },
    { fail: 0, untested: false },
  ]
  const steps = S.flow.steps.map(([title, body], i) => {
    const st = stage[i]
    const failKeys = new Set(sorted.slice(0, st.fail).map((p) => p.key))
    const prisms = walls.map((p) => ({ ...p, mat: p.el?.cls === 'slab' ? 's' : st.untested ? 'U' : failKeys.has(p.key) ? 'F' : 'P' }))
    const id = `isx-flow${i}`
    const slab = walls.filter((p) => p.el?.cls === 'slab').map((p) => p.pts)
    const r = renderPrisms(prisms, view, sc)
    const sh = shadow(slab, storeyElev(1) - 0.3, view, sc, id, 0.3).replace(`url(#${id}-blur)`, `url(#isx-flow-blur)`)
    let badge = ''
    if (i === 3 || i === 2) {
      const p = sorted[0]
      const c = centroid(p)
      const at = screen([c[0], c[1], p.z1], view, sc)
      badge = `<g class="pin ${i === 3 ? 'ok' : 'danger'}"><path class="ld" d="M${f1(at[0])} ${f1(at[1])}V${f1(at[1] - 34)}"/><rect class="bub" x="${f1(at[0] - 22)}" y="${f1(at[1] - 50)}" width="44" height="20" rx="4"/><text class="sm" x="${f1(at[0])}" y="${f1(at[1] - 36)}">${S.flow.issue}</text></g>`
    }
    const pad = 16
    const counts = { pass: 0, fail: 0, untested: 0 }
    for (const p of prisms) if (p.el?.cls !== 'slab') { if (p.mat === 'P') counts.pass++; else if (p.mat === 'F') counts.fail++; else counts.untested++ }
    return {
      title, body, counts,
      drawing: {
        defs: i === 0 ? `<filter id="isx-flow-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>` : '',
        body: `<g class="fc">${sh}${r.svg}</g>${badge}`,
        viewBox: [r.minX - pad, r.minY - pad - 40, r.maxX - r.minX + pad * 2, r.maxY - r.minY + pad * 2 + 40] as [number, number, number, number],
      },
    }
  })
  const T = [0, 1.7, 3.4, 5.1]
  const story: Story = {
    steps: T,
    beats: T.flatMap((t, i) => [beat(`.isx-flow li:nth-child(${i + 1}) .isx-bar i`, 'isx-grow', t + 0.5, 0.9), beat(`.isx-flow li:nth-child(${i + 1}) .pin`, 'isx-pop', t + 0.8, 0.5)]),
  }
  return { id: 'flow', story, title: S.flow.title, desc: S.flow.desc, kicker: '', drawing: steps[0].drawing, notes: [], legend: [{ mat: 'U', label: S.legend.untested }, { mat: 'F', label: S.legend.fail }, { mat: 'P', label: S.legend.pass }], cards: [], steps }
}

export function buildScene(id: SceneId, lang = 'en'): Scene {
  if (isVariant(id)) return buildVariant(id, lang)
  const S = isoStrings(lang)
  if (id === 'clash') return clashScene(S)
  if (id === 'ids') return idsScene(S)
  if (id === 'bcf') return bcfScene(S)
  return flowScene(S)
}

export { svgWrap, project }
