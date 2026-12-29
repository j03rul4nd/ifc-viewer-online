// ─── The building of the example ─────────────────────────────────────────────
// Ours, drawn here and nowhere else (docs/FIRST_MINUTE.md): a café on a corner
// with studios over it, a patio, a stair behind glass, a terrace with a tree and
// a sawtooth roof. Three models: architecture and structure in two versions each,
// and the installations. What is wrong in it is wrong on purpose, and written in
// fixtures/example/expected.json.
//
//   node scripts/example/building.mjs <folder>     writes the five files, and the two that come after

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { guid, Ifc, real, text } from './ifc.mjs'

const C = {
  brick: ['Pale brick', [0.86, 0.8, 0.71]], base: ['Fair-faced concrete', [0.66, 0.65, 0.62]], concrete: ['Concrete', [0.74, 0.73, 0.7]], plaster: ['Plaster', [0.93, 0.92, 0.89]], timber: ['Timber', [0.62, 0.42, 0.25]],
  frame: ['Dark frame', [0.2, 0.21, 0.21]], glass: ['Glass', [0.56, 0.72, 0.78], 0.62], zinc: ['Zinc', [0.45, 0.51, 0.54]], leaf: ['Leaf', [0.35, 0.53, 0.29]], leaf2: ['Leaf, light', [0.47, 0.62, 0.34]], bark: ['Bark', [0.4, 0.31, 0.24]],
  paving: ['Paving', [0.79, 0.76, 0.7]], earth: ['Earth', [0.42, 0.34, 0.27]], steel: ['Steel', [0.36, 0.38, 0.41]], duct: ['Galvanised sheet', [0.62, 0.68, 0.73]], copper: ['Copper', [0.72, 0.45, 0.3]], white: ['White', [0.95, 0.95, 0.94]], blue: ['Blue pipe', [0.22, 0.45, 0.66]], light: ['Lamp', [0.98, 0.9, 0.68]], door: ['Painted door', [0.1, 0.37, 0.34]], brass: ['Brass', [0.8, 0.62, 0.32]], mat: ['Mat', [0.3, 0.29, 0.28]], room: ['Room', [0.7, 0.8, 0.85], 0.85],
}
const Z = [-3, 0, 3.9, 7.4, 10.9], NAMES = ['Level -1', 'Level 0', 'Level 1', 'Level 2', 'Roof'], CODE = ['B', '0', '1', '2', 'R'], T = 0.2
const start = (code, name, v, description) => {
  const f = new Ifc({ code, name, file: `IVO-CB-ZZ-XX-M3-${code}-0001_v${v}.ifc`, day: ['2026-01-05', '2026-01-19', '2026-01-26'][v - 1], description }), s = {}
  NAMES.forEach((n, i) => f.storey(n, Z[i])); for (const [k, c] of Object.entries(C)) Object.defineProperty(s, k, { get: () => f.style(...c) })
  return { f, s }
}
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])
const n2 = (n) => String(n).padStart(2, '0')

// ── What the fronts have ──────────────────────────────────────────────────────
/** Width, height, sill, panes across, and whether it has a slatted shutter beside it. */
const WINDOWS = { shop: [2.5, 2.9, 0.1, 2], beside: [1.15, 2.9, 0.1, 1], tall: [1.1, 2.2, 0.55, 1, true], pair: [2, 2.2, 0.55, 2, true], small: [0.9, 1.2, 1.2, 1], stair: [3.9, 3.1, 0.2, 4], terrace: [2.6, 2.5, 0.05, 3] }
const L1 = [[4.8, 0], [15, 0], [15, 12], [0, 12], [0, 4.8], [4.8, 4.8]], L2 = [[4.8, 0], [10.2, 0], [10.2, 4.8], [15, 4.8], [15, 12], [0, 12], [0, 4.8], [4.8, 4.8]]
/** By side of the outline, in its order: where each window begins along it. */
const FRONTS = [
  [1, L1, [[['shop', 0.7], ['beside', 3.8], ['shop', 6.9]], [['shop', 0.9], ['shop', 4.1], ['small', 8.4], ['small', 10]], [['small', 1.2], ['small', 4.4], ['small', 7.4]], [['small', 0.9], ['shop', 3.3]], [['stair', 0.45]], [['shop', 1.9]]]],
  [2, L1, [[['tall', 0.75], ['tall', 3.1], ['pair', 6.3]], [['pair', 0.9], ['pair', 4.2], ['tall', 8], ['tall', 10]], [['small', 1.6], ['small', 5.6]], [['tall', 0.9], ['pair', 3.6]], [['stair', 0.45]], [['tall', 1.2]]]],
  [3, L2, [[['tall', 0.75], ['tall', 3.1]], [['tall', 1.2]], [['terrace', 0.9]], [['pair', 1.1], ['pair', 4.2]], [['small', 1.6], ['small', 5.6], ['small', 9.4]], [['tall', 0.9], ['pair', 3.6]], [['stair', 0.45]], [['tall', 1.2]]]],
]
/** The door of the café to the street, and how far the column beside it goes in the second structure: to stand in front of it. In its place there is a hand and a half of wall between them, that is seen. */
export const FRONT_DOOR = { tag: 'D-0.06', x: 10.2, width: 1.1, height: 2.5, inside: 0.3, column: 'C-0.02', goes: 0.8 }
/** What is new in the second version: on the front to the street, where the lamp of the studio was. */
const NEW_WINDOW = { level: 2, side: 0, kind: 'tall', along: 4.72 }

export function architecture(v) {
  const { f, s } = start('A', 'Corner building · Architecture', v, 'Example made by IFC Viewer Online'), W = [], D = []
  const wall = (tag, level, at, x, size, o = {}) => {
    const [l, t, h] = size, outside = !!o.outside
    const id = f.put('IFCWALL', tag, level, at, { x, items: o.items ?? [f.box([0, 0, 0], [l, t, h], s[o.look ?? 'plaster'])], tail: '.STANDARD.', name: o.name, material: o.material === null ? undefined : o.material ?? (outside ? 'Pale brick' : 'Plasterboard'), type: f.type('IFCWALLTYPE', outside ? `Outside wall ${real(t * 100)}0` : `Partition ${real(t * 100)}0`, '.STANDARD.'),
      sets: { Pset_WallCommon: { IsExternal: outside, LoadBearing: false, FireRating: o.fire ?? (outside ? 'EI 60' : 'EI 30'), ...(outside ? { ThermalTransmittance: 0.27 } : {}) } }, amounts: { Qto_WallBaseQuantities: { Length: l, Height: h, Width: t, NetSideArea: l * h - (o.less ?? 0), NetVolume: (l * h - (o.less ?? 0)) * t } } })
    W.push(tag); return id
  }
  const frame = (w, h, panes, glazed = true) => () => {
    const b = 0.07, out = [f.upright([[0, 0], [w, 0], [w, h], [0, h]], [0, 0.15, 0], [1, 0], 0.09, s.frame, [[[b, b], [b, h - b], [w - b, h - b], [w - b, b]]])]
    for (let i = 1; i < panes; i++) out.push(f.box([(w * i) / panes - 0.03, 0.06, b], [0.06, 0.09, h - 2 * b], s.frame))
    if (glazed) out.push(f.box([b, 0.095, b], [w - 2 * b, 0.02, h - 2 * b], s.glass))
    return out
  }
  /** With a seat in it: its timber comes into the room. */
  const deep = (w, h) => () => [...frame(w, h, 1)(), f.box([0, 0.15, 0], [0.04, 0.22, h], s.timber), f.box([w - 0.04, 0.15, 0], [0.04, 0.22, h], s.timber), f.box([0.04, 0.15, h - 0.04], [w - 0.08, 0.22, 0.04], s.timber), f.box([0.04, 0.15, 0], [w - 0.08, 0.34, 0.05], s.timber)]
  /** The one of the street: a painted leaf with a tall glass and a brass bar, in a timber frame. It opens inwards. */
  const frontDoor = (w, h) => () => [f.upright([[0, 0], [0.06, 0], [0.06, h - 0.06], [w - 0.06, h - 0.06], [w - 0.06, 0], [w, 0], [w, h], [0, h]], [0, 0.32, 0], [1, 0], 0.32, s.timber),
    f.upright([[0.065, 0.01], [w - 0.065, 0.01], [w - 0.065, h - 0.065], [0.065, h - 0.065]], [0, FRONT_DOOR.inside, 0], [1, 0], 0.06, s.door, [[[0.24, 0.5], [0.24, h - 0.35], [0.46, h - 0.35], [0.46, 0.5]]]), f.box([0.24, 0.26, 0.5], [0.22, 0.02, h - 0.85], s.glass),
    ...[0.2, 0.34].flatMap((y) => [f.tube([w - 0.2, y, 0.75], 0.016, 0.9, s.brass), f.box([w - 0.21, Math.min(y, 0.3), 0.85], [0.02, 0.05, 0.02], s.brass), f.box([w - 0.21, Math.min(y, 0.3), 1.5], [0.02, 0.05, 0.02], s.brass)])]
  const slats = (h) => () => [f.box([0, -0.05, 0], [0.04, 0.05, h], s.timber), f.box([0.46, -0.05, 0], [0.04, 0.05, h], s.timber), ...Array.from({ length: Math.floor(h / 0.2) }, (_, i) => f.box([0.04, -0.04, 0.05 + i * 0.2], [0.42, 0.03, 0.12], s.timber))]
  const count = {}, tagOf = (kind, level) => { const k = `${kind}-${CODE[level]}`; count[k] = (count[k] ?? 0) + 1; return `${k}.${n2(count[k])}` }
  const windowIn = (host, level, at, x, kind, tag, o = {}) => {
    const [w, h, sill, panes, shutter] = WINDOWS[kind], p = [at[0], at[1], sill]
    const id = f.put('IFCWINDOW', tag, level, p, { x, name: o.name, type: f.type('IFCWINDOWTYPE', `${tag === 'V-1.01' ? 'Window with a seat' : 'Window'} ${w * 100} x ${h * 100}`, `.WINDOW.,.${panes > 1 ? 'DOUBLE_PANEL_VERTICAL' : 'SINGLE_PANEL'}.,.F.,$`, tag === 'V-1.01' ? deep(w, h) : frame(w, h, panes)), tail: `${real(h)},${real(w)},.WINDOW.,.${panes > 1 ? 'DOUBLE_PANEL_VERTICAL' : 'SINGLE_PANEL'}.,$`, material: 'Timber and aluminium',
      sets: { Pset_WindowCommon: { IsExternal: true, ...(o.lacks ? {} : { ThermalTransmittance: kind === 'stair' ? 1.3 : 1.1 }) } }, amounts: { Qto_WindowBaseQuantities: { Width: w, Height: h, Area: w * h } } })
    f.open(host, tag, level, p, x, [w, T, h], id)
    if (shutter && !o.bare) f.put('IFCSHADINGDEVICE', tag.replace('V-', 'L-'), level, [at[0] + x[0] * (w + 0.06), at[1] + x[1] * (w + 0.06), sill], { x, type: f.type('IFCSHADINGDEVICETYPE', `Slatted shutter ${h * 100}`, '.SHUTTER.', slats(h)), tail: '.SHUTTER.', material: 'Timber' })
  }
  const doorIn = (host, level, at, x, tag, o = {}) => {
    const [w, h] = o.size ?? [0.9, 2.1], t = o.t ?? 0.1, p = [at[0], at[1], 0]
    const id = f.put('IFCDOOR', tag, level, p, { x, type: f.type('IFCDOORTYPE', `${o.front ? 'Front door' : o.glass ? 'Glazed door' : o.fire ? 'Fire door' : 'Door'} ${w * 100} x ${h * 100}`, '.DOOR.,.SINGLE_SWING_LEFT.,.F.,$', o.front ? frontDoor(w, h) : o.glass ? frame(w, h, 1) : () => [f.upright([[0, 0], [0.06, 0], [0.06, h - 0.06], [w - 0.06, h - 0.06], [w - 0.06, 0], [w, 0], [w, h], [0, h]], [0, t + 0.01, 0], [1, 0], t + 0.02, s.frame), f.box([0.06, 0.03, 0], [w - 0.12, 0.045, h - 0.06], s[o.fire ? 'steel' : 'timber'])]), tail: `${real(h)},${real(w)},.DOOR.,.SINGLE_SWING_LEFT.,$`, material: o.glass ? 'Timber and aluminium' : o.fire ? 'Steel' : 'Timber',
      sets: { Pset_DoorCommon: { IsExternal: !!(o.glass || o.front), FireExit: !!o.fire, ...(o.lost ? {} : { FireRating: o.fire ? 'EI2 60-C5' : 'NPD' }) } }, amounts: { Qto_DoorBaseQuantities: { Width: w, Height: h, Area: w * h } } })
    f.open(host, tag, level, p, x, [w, t, h], id); D.push(tag)
  }

  // ── The fronts: one wall for each side and each floor ───────────────────────
  for (const [level, outline, sides] of FRONTS) {
    const h = Z[level + 1] - Z[level], n = outline.length, convex = outline.map((p, i) => { const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n]; return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) > 0 })
    sides.forEach((holes, i) => {
      const a = outline[i], b = outline[(i + 1) % n], long = len(a, b), x = [(b[0] - a[0]) / long, (b[1] - a[1]) / long, 0], from = convex[i] ? T : 0, till = long + (convex[(i + 1) % n] ? 0 : T)
      const on = (d) => [a[0] + x[0] * d, a[1] + x[1] * d, 0], mine = [...holes, ...(v === 2 && NEW_WINDOW.level === level && NEW_WINDOW.side === i ? [[NEW_WINDOW.kind, NEW_WINDOW.along]] : [])]
      const id = wall(tagOf('W', level), level, on(from), x, [till - from, T, h], { outside: true, look: level === 1 ? 'base' : 'brick', less: mine.reduce((m, [k]) => m + WINDOWS[k][0] * WINDOWS[k][1], 0) })
      for (const [kind, along] of holes) { const tag = tagOf('V', level); windowIn(id, level, on(along), x, kind, tag, { name: tag === 'V-1.03' && v === 1 ? 'V-1.02' : undefined }) }
      if (mine.length > holes.length) windowIn(id, level, on(NEW_WINDOW.along), x, NEW_WINDOW.kind, 'V-1.14', { lacks: true, bare: true })
      // The way in from the patio, and out of the kitchen to the street.
      if (level === 1 && i === 5) doorIn(id, 1, on(0.75), x, 'D-0.01', { size: [1, 2.6], t: T, glass: true })
      if (level === 1 && i === 0) doorIn(id, 1, on(FRONT_DOOR.x - a[0]), x, FRONT_DOOR.tag, { size: [FRONT_DOOR.width, FRONT_DOOR.height], t: T, front: true })
      if (level === 1 && i === 2) doorIn(id, 1, on(10.2), x, 'D-0.02', { size: [1, 2.3], t: T, glass: true })
    })
  }

  // ── Inside ──────────────────────────────────────────────────────────────────
  const inner = (level, at, x, l, h, o = {}) => wall(o.tag ?? tagOf('W', level), level, at, x, [l, o.t ?? 0.1, h], o)
  count['W-0'] = 9; count['W-1'] = 9; count['W-2'] = 9; count['D-0'] = 2
  const E1 = [1, 0, 0], N1 = [0, 1, 0]
  // N1 grows to the west: its thickness is on the left of the way it goes.
  const s0 = inner(1, [4.95, 5, 0], N1, 6.8, 3.1, { fire: 'EI 60' }); doorIn(s0, 1, [4.95, 5.35], N1, 'D-0.03', { fire: true, lost: v === 2 })
  const wc0 = inner(1, [0.2, 8.05, 0], E1, 4.65, 3.1); doorIn(wc0, 1, [3.6, 8.05], E1, 'D-0.04')
  const kitchen = inner(1, [4.95, 8, 0], E1, 9.85, 3.1); doorIn(kitchen, 1, [8.6, 8], E1, 'D-0.05')
  const s1 = inner(2, [4.95, 5, 0], N1, 6.8, 2.7, { fire: 'EI 60' }); doorIn(s1, 2, [4.95, 5.35], N1, 'D-1.01', { fire: true })
  const wc1 = inner(2, [0.2, 8.05, 0], E1, 4.65, 2.7); doorIn(wc1, 2, [3.6, 8.05], E1, 'D-1.02')
  const between = inner(2, [10.3, 0.2, 0], N1, 11.6, 2.7, { material: v === 1 ? null : undefined }); doorIn(between, 2, [10.3, 6.3], N1, 'D-1.03')
  const across = inner(2, [10.3, 5.4, 0], E1, 4.5, 2.7, { material: null }); doorIn(across, 2, [13.2, 5.4], E1, 'D-1.04')
  if (v === 1) inner(2, [6.6, 0.2, 0], N1, 2.4, 2.4)
  const s2 = inner(3, [4.95, 5, 0], N1, 6.8, 2.6, { fire: 'EI 60' }); doorIn(s2, 3, [4.95, 5.35], N1, 'D-2.01', { fire: true })
  const wc2 = inner(3, [0.2, 8.05, 0], E1, 4.65, 2.6); doorIn(wc2, 3, [3.6, 8.05], E1, 'D-2.02')
  const plant = inner(0, [4.95, 0.3, 0], N1, 11.4, 2.1, { t: 0.15, fire: 'EI 120' }); doorIn(plant, 0, [4.95, 5.35], N1, 'D-B.01', { fire: true, t: 0.15 })
  const cellar = inner(0, [4.95, 8, 0], E1, 9.8, 2.1, { t: 0.15, fire: 'EI 120' }); doorIn(cellar, 0, [8.6, 8], E1, 'D-B.02', { fire: true, t: 0.15 })
  // The ducts go through them by a hole of theirs.
  for (const [host, tag, level, at, x, size] of [[kitchen, 'K1', 1, [6.95, 8, 2.55], E1, [0.5, 0.1, 0.4]], [kitchen, 'K2', 1, [12.15, 8, 2.55], E1, [0.5, 0.1, 0.4]], [between, 'K3', 2, [10.3, 8.7, 2.35], N1, [0.5, 0.1, 0.35]], [across, 'K4', 2, [12.15, 5.4, 2.35], E1, [0.5, 0.1, 0.35]], [s1, 'K5', 2, [4.95, 8.7, 2.35], N1, [0.5, 0.1, 0.35]], [s0, 'K6', 1, [4.95, 8.7, 2.55], N1, [0.5, 0.1, 0.4]]]) f.open(host, tag, level, at, x, size)

  // ── The patio, the terrace and the trees ────────────────────────────────────
  const low = (tag, level, at, x, l, h) => wall(tag, level, at, x, [l, T, h], { outside: true, look: level === 1 ? 'base' : 'brick', fire: 'NPD' })
  low('W-0.20', 1, [0, 0, 0], E1, 3, 0.9); low('W-0.21', 1, [T, T, 0], N1, 4.6, 0.9)
  low('W-2.20', 3, [10.2, 0, 0], E1, 4.8, 1); low('W-2.21', 3, [15, T, 0], N1, 4.6, 1)
  const floor = (tag, level, name, pts, h, look, material, z = 0) => f.put('IFCCOVERING', tag, level, [0, 0, z], { items: [f.solid(f.shape(pts), [0, 0, 0], h, null, null, s[look])], tail: '.FLOORING.', material, type: f.type('IFCCOVERINGTYPE', name, '.FLOORING.'), sets: { Pset_CoveringCommon: { IsExternal: true } } })
  floor('F-0.01', 1, 'Paving of the patio', [[0.2, 0.2], [3, 0.2], [3, 0], [4.8, 0], [4.8, 4.8], [0.2, 4.8]], 0.04, 'paving', 'Stone')
  floor('F-2.01', 3, 'Deck of the terrace', [[10.2, 0.2], [14.8, 0.2], [14.8, 4.8], [10.2, 4.8]], 0.04, 'timber', 'Timber')
  floor('F-0.02', 1, 'Mat of the door', [[10.08, 0.6], [11.43, 0.6], [11.43, 1.5], [10.08, 1.5]], 0.02, 'mat', 'Coir')
  /** Balls of leaves, each one a little different and always the same. */
  const ball = ([x, y, z], r, look, n) => {
    const p = [], q = []; for (let i = 0; i <= 5; i++) for (let k = 0; k < 9; k++) { const a = (Math.PI * i) / 5, b = (2 * Math.PI * (k + (i % 2) / 2)) / 9, d = r * (1 + 0.13 * Math.sin(n * 7 + i * 2.3 + k * 1.7)); p.push([x + d * Math.sin(a) * Math.cos(b), y + d * Math.sin(a) * Math.sin(b), z + d * 0.86 * Math.cos(a)]) }
    for (let i = 0; i < 5; i++) for (let k = 0; k < 9; k++) { const a = i * 9 + k, b = i * 9 + ((k + 1) % 9); if (i) q.push([a, a + 9, b]); if (i < 4) q.push([b, a + 9, b + 9]) }
    return f.mesh(p, q, s[look])
  }
  const tree = (tag, level, at, h, r) => f.put('IFCGEOGRAPHICELEMENT', tag, level, at, { items: [f.tube([0, 0, 0.3], r * 0.07, h - r * 0.7, s.bark), ball([0, 0, h], r, 'leaf', 1), ball([r * 0.62, r * 0.2, h - r * 0.42], r * 0.68, 'leaf2', 2), ball([-r * 0.52, r * 0.4, h - r * 0.32], r * 0.72, 'leaf', 3), ball([-0.1 * r, -r * 0.6, h - r * 0.45], r * 0.66, 'leaf2', 4)], tail: '.NOTDEFINED.', material: 'Tree', type: f.type('IFCGEOGRAPHICELEMENTTYPE', 'Tree', '.NOTDEFINED.') })
  const pot = (tag, level, at, r, h) => f.put('IFCFURNITURE', tag, level, at, { items: [f.solid(f.add(`IFCCIRCLEHOLLOWPROFILEDEF(.AREA.,$,${f.flat},${real(r)},0.08)`), [0, 0, 0], h, null, null, s.base), f.tube([0, 0, 0], r - 0.08, h - 0.08, s.earth)], tail: '.NOTDEFINED.', material: 'Fair-faced concrete', type: f.type('IFCFURNITURETYPE', `Planter ${r * 200}`, '.NOTDEFINED.,$') })
  pot('P-01', 1, [2.3, 2.6, 0.04], 0.75, 0.5); tree('T-01', 1, [2.3, 2.6, 0.2], 4.6, 1.75)
  pot('P-02', 3, [13.1, 1.7, 0.04], 0.6, 0.6); tree('T-02', 3, [13.1, 1.7, 0.2], 2.9, 1.15)

  // ── The roof: five teeth that look north ────────────────────────────────────
  const teeth = [[0, 4.8, 10.2], [2.4, 4.8, 10.2], [4.8, 0, 15], [7.2, 0, 15], [9.6, 0, 15]], R = 1.55
  teeth.forEach(([y, x0, x1], i) => {
    const k = n2(i + 1), over = 0.12
    f.put('IFCSLAB', `R-${k}`, 4, [x0 - over, y, 0], { items: [f.upright([[i % 5 === 0 || i === 2 ? -over : 0, 0], [2.4, R], [2.4, R + 0.16], [i % 5 === 0 || i === 2 ? -over : 0, 0.16]], [0, 0, 0], N1, x1 - x0 + 2 * over, s.zinc)], tail: '.ROOF.', material: 'Zinc on timber', type: f.type('IFCSLABTYPE', 'Sloping roof', '.ROOF.'), sets: { Pset_SlabCommon: { IsExternal: true, LoadBearing: false, FireRating: 'REI 60', ThermalTransmittance: 0.2 } }, amounts: { Qto_SlabBaseQuantities: { NetArea: (x1 - x0) * 2.86, NetVolume: (x1 - x0) * 2.86 * 0.16 } } })
    for (const [n, x] of [[1, x0], [2, x1 - T]]) wall(`W-R.${n2(i * 2 + n)}`, 4, [x, y, 0], N1, [2.4, T, R], { outside: true, items: [f.upright([[0, 0], [2.28, 0], [2.28, R * 0.95]], [0, 0, 0], E1, T, s.brick)] })
    const w = x1 - x0 - 2 * T, h = R - 0.12, panes = Math.round(w / 1.25)
    f.put('IFCWINDOW', `V-R.${k}`, 4, [x1 - T, y + 2.4 - 0.02, 0], { x: [-1, 0, 0], type: f.type('IFCWINDOWTYPE', `North light ${Math.round(w * 100)}`, '.SKYLIGHT.,.NOTDEFINED.,.F.,$', frame(w, h, panes)), tail: `${real(h)},${real(w)},.SKYLIGHT.,.NOTDEFINED.,$`, material: 'Timber and aluminium', sets: { Pset_WindowCommon: { IsExternal: true, ThermalTransmittance: 1.2 } }, amounts: { Qto_WindowBaseQuantities: { Width: w, Height: h, Area: w * h } } })
  })

  // ── What is used ────────────────────────────────────────────────────────────
  const table = f.type('IFCFURNITURETYPE', 'Table with four chairs', '.NOTDEFINED.,$', () => [f.box([-0.4, -0.4, 0.7], [0.8, 0.8, 0.04], s.timber), f.tube([0, 0, 0], 0.04, 0.7, s.steel), ...[[-0.78, -0.21], [0.36, -0.21], [-0.21, -0.78], [-0.21, 0.36]].flatMap(([a, b]) => [f.box([a, b, 0.42], [0.42, 0.42, 0.04], s.timber), f.box([a + 0.16, b + 0.16, 0], [0.1, 0.1, 0.42], s.steel)])])
  // There is room from the counter to the door.
  ;[[6.5, 1.7], [8.3, 1.9], [12.6, 1.9], [14, 3.7], [7.4, 4.1], [12.4, 4.6]].forEach(([a, b], i) => f.put('IFCFURNITURE', `E-0.${n2(i + 1)}`, 1, [a, b, 0], { type: table, tail: '.NOTDEFINED.', material: 'Timber' }))
  f.put('IFCFURNITURE', 'E-0.11', 1, [11.84, 0.75, 0], { items: [f.solid(f.add(`IFCCIRCLEHOLLOWPROFILEDEF(.AREA.,$,${f.flat},0.26,0.03)`), [0, 0, 0], 0.5, null, null, s.base), f.tube([0, 0, 0], 0.22, 0.44, s.earth), f.tube([0, 0, 0.4], 0.02, 0.5, s.bark), ball([0, 0, 1.15], 0.38, 'leaf', 5), ball([0.12, 0.08, 1.5], 0.26, 'leaf2', 6)], type: f.type('IFCFURNITURETYPE', 'Plant in a pot', '.NOTDEFINED.,$'), tail: '.NOTDEFINED.', material: 'Fair-faced concrete' })
  f.put('IFCFURNITURE', 'E-0.10', 1, [6.2, 6.6, 0], { items: [f.box([0, 0, 0], [5.4, 0.65, 1.05], s.timber), f.box([-0.05, -0.05, 1.05], [5.5, 0.75, 0.05], s.base)], type: f.type('IFCFURNITURETYPE', 'Counter', '.NOTDEFINED.,$'), tail: '.NOTDEFINED.', material: 'Timber' })
  const desk = f.type('IFCFURNITURETYPE', 'Desk', '.DESK.,$', () => [f.box([0, 0, 0.7], [1.8, 0.8, 0.04], s.timber), f.box([0.05, 0.05, 0], [0.04, 0.7, 0.7], s.steel), f.box([1.71, 0.05, 0], [0.04, 0.7, 0.7], s.steel)])
  ;[[2, 7.2, 1.3], [2, 7.2, 3.6], [2, 11.8, 1.2], [2, 11.8, 3], [2, 11.6, 7], [3, 6.2, 1.2], [3, 6.2, 3], [3, 7, 6.6], [3, 10.4, 6.6]].forEach(([l, a, b], i) => f.put('IFCFURNITURE', `E-${CODE[l]}.${n2(i + 1)}`, l, [a, b, 0], { type: desk, tail: '.DESK.', material: 'Timber' }))
  const rail = (tag, level, at, x, l) => f.put('IFCRAILING', tag, level, at, { x, items: [f.box([0, 0, 0.95], [l, 0.05, 0.05], s.timber), ...Array.from({ length: Math.floor(l / 0.14) }, (_, i) => f.box([0.05 + i * 0.14, 0.015, 0], [0.015, 0.02, 0.95], s.steel))], tail: '.GUARDRAIL.', material: 'Steel', type: f.type('IFCRAILINGTYPE', 'Rail of bars', '.GUARDRAIL.'), sets: { Pset_RailingCommon: { Height: 1, IsExternal: false } } })
  rail('B-1.01', 2, [0.5, 6.66, 0], E1, 3); rail('B-2.01', 3, [0.5, 6.66, 0], E1, 3); rail('B-2.02', 3, [4.75, 5.4, 0], N1, 1.2)

  // ── The rooms ───────────────────────────────────────────────────────────────
  const room = (no, level, long, [x0, y0, x1, y1], h) => f.put('IFCSPACE', no, level, [x0, y0, 0], { space: true, key: `room${no}`, name: no, long, tail: '.INTERNAL.,$', items: [f.box([0, 0, 0], [x1 - x0, y1 - y0, h], s.room)], sets: { Pset_SpaceCommon: { IsExternal: false, ...(v === 1 && (no === '1.02' || no === '1.03') ? {} : { Reference: `R-${no}` }) } }, amounts: { Qto_SpaceBaseQuantities: { NetFloorArea: (x1 - x0) * (y1 - y0), GrossFloorArea: (x1 - x0) * (y1 - y0), NetVolume: (x1 - x0) * (y1 - y0) * h, Height: h } } })
  room('B.01', 0, 'Plant room', [5, 0.3, 14.7, 7.9], 2.1); room('B.02', 0, 'Cellar', [5, 8.2, 14.7, 11.7], 2.1)
  room('0.01', 1, 'Hall', [0.2, 5, 4.8, 8], 3.1); room('0.02', 1, 'WC', [0.2, 8.2, 4.8, 11.8], 3.1); room('0.03', 1, 'Café', [5.05, 0.2, 14.8, 7.95], 3.1); room('0.04', 1, 'Kitchen', [5.05, 8.15, 14.8, 11.8], 3.1)
  room('1.01', 2, 'WC', [0.2, 8.2, 4.8, 11.8], 2.7); room('1.02', 2, 'Studio 1', [5.05, 0.2, 10.15, 11.8], 2.7); room('1.03', 2, 'Studio 2', [10.35, 0.2, 14.8, 5.35], 2.7); room('1.04', 2, 'Studio 3', [10.35, 5.55, 14.8, 11.8], 2.7)
  room('2.01', 3, 'WC', [0.2, 8.2, 4.8, 11.8], 2.6); room('2.02', 3, 'Atelier', [5.05, 5, 14.8, 11.8], 2.6)
  return f.end()
}

const GX = [0.4, 5.2, 9.8, 14.6], GY = [0.4, 5.2, 11.6]
export function structure(v) {
  const { f, s } = start('S', 'Corner building · Structure', v, 'Example made by IFC Viewer Online'), P = { IsExternal: false, LoadBearing: true }
  const column = (tag, level, x, y, h, o = {}) => f.put('IFCCOLUMN', tag, level, [x - 0.15, y - 0.15, 0], { items: [f.box([0, 0, 0], [0.3, 0.3, h], s.concrete)], tail: '.COLUMN.', material: 'Concrete C30/37', type: f.type('IFCCOLUMNTYPE', 'Column 30 x 30', '.COLUMN.'), sets: { Pset_ColumnCommon: { ...P, ...(o.lacks ? {} : { FireRating: 'R 60' }) } }, amounts: { Qto_ColumnBaseQuantities: { Length: h, NetVolume: 0.09 * h } } })
  const beam = (tag, level, [x, y, z], [w, d, h], o = {}) => f.put('IFCBEAM', tag, level, [x, y, z], { items: [f.box([0, 0, 0], [w, d, h], s[o.steel ? 'steel' : 'concrete'])], tail: '.BEAM.', material: o.steel ? 'Steel S275' : 'Concrete C30/37', type: f.type('IFCBEAMTYPE', o.steel ? 'Steel beam 20 x 30' : 'Beam 30 x 40', '.BEAM.'), sets: { Pset_BeamCommon: { ...P, FireRating: 'R 60' } }, amounts: { Qto_BeamBaseQuantities: { Length: Math.max(w, d), NetVolume: w * d * h } } })
  const area = (l) => Math.abs(l.reduce((a, [x, y], i) => { const [p, q] = l[(i + 1) % l.length]; return a + x * q - p * y }, 0)) / 2
  const slab = (tag, level, pts, holes, t, kind, z = -t) => { const m = area(pts) - holes.reduce((a, h) => a + area(h), 0); return f.put('IFCSLAB', tag, level, [0, 0, z], { items: [f.solid(f.shape(pts, holes), [0, 0, 0], t, null, null, s.concrete)], tail: `.${kind}.`, material: 'Concrete C30/37', type: f.type('IFCSLABTYPE', `Slab ${t * 100}`, `.${kind}.`), sets: { Pset_SlabCommon: { ...P, FireRating: 'REI 60' } }, amounts: { Qto_SlabBaseQuantities: { NetArea: m, NetVolume: m * t, Depth: t } } }) }
  const square = (x0, y0, x1, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]]
  const STAIR = square(0.5, 5.4, 4.75, 7.95), SHAFT = square(5.4, 10.6, 6.2, 11.3)

  // ── Under the ground ────────────────────────────────────────────────────────
  slab('S-B.01', 0, [[0, 0], [15, 0], [15, 12], [0, 12]], [], 0.4, 'BASESLAB')
  ;[[[0, 0], [1, 0, 0], 15], [[15, 0.25], [0, 1, 0], 11.5], [[15, 12], [-1, 0, 0], 15], [[0, 11.75], [0, -1, 0], 11.5]].forEach(([at, x, l], i) => f.put('IFCWALL', `M-B.0${i + 1}`, 0, [...at, 0], { x, items: [f.box([0, 0, 0], [l, 0.25, 2.7], s.concrete)], tail: '.SOLIDWALL.', material: 'Concrete C30/37', type: f.type('IFCWALLTYPE', 'Concrete wall 25', '.SOLIDWALL.'), sets: { Pset_WallCommon: { IsExternal: true, LoadBearing: true, FireRating: 'REI 120' } }, amounts: { Qto_WallBaseQuantities: { Length: l, Height: 2.7, Width: 0.25, NetSideArea: l * 2.7, NetVolume: l * 2.7 * 0.25 } } }))
  slab('S-0.01', 1, [[0, 0], [15, 0], [15, 12], [0, 12]], [STAIR, SHAFT], 0.3, 'FLOOR')
  slab('S-1.01', 2, [[5, 0.2], [14.8, 0.2], [14.8, 11.8], [0.2, 11.8], [0.2, 5], [5, 5]], [STAIR, SHAFT], 0.3, 'FLOOR')
  slab('S-2.01', 3, [[5, 0.2], [14.8, 0.2], [14.8, 11.8], [0.2, 11.8], [0.2, 5], [5, 5]], [STAIR, SHAFT], 0.3, 'FLOOR')
  // The edge of the terrace sits where the front of the floor under it ends: the front goes up in one piece.

  // ── What holds it ───────────────────────────────────────────────────────────
  for (const [level, h] of [[0, 2.7], [1, 3.6], [2, 3.2], [3, 3.2]]) {
    let n = 0
    for (const y of GY) for (const x of GX) {
      if (level > 0 && x === GX[0] && y === GY[0]) continue
      if (level === 3 && x === GX[3] && y === GY[0]) continue
      // In the basement they stand clear of the wall; over it, of the front.
      const at = level === 0 ? [Math.min(14.55, Math.max(0.45, x)), Math.min(11.55, Math.max(0.45, y))] : [x, y], tag = `C-${CODE[level]}.${n2(++n)}`
      if (v === 2 && tag === FRONT_DOOR.column) at[0] += FRONT_DOOR.goes
      column(tag, level, ...at, h, { lacks: v === 1 && (tag === 'C-0.05' || tag === 'C-0.06') })
    }
  }
  // The one in the middle of the studio: it holds the wall of the atelier over it.
  column('C-1.12', 2, 8.6, v === 2 ? 8.9 : 8, 3.2)
  for (const [level, h, steel] of [[1, 3.6, false], [2, 3.2, false], [3, 3.5, true]]) {
    let n = 0; const w = steel ? 0.2 : 0.3, d = steel ? 0.3 : 0.4, next = () => `B-${CODE[level]}.${n2(++n)}`
    GY.forEach((y, j) => { for (let i = 0; i < 3; i++) { if (j === 0 && i === 0) continue; if (level === 3 && j === 0 && i === 2) continue; const t = next(); beam(t, level, [GX[i] + 0.15, y - w / 2, v === 2 && t === 'B-1.01' ? 1.6 : h - d], [GX[i + 1] - GX[i] - 0.3, w, d], { steel }) } })
    GX.forEach((x, i) => { for (let j = 0; j < 2; j++) { if (j === 0 && i === 0) continue; if (level === 3 && j === 0 && i === 3) continue; beam(next(), level, [x - w / 2, GY[j] + 0.15, h - d], [w, GY[j + 1] - GY[j] - 0.3, d], { steel }) } })
  }
  // ── The stair ───────────────────────────────────────────────────────────────
  for (const [level, rise] of [[0, 3], [1, 3.9], [2, 3.5]]) {
    const steps = Math.round(rise / 0.18 / 2), r = rise / 2 / steps, g = 2.9 / (steps - 1 || 1)
    const flight = (tag, x0, way, y, z) => {
      const up = [[0, 0]]; for (let i = 0; i < steps; i++) up.push([i * g, (i + 1) * r], [(i + 1) * g, (i + 1) * r])
      const last = up[up.length - 1], pts = [...up, [last[0], last[1] - 0.28], [0.32, 0]].map(([a, b]) => [a, b])
      return f.put('IFCSTAIRFLIGHT', tag, level, [x0, y, z], { items: [f.upright(pts, [0, 0, 0], [way, 0], 1.1, s.concrete)], tail: `${steps},${steps},${real(r)},${real(g)},.STRAIGHT.`, material: 'Concrete C30/37', type: f.type('IFCSTAIRFLIGHTTYPE', 'Concrete flight', '.STRAIGHT.'), sets: { Pset_StairFlightCommon: { Headroom: 2.2 } } })
    }
    flight(`E-${CODE[level]}.01`, 0.55, 1, 6.55, 0); flight(`E-${CODE[level]}.02`, 3.6, -1, 6.8, rise / 2)
    f.put('IFCSLAB', `E-${CODE[level]}.03`, level, [3.62, 5.45, rise / 2 - 0.2], { items: [f.box([0, 0, 0], [1.1, 2.45, 0.2], s.concrete)], tail: '.LANDING.', material: 'Concrete C30/37', type: f.type('IFCSLABTYPE', 'Landing', '.LANDING.'), sets: { Pset_SlabCommon: { ...P, FireRating: 'REI 60' } }, amounts: { Qto_SlabBaseQuantities: { NetArea: 2.7, NetVolume: 0.54 } } })
  }
  // ── The rafters under each tooth ────────────────────────────────────────────
  ;[[0, [5.2, 7.5, 9.8]], [2.4, [5.2, 7.5, 9.8]], [4.8, [0.4, 2.75, 5.2, 7.5, 9.8, 12.25, 14.6]], [7.2, [0.4, 2.75, 5.2, 7.5, 9.8, 12.25, 14.6]], [9.6, [0.4, 2.75, 5.2, 7.5, 9.8, 12.25, 14.6]]].forEach(([y, l], i) => l.forEach((x, k) => f.put('IFCMEMBER', `G-R.${n2(i * 10 + k + 1)}`, 4, [x - 0.05, y + 0.25, 0], { items: [f.upright([[0, -0.08], [1.85, 1.09], [1.85, 1.27], [0, 0.1]].map(([a, b]) => [a, b - 0.02]), [0, 0, 0], [0, 1], 0.1, s.timber)], tail: '.RAFTER.', material: 'Timber GL24h', type: f.type('IFCMEMBERTYPE', 'Rafter 10 x 18', '.RAFTER.'), sets: { Pset_MemberCommon: { ...P, FireRating: 'R 60' } } })))
  return f.end()
}

export function services(v = 1) {
  const { f, s } = start('M', 'Corner building · Installations', v, 'Example made by IFC Viewer Online'), say = (system) => ({ Pset_DistributionFlowElementCommon: { Reference: system } })
  const count = {}, tag = (k, l) => { const q = `${k}-${CODE[l]}`; count[q] = (count[q] ?? 0) + 1; return `${q}.${n2(count[q])}` }
  /** One end on each side, and what follows it. Without them nobody can go along the installation. */
  const joined = (id, name, before) => { const port = (n) => f.add(`IFCDISTRIBUTIONPORT('${guid(`M${name}port${n}`)}',${f.owner},${text(`${name}.${n}`)},$,$,$,$,.SOURCEANDSINK.,${name[0] === 'K' ? '.DUCT.,.VENTILATION.' : '.PIPE.,.NOTDEFINED.'})`), a = port(1), b = port(2); f.rel(`ports${name}`, 'IFCRELNESTS', `${id},(${a},${b})`); if (before) f.rel(`joint${name}`, 'IFCRELCONNECTSPORTS', `${before},${a},$`); return b }
  let end = ''
  const duct = (level, at, size, t = tag('K', level)) => { end = joined(f.put('IFCDUCTSEGMENT', t, level, at, { items: [f.box([0, 0, 0], size, s.duct)], tail: '.RIGIDSEGMENT.', material: 'Galvanised steel', system: 'Ventilation', type: t === 'K-2.05' ? undefined : f.type('IFCDUCTSEGMENTTYPE', 'Rectangular duct', '.RIGIDSEGMENT.'), sets: { Pset_DuctSegmentTypeCommon: { Shape: 'Rectangular' }, ...say('Ventilation') }, amounts: { Qto_DuctSegmentBaseQuantities: { Length: Math.max(...size) } } }), t, end) }
  const pipe = (level, at, l, dir, system, t = tag('Q', level), r = 0.025) => joined(f.put('IFCPIPESEGMENT', t, level, at, { items: [f.tube([0, 0, 0], r, l, s[system === 'Heating' ? 'copper' : 'blue'], dir)], tail: '.RIGIDSEGMENT.', material: system === 'Heating' ? 'Copper' : 'Polyethylene', system, type: f.type('IFCPIPESEGMENTTYPE', `Pipe ${system}`, '.RIGIDSEGMENT.'), sets: say(system), amounts: { Qto_PipeSegmentBaseQuantities: { Length: l } } }), t)
  const grille = f.type('IFCAIRTERMINALTYPE', 'Ceiling grille', '.DIFFUSER.', () => [f.box([-0.25, -0.25, -0.05], [0.5, 0.5, 0.05], s.white)])
  // The machine, and the way up.
  f.put('IFCUNITARYEQUIPMENT', 'U-B.01', 0, [6.9, 9.3, 0.1], { items: [f.box([0, 0, 0], [2.6, 1.2, 1.4], s.duct), f.box([0.2, -0.03, 0.2], [0.9, 0.03, 1], s.steel)], tail: '.AIRHANDLER.', material: 'Galvanised steel', system: 'Ventilation', type: f.type('IFCUNITARYEQUIPMENTTYPE', 'Air handling unit', '.AIRHANDLER.'), sets: say('Ventilation') })
  duct(0, [5.55, 10.7, 1.7], [0.5, 0.5, 1.3]); duct(0, [6.05, 10.05, 1.1], [0.85, 0.35, 0.3])
  for (const [level, z, h] of [[1, 2.6, 3.9], [2, 2.4, 3.5], [3, 2.72, 3]]) {
    duct(level, [5.55, 10.7, 0], [0.5, 0.5, h]); duct(level, [5.6, 9.15, z], [0.4, 1.55, 0.28]); duct(level, [2.6, 8.75, z], [3, 0.4, 0.28])
    // The long one: in the second version of the structure a column comes to stand in it.
    duct(level, [5.6, 8.75, z], [8.7, 0.4, 0.28])
    for (const x of [7, 12.2]) { duct(level, [x, level === 3 ? 6.2 : 2, z], [0.4, level === 3 ? 2.55 : 6.75, 0.28]); for (const y of level === 3 ? [6.6, 7.9] : [2.4, 4.4, 6.9]) f.put('IFCAIRTERMINAL', tag('N', level), level, [x + 0.2, y, z], { type: grille, tail: '.DIFFUSER.', material: 'Aluminium', system: 'Ventilation', sets: say('Ventilation') }) }
  }
  // ── Heating: under the windows, and its way up beside the WC ────────────────
  const heater = f.type('IFCSPACEHEATERTYPE', 'Radiator 120', '.RADIATOR.', () => Array.from({ length: 12 }, (_, i) => f.box([i * 0.1, 0, 0.12], [0.085, 0.09, 0.55], s.white)))
  const heat = (level, at, x) => { f.put('IFCSPACEHEATER', tag('H', level), level, at, { x, type: heater, tail: '.RADIATOR.', material: 'Steel', system: 'Heating', sets: say('Heating') }) }
  for (const [level, l] of [[1, [[[12.3, 11.7], -1], [[8.9, 11.7], -1], [[2.9, 11.7], -1]]], [2, [[[13.2, 11.7], -1], [[9.2, 11.7], -1], [[3.6, 11.7], -1], [[7.5, 0.3], 1], [[13, 0.3], 1]]], [3, [[[13.2, 11.7], -1], [[9.2, 11.7], -1], [[3.6, 11.7], -1]]]]) for (const [at, x] of l) heat(level, [...at, 0], [x, 0, 0])
  pipe(0, [4.5, 11.1, 0.4], 2.2, [0, 0, 1], 'Heating')
  for (const [level, h] of [[1, 3.9], [2, 3.5], [3, 2.4]]) { pipe(level, [3.9, 11.55, 0.08], 2.6, [-1, 0, 0], 'Heating'); if (level < 3) pipe(level, [3.3, 8.35, 0.12], 2.8, [-1, 0, 0], 'Water') }
  // To the tap of the patio. In the first version it goes straight across the stair; in the next, along the wall.
  pipe(1, v === 1 ? [2, 5, 2.75] : [4.79, 5, 3.05], 3.05, [0, 1, 0], 'Water', undefined, 0.05)
  // ── WC and light ────────────────────────────────────────────────────────────
  const pan = f.type('IFCSANITARYTERMINALTYPE', 'WC pan', '.TOILETPAN.', () => [f.box([0, 0, 0], [0.36, 0.5, 0.42], s.white), f.box([0, 0.5, 0], [0.36, 0.16, 0.8], s.white)]), basin = f.type('IFCSANITARYTERMINALTYPE', 'Basin', '.WASHHANDBASIN.', () => [f.box([0, 0, 0.72], [0.55, 0.42, 0.14], s.white)])
  const lamp = f.type('IFCLIGHTFIXTURETYPE', 'Round lamp', '.POINTSOURCE.', () => [f.tube([0, 0, -0.55], 0.17, 0.16, s.light), f.tube([0, 0, -0.39], 0.008, 0.39, s.steel)])
  for (const level of [1, 2, 3]) {
    f.put('IFCSANITARYTERMINAL', tag('J', level), level, [0.6, 11, 0], { type: pan, tail: '.TOILETPAN.', material: 'Ceramic', system: 'Water', sets: say('Water') }); f.put('IFCSANITARYTERMINAL', tag('J', level), level, [1.5, 8.3, 0], { type: basin, tail: '.WASHHANDBASIN.', material: 'Ceramic', system: 'Water', sets: say('Water') })
    const top = [0, 3.18, 2.78, 3.1][level]
    for (const at of level === 1 ? [[6.5, 1.7], [8.3, 1.9], [12.6, 1.9], [14, 3.7], [10.5, 1.9], [10.5, 4], [7.6, 6.9], [9.4, 6.9], [10.9, 6.9]] : level === 2 ? [[8.4, 2], [8.4, 4.2], [13.6, 1.6], [13.6, 3.4], [13.6, 7.4]] : [[8.4, 7], [10.6, 7], [13.8, 7]]) f.put('IFCLIGHTFIXTURE', tag('I', level), level, [...at, top], { type: lamp, tail: '.POINTSOURCE.', material: 'Steel', system: 'Light', sets: say('Light') })
  }
  return f.end()
}

export const FILES = { A1: ['IVO-CB-ZZ-XX-M3-A-0001_v1.ifc', () => architecture(1)], S1: ['IVO-CB-ZZ-XX-M3-S-0001_v1.ifc', () => structure(1)], M1: ['IVO-CB-ZZ-XX-M3-M-0001_v1.ifc', services], A2: ['IVO-CB-ZZ-XX-M3-A-0001_v2.ifc', () => architecture(2)], S2: ['IVO-CB-ZZ-XX-M3-S-0001_v2.ifc', () => structure(2)] }
/** What came after: the column, the beam and the pipe where they do not bother anybody. Not in the example, that asks for it. */
export const NEXT = { S3: ['IVO-CB-ZZ-XX-M3-S-0001_v3.ifc', () => structure(3)], M2: ['IVO-CB-ZZ-XX-M3-M-0001_v2.ifc', () => services(2)] }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2]; if (!out) throw new Error('Where to? node scripts/example/building.mjs <folder>')
  mkdirSync(out, { recursive: true }); for (const [name, make] of Object.values({ ...FILES, ...NEXT })) { const t = make(); writeFileSync(join(out, name), t); console.log(name, `${Math.round(t.length / 1024)} KB`, `${(t.match(/=IFC(WALL|SLAB|WINDOW|DOOR|COLUMN|BEAM|MEMBER|DUCTSEGMENT)\(/g) ?? []).length} main pieces`) }
}
