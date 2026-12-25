#!/usr/bin/env node
/**
 * Small INVENTED buildings for looking at how a file sits in the mapped city.
 *
 *   node scripts/geo/make-test-ifc.mjs <out-dir>
 *
 * None of them exists: the header, the project and the file name say so. They
 * state only a rough position in Barcelona, so that the map opens without asking;
 * `city-shots.mjs --ifc-at` then puts them where a hard place is. Axes: x east, y north, z up, metres; z 0 is the street.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const GUID = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'

export class InventedIfc {
  constructor(name) {
    this.name = name; this.lines = []; this.n = 0; this.g = 0; this.colours = new Map(); this.byStorey = []
    const p = this.add('IFCCARTESIANPOINT((0.,0.,0.))')
    this.z = this.add('IFCDIRECTION((0.,0.,1.))'); this.x = this.add('IFCDIRECTION((1.,0.,0.))')
    this.world = this.add(`IFCAXIS2PLACEMENT3D(${p},${this.z},${this.x})`)
    this.ctx = this.add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${this.world},$)`)
    const units = [['LENGTHUNIT', 'METRE'], ['AREAUNIT', 'SQUARE_METRE'], ['VOLUMEUNIT', 'CUBIC_METRE']].map(([t, u]) => this.add(`IFCSIUNIT(*,.${t}.,$,.${u}.)`))
    const ua = this.add(`IFCUNITASSIGNMENT((${units.join(',')}))`)
    this.project = this.add(`IFCPROJECT(${this.id()},$,'${name}','Invented test model, not a real place',$,$,$,(${this.ctx}),${ua})`)
    this.place = this.add(`IFCLOCALPLACEMENT($,${this.world})`)
    this.site = this.add(`IFCSITE(${this.id()},$,'Invented site',$,$,${this.place},$,$,.ELEMENT.,(41,22,30),(2,8,56),0.,$,$)`)
    this.building = this.add(`IFCBUILDING(${this.id()},$,'${name}',$,$,${this.place},$,$,.ELEMENT.,$,$,$)`)
    this.rel(this.project, [this.site]); this.rel(this.site, [this.building])
  }
  add(s) { this.lines.push(`#${++this.n}=${s};`); return `#${this.n}` }
  id() { let v = ++this.g, s = ''; for (let i = 0; i < 6; i++) { s = GUID[v % 64] + s; v = Math.floor(v / 64) } return `'0Invented0000000${s}'` }
  rel(a, bs) { this.add(`IFCRELAGGREGATES(${this.id()},$,$,$,${a},(${bs.join(',')}))`) }
  storey(name, elevation) {
    const e = f(elevation), at = this.add(`IFCLOCALPLACEMENT(${this.place},${this.add(`IFCAXIS2PLACEMENT3D(${this.add(`IFCCARTESIANPOINT((0.,0.,${e}))`)},${this.z},${this.x})`)})`)
    const s = { ref: this.add(`IFCBUILDINGSTOREY(${this.id()},$,'${name}',$,$,${at},$,$,.ELEMENT.,${e})`), items: [] }
    this.byStorey.push(s); this.now = s; return s
  }
  colour(rgb) {
    const k = rgb.join()
    if (!this.colours.has(k)) {
      const c = this.add(`IFCCOLOURRGB($,${rgb.map(f).join(',')})`)
      this.colours.set(k, this.add(`IFCSURFACESTYLE($,.BOTH.,(${this.add(`IFCSURFACESTYLESHADING(${c},0.)`)}))`))
    }
    return this.colours.get(k)
  }
  /** `pts` on a plane whose origin, x axis and normal are given, pushed `depth` along the normal. */
  solid(cls, name, pts, holes, origin, xAxis, normal, depth, rgb) {
    const poly = (r) => this.add(`IFCPOLYLINE((${[...r, r[0]].map((p) => this.add(`IFCCARTESIANPOINT((${p.map(f).join(',')}))`)).join(',')}))`)
    const outer = poly(pts)
    const profile = holes.length ? this.add(`IFCARBITRARYPROFILEDEFWITHVOIDS(.AREA.,$,${outer},(${holes.map(poly).join(',')}))`)
      : this.add(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${outer})`)
    const at = this.add(`IFCAXIS2PLACEMENT3D(${this.add(`IFCCARTESIANPOINT((${origin.map(f).join(',')}))`)},${this.add(`IFCDIRECTION((${normal.map(f).join(',')}))`)},${this.add(`IFCDIRECTION((${xAxis.map(f).join(',')}))`)})`)
    const body = this.add(`IFCEXTRUDEDAREASOLID(${profile},${at},${this.z},${f(depth)})`)
    this.add(`IFCSTYLEDITEM(${body},(${this.colour(rgb)}),$)`)
    const shape = this.add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${this.add(`IFCSHAPEREPRESENTATION(${this.ctx},'Body','SweptSolid',(${body}))`)}))`)
    const tail = { IFCSLAB: ',$', IFCWALL: ',$', IFCSTAIR: ',$', IFCRAMP: ',$', IFCCOLUMN: ',$', IFCRAILING: ',$', IFCROOF: ',$', IFCTRANSPORTELEMENT: ',.ESCALATOR.', IFCWINDOW: ',$,$,$,$,$', IFCDOOR: ',$,$,$,$,$', IFCBUILDINGELEMENTPROXY: ',$' }[cls]
    this.now.items.push(this.add(`${cls}(${this.id()},$,'${name}',$,$,${this.place},${shape},$${tail})`))
  }
  /** Flat piece: ring in plan, its top at `top`. */
  slab(name, ring, top, thick, rgb, holes = [], cls = 'IFCSLAB') { this.solid(cls, name, ring, holes, [0, 0, top - thick], [1, 0, 0], [0, 0, 1], thick, rgb) }
  box(cls, name, x0, y0, z0, x1, y1, z1, rgb) { this.solid(cls, name, rect(x0, y0, x1, y1), [], [0, 0, z0], [1, 0, 0], [0, 0, 1], z1 - z0, rgb) }
  walls(name, x0, y0, x1, y1, z0, z1, t, rgb) {
    this.box('IFCWALL', name, x0 - t, y0 - t, z0, x1 + t, y0, z1, rgb); this.box('IFCWALL', name, x0 - t, y1, z0, x1 + t, y1 + t, z1, rgb)
    this.box('IFCWALL', name, x0 - t, y0, z0, x0, y1, z1, rgb); this.box('IFCWALL', name, x1, y0, z0, x1 + t, y1, z1, rgb)
  }
  /** Steps from `top` down to `bottom`, going `dir` (+1/-1) along x from `x`, between y0 and y1. */
  stair(name, x, dir, y0, y1, top, bottom, rgb, cls = 'IFCSTAIR') {
    const n = Math.round((top - bottom) / 0.17), r = (top - bottom) / n, pts = [[0, top]]
    for (let i = 0; i < n; i++) pts.push([dir * i * 0.3, top - (i + 1) * r], [dir * (i + 1) * 0.3, top - (i + 1) * r])
    pts.push([dir * n * 0.3, bottom - 0.3], [dir * (n * 0.3 - 0.5), bottom - 0.3], [0, top - 0.5])
    this.solid(cls, name, pts.map(([a, z]) => [a, z]), [], [x, y1, 0], [1, 0, 0], [0, -1, 0], y1 - y0, rgb)
    return x + dir * n * 0.3
  }
  ramp(name, x, dir, y0, y1, top, bottom, slope, rgb) {
    const l = (top - bottom) / slope
    this.solid('IFCRAMP', name, [[0, top], [dir * l, bottom], [dir * l, bottom - 0.3], [0, top - 0.3]], [], [x, y1, 0], [1, 0, 0], [0, -1, 0], y1 - y0, rgb)
    return x + dir * l
  }
  text() {
    for (const s of this.byStorey) if (s.items.length) this.add(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${this.id()},$,$,$,(${s.items.join(',')}),${s.ref})`)
    this.rel(this.building, this.byStorey.map((s) => s.ref)); this.byStorey = []
    return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]','INVENTED test model - not a real place'),'2;1');\nFILE_NAME('${this.name}.ifc','2026-12-24T00:00:00',('make-test-ifc.mjs'),('invented'),'','','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${this.lines.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`
  }
}
const f = (v) => { const s = String(Math.round(v * 1e5) / 1e5); return s.includes('.') ? s : `${s}.` }
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

const CONCRETE = [0.72, 0.71, 0.68], TILE = [0.86, 0.85, 0.8], STEP = [0.6, 0.58, 0.54], FLOOR = [0.55, 0.54, 0.52], RED = [0.66, 0.2, 0.16], STEEL = [0.32, 0.35, 0.38], ASPHALT = [0.33, 0.34, 0.36], BRICK = [0.7, 0.5, 0.38], YELLOW = [0.85, 0.68, 0.2]

/** A metro entrance: a hall 5 m down with two flights up to the street. */
export function metroEntrance() {
  const m = new InventedIfc('invented-metro-entrance')
  m.storey('Vestíbul -1', -5.1)
  m.slab('Forjat vestíbul', rect(-15, -5, 15, 5), -5.1, 0.5, FLOOR)
  m.walls('Mur pantalla', -15, -5, 15, 5, -5.6, -1.1, 0.5, TILE)
  m.slab('Coberta vestíbul', rect(-15.5, -5.5, 15.5, 5.5), -0.6, 0.5, CONCRETE, [rect(-13.8, 1, -4.4, 4.2), rect(4.4, 1, 13.8, 4.2)])
  for (const x of [-9, -3, 3, 9]) m.box('IFCCOLUMN', 'Pilar', x - 0.25, -2.25, -5.1, x + 0.25, -1.75, -1.1, STEEL)
  m.storey('Carrer', 0)
  for (const d of [-1, 1]) {
    const x0 = d * 13.8
    m.stair('Escala accés metro', x0, -d, 1.1, 2.9, 0, -5.1, STEP)
    m.stair('Escala mecànica', x0, -d, 3.05, 4.1, 0, -5.1, STEEL, 'IFCTRANSPORTELEMENT')
    const a = Math.min(x0, x0 - d * 9.2), b = Math.max(x0, x0 - d * 9.2)
    m.box('IFCWALL', 'Ampit', a, 0.85, -1.1, b, 1.1, 1, RED); m.box('IFCWALL', 'Ampit', a, 4.1, -1.1, b, 4.35, 1, RED)
    const e = x0 - d * 9.2
    m.box('IFCWALL', 'Ampit', Math.min(e, e - d * 0.25), 0.85, -1.1, Math.max(e, e - d * 0.25), 4.35, 1, RED)
  }
  return m
}

/** Three levels of station under a street, with one long way up beside it. */
export function station() {
  const m = new InventedIfc('invented-underground-station'), L = 42, W = 9
  m.storey('Andén -3', -15)
  m.slab('Losa de fondo', rect(-L, -W, L, W), -16.1, 1, CONCRETE)
  for (const s of [-1, 1]) m.box('IFCSLAB', 'Andén', -L, s < 0 ? -W : 4.5, -16.1, L, s < 0 ? -4.5 : W, -15, YELLOW)
  for (const y of [-2.9, -1.45, 1.45, 2.9]) m.box('IFCBUILDINGELEMENTPROXY', 'Carril', -L, y - 0.04, -16.1, L, y + 0.04, -15.95, STEEL)
  m.walls('Muro pantalla', -L, -W, L, W, -17.1, -2.6, 0.8, TILE)
  m.storey('Entreplanta -2', -10)
  m.slab('Forjado -2', rect(-L, -W, L, W), -10, 0.6, FLOOR, [rect(-20, 5, -10.5, 8.5), rect(10.5, -8.5, 20, -5), rect(-8, -3.6, 8, 3.6)])
  m.stair('Escalera andén', -20, 1, 5.2, 8.3, -10, -15, STEP); m.stair('Escalera andén', 20, -1, -8.3, -5.2, -10, -15, STEP)
  m.storey('Vestíbulo -1', -5.5)
  m.slab('Forjado -1', rect(-L, -W, L, W), -5.5, 0.6, FLOOR, [rect(-32, -2, -23, 2), rect(-8, -3.6, 8, 3.6)])
  m.stair('Escalera vestíbulo', -32, 1, -1.8, 1.8, -5.5, -10, STEP)
  for (let x = -36; x <= 36; x += 12) for (const y of [-4.2, 4.2]) m.box('IFCCOLUMN', 'Pilar', x - 0.35, y - 0.35, -16.1, x + 0.35, y + 0.35, -2.6, STEEL)
  m.storey('Calle', 0)
  m.slab('Losa de cubierta', rect(-L - 0.8, -W - 0.8, L + 0.8, W + 0.8), -1.8, 0.8, CONCRETE, [rect(26, 4.6, 36, 8.4)])
  m.stair('Escalera de acceso', 36, -1, 4.8, 8.2, 0, -5.5, STEP)
  m.box('IFCWALL', 'Pretil', 26, 4.5, -1.8, 36, 4.8, 1, STEEL); m.box('IFCWALL', 'Pretil', 26, 8.2, -1.8, 36, 8.5, 1, STEEL); m.box('IFCWALL', 'Pretil', 25.7, 4.5, -1.8, 26, 8.5, 1, STEEL)
  return m
}

/** Two floors of cars under a street, a ramp down to them and a stair pavilion. */
export function carPark() {
  const m = new InventedIfc('invented-underground-car-park')
  m.storey('Parking -2', -6.4)
  m.slab('Dalle -2', rect(-24, -8, 24, 8), -6.4, 0.5, ASPHALT)
  m.walls('Paroi', -24, -8, 24, 8, -6.9, -1, 0.5, CONCRETE)
  m.storey('Parking -1', -3.4)
  m.slab('Dalle -1', rect(-24, -8, 24, 8), -3.4, 0.35, ASPHALT, [rect(-23, -7.6, -6, -4)])
  m.ramp('Rampe -1 -2', -23, 1, -7.6, -4, -3.4, -6.4, 0.18, ASPHALT)
  for (let x = -18; x <= 18; x += 9) for (const y of [-2.6, 2.6]) m.box('IFCCOLUMN', 'Poteau', x - 0.25, y - 0.25, -6.4, x + 0.25, y + 0.25, -1, CONCRETE)
  for (let x = -20; x <= 20; x += 5) m.slab('Place de parking', rect(x, 5.2, x + 0.12, 7.9), -3.39, 0.02, [0.95, 0.95, 0.92], [], 'IFCBUILDINGELEMENTPROXY')
  m.storey('Rue', 0)
  m.slab('Dalle haute', rect(-24.5, -8.5, 24.5, 8.5), -0.6, 0.4, CONCRETE, [rect(4.9, 4.2, 24, 7.8), rect(-20.2, 4.2, -14, 6.4)])
  m.ramp('Rampe entrée parking', 23.8, -1, 4.4, 7.6, 0, -3.4, 0.18, ASPHALT)
  for (const y of [4.15, 7.6]) m.box('IFCWALL', 'Garde-corps rampe', 4.9, y, -1, 23.8, y + 0.25, 0.9, CONCRETE)
  m.box('IFCWALL', 'Garde-corps rampe', 4.65, 4.15, -1, 4.9, 7.85, 0.9, CONCRETE)
  m.stair('Escalier piétons', -14.1, -1, 4.4, 6.2, 0, -3.4, STEP)
  m.box('IFCWALL', 'Édicule', -20.4, 4.15, -1, -14, 4.4, 2.6, STEEL); m.box('IFCWALL', 'Édicule', -20.4, 6.2, -1, -14, 6.45, 2.6, STEEL); m.box('IFCWALL', 'Édicule', -20.65, 4.15, -1, -20.4, 6.45, 2.6, STEEL)
  m.slab('Toit édicule', rect(-20.9, 3.9, -13.2, 6.7), 2.85, 0.25, RED, [], 'IFCROOF')
  return m
}

/** A plain block with a basement, a sunken yard for its light and a garage ramp. */
export function basementHouse() {
  const m = new InventedIfc('invented-building-with-basement')
  m.storey('UG', -3.2)
  m.slab('Bodenplatte', rect(-10, -7, 10, 11), -3.2, 0.4, FLOOR)
  m.walls('Kellerwand', -10, -7, 10, 11, -3.6, -0.3, 0.3, CONCRETE)
  m.box('IFCWALL', 'Stützwand', -6, 10.98, -0.3, 6, 11.3, 0.9, CONCRETE)
  m.storey('EG', 0)
  m.slab('Decke UG', rect(-10.3, -7.3, 10.3, 7), 0, 0.3, FLOOR, [rect(-9, -1, -3.2, 1)])
  m.slab('Terrasse', rect(-10.3, 7, -6, 11.3), 0, 0.3, TILE); m.slab('Terrasse', rect(6, 7, 10.3, 11.3), 0, 0.3, TILE)
  m.stair('Kellertreppe', -9, 1, -0.9, 0.9, 0, -3.2, STEP)
  for (let k = 0; k < 3; k++) {
    const z = k * 3.2
    if (k) m.storey(`${k}. OG`, z)
    m.walls('Außenwand', -10, -7, 10, 7, z, z + 1, 0.3, BRICK); m.walls('Fassade', -10, -7, 10, 7, z + 1, z + 2.6, 0.08, [0.25, 0.34, 0.4]); m.walls('Sturz', -10, -7, 10, 7, z + 2.6, z + 3.2, 0.3, BRICK)
    m.slab(k < 2 ? 'Decke' : 'Dach', rect(-10.3, -7.3, 10.3, 7.3), z + 3.2, 0.25, k < 2 ? FLOOR : [0.45, 0.42, 0.4])
  }
  return m
}

/** Three kilometres of metro on a viaduct, bent at both ends, with four stops: nothing about it fits a square. */
export function longViaduct() {
  const m = new InventedIfc('invented-metro-viaduct'), SPAN = 30, N = 100
  // Heading north-east in the middle, turning away at the ends.
  const at = []
  let x = 0, y = 0
  for (let i = 0; i <= N; i++) { at.push([x, y]); const a = Math.PI / 4 + 0.35 * ((i - N / 2) / (N / 2)) ** 3; x += SPAN * Math.cos(a); y += SPAN * Math.sin(a) }
  const mid = at[N / 2]
  for (const p of at) { p[0] -= mid[0]; p[1] -= mid[1] }
  const strip = (i, from, to) => {
    const side = (k) => { const a = at[Math.max(0, k - 1)], b = at[Math.min(N, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }
    const n0 = side(i), n1 = side(i + 1), p = (q, n, d) => [q[0] + n[0] * d, q[1] + n[1] * d]
    return [p(at[i], n0, from), p(at[i + 1], n1, from), p(at[i + 1], n1, to), p(at[i], n0, to)]
  }
  m.storey('Calle', 0)
  for (let i = 0; i <= N; i++) m.box('IFCCOLUMN', 'Pila', at[i][0] - 0.9, at[i][1] - 0.9, -2, at[i][0] + 0.9, at[i][1] + 0.9, 8, CONCRETE)
  m.storey('Vía', 9.6)
  for (let i = 0; i < N; i++) {
    const stop = i % 25 >= 11 && i % 25 <= 13
    m.slab('Tablero', strip(i, -4.6, 4.6), 9.6, 1.6, CONCRETE)
    for (const d of [-2.9, -1.45, 1.45, 2.9]) m.slab('Carril', strip(i, d - 0.05, d + 0.05), 9.8, 0.2, STEEL, [], 'IFCBUILDINGELEMENTPROXY')
    for (const s of [-1, 1]) {
      m.slab('Pretil', strip(i, s * 4.4, s * 4.6)[s > 0 ? 'slice' : 'reverse'](), 10.7, 1.1, STEEL, [], 'IFCWALL')
      if (!stop) continue
      m.slab('Andén', strip(i, s * 4.6, s * 8.6)[s > 0 ? 'slice' : 'reverse'](), 10.7, 0.6, YELLOW)
      m.slab('Marquesina', strip(i, s * 3.6, s * 8.6)[s > 0 ? 'slice' : 'reverse'](), 14.8, 0.3, RED, [], 'IFCROOF')
    }
  }
  return m
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const out = process.argv[2]
  if (!out) { console.error('usage: make-test-ifc.mjs <out-dir>'); process.exit(1) }
  mkdirSync(out, { recursive: true })
  for (const make of [metroEntrance, station, carPark, basementHouse, longViaduct]) { const m = make(); writeFileSync(join(out, `${m.name}.ifc`), m.text()); console.log(join(out, `${m.name}.ifc`)) }
}
