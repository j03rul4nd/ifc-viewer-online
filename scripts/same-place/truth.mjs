// The truth of «A hundred photos from the same place», written before the code
// that it judges (docs/PHOTOS_SAME_PLACE.md). It shares nothing with src/: the
// answers come from how the photos are made, and not from looking at them.
//
//   node scripts/same-place/truth.mjs            fixtures/same-place/{truth,house}.json
//   node scripts/same-place/truth.mjs --ifc DIR  also the house as an IFC with its days
import { mkdirSync, writeFileSync } from 'node:fs'

let seed = 20261227
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const between = (a, b) => a + rnd() * (b - a), round = (x, n = 3) => Number(x.toFixed(n)), wrap = (d) => ((d % 360) + 360) % 360
/** From −180 to 180: how much `b` is turned clockwise from `a`. */
const off = (a, b) => ((((b - a) % 360) + 540) % 360) - 180

// ── The house, and the day each piece is there ────────────────────────────────
export const DAYS = ['2026-09-07', '2026-09-14', '2026-09-22', '2026-10-01', '2026-10-08', '2026-10-16', '2026-10-26', '2026-11-04', '2026-11-13', '2026-11-24', '2026-12-03', '2026-12-15']
/** `on`: from which of the twelve days it is seen finished. −1: it was there before. */
const piece = (g, c, from, to, on, ink) => ({ g, c, from, to, on, ink })
export const HOUSE = [
  piece('Forjado', 'IFCSLAB', [0, 0, -0.3], [10, 7, 0], -1, [150, 148, 143]),
  ...[[0.1, 0.1], [4.85, 0.1], [9.6, 0.1], [9.6, 3.35], [9.6, 6.6], [4.85, 6.6], [0.1, 6.6], [0.1, 3.35]].map(([x, y], i) => piece(`Pilar ${i + 1}`, 'IFCCOLUMN', [x, y, 0], [x + 0.3, y + 0.3, 3], 1 + Math.floor(i / 3), [172, 168, 160])),
  piece('Muro sur 1', 'IFCWALL', [0.4, 0.15, 0], [4.85, 0.35, 3], 4, [178, 96, 70]), piece('Muro sur 2', 'IFCWALL', [5.15, 0.15, 0], [9.6, 0.35, 0.9], 4, [178, 96, 70]),
  piece('Muro norte 1', 'IFCWALL', [0.4, 6.65, 0], [4.85, 6.85, 3], 5, [186, 112, 78]), piece('Muro norte 2', 'IFCWALL', [6.2, 6.65, 0], [9.6, 6.85, 3], 5, [186, 112, 78]),
  piece('Muro oeste', 'IFCWALL', [0.15, 0.4, 0], [0.35, 6.6, 3], 6, [168, 88, 66]), piece('Muro este 1', 'IFCWALL', [9.65, 0.4, 0], [9.85, 2.2, 3], 7, [168, 88, 66]), piece('Muro este 2', 'IFCWALL', [9.65, 4.6, 0], [9.85, 6.6, 3], 7, [168, 88, 66]),
  piece('Ventana este', 'IFCWINDOW', [9.7, 2.2, 0.9], [9.75, 4.6, 2.2], 9, [120, 170, 196]),
  piece('Armario', 'IFCFURNISHINGELEMENT', [1, 5.9, 0], [2.6, 6.6, 2.1], 10, [214, 196, 160]), piece('Encimera', 'IFCFURNISHINGELEMENT', [7.2, 0.4, 0], [9.6, 1, 0.9], 10, [226, 226, 222]),
  piece('Puerta norte', 'IFCDOOR', [4.95, 6.7, 0], [6.1, 6.75, 2.1], 11, [92, 74, 58]),
  piece('Casa de al lado', 'IFCBUILDINGELEMENTPROXY', [16, -2, 0], [20, 9, 7], -1, [196, 190, 176]), piece('Tapia', 'IFCWALL', [-6, 12, 0], [16, 12.3, 2], -1, [160, 156, 146]), piece('Caseta de obra', 'IFCBUILDINGELEMENTPROXY', [-7, 1, 0], [-4, 4, 2.6], -1, [86, 120, 150]), piece('Árbol', 'IFCBUILDINGELEMENTPROXY', [4, -9, 0], [5.2, -7.8, 5], -1, [84, 118, 72]),
]

// ── The hundred ───────────────────────────────────────────────────────────────
const K = [5, 3.5], WAYS = [0, 45, 90, 135, 180, 225, 270, 315]
/** Nobody took these: day, way. */
const NOBODY = [[2, 270], [4, 180], [4, 225], [4, 270], [7, 45], [7, 90], [9, 0], [10, 135]]
/** And these twice, the second turned a little more. */
const TWICE = [[0, 0], [1, 90], [2, 90], [3, 180], [5, 45], [5, 315], [6, 0], [7, 270], [8, 135], [9, 90], [11, 0], [11, 225]]
const photos = []
let n = 0
/** Inside a circle of one metre, as evenly as chance gives. */
const near = (c, r) => { const a = between(0, 2 * Math.PI), q = r * Math.sqrt(rnd()); return [round(c[0] + q * Math.cos(a)), round(c[1] + q * Math.sin(a))] }
const add = (id, o) => { photos.push({ id, name: `${id}.jpg`, group: null, day: null, at: null, eye: null, look: null, tilt: 0, roll: 0, field: 65, shape: 4 / 3, turned: false, storey: 'Planta baja', margin: 0.5, ...o }) }
const shot = (day, look, o = {}) => {
  const i = n++, tall = i % 10 === 7
  add(`foto-${String(i + 1).padStart(3, '0')}`, { group: 'hundred', day: DAYS[day], at: `${DAYS[day]}T${String(9 + Math.floor((i % 9) / 3)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}:00`, eye: [...near(K, 1), round(between(1.55, 1.65))], look: round(wrap(look), 1), tilt: round(between(-3, 3), 1), roll: round(between(-1.5, 1.5), 1), ...(tall ? { field: 51.6, shape: 3 / 4, turned: true } : {}), ...o })
}
for (let d = 0; d < DAYS.length; d++) for (const w of WAYS) {
  if (NOBODY.some(([a, b]) => a === d && b === w)) continue
  shot(d, w + between(-5, 5))
  if (TWICE.some(([a, b]) => a === d && b === w)) shot(d, w + between(9, 13))
}
const hundred = photos.length

// ── The hard ones ─────────────────────────────────────────────────────────────
const extra = (id, group, o) => add(id, { group, ...o })
extra('sin-direccion-1', 'hundred', { day: DAYS[3], at: `${DAYS[3]}T12:00:00`, eye: [5.3, 3.4, 1.6] })
extra('sin-direccion-2', 'hundred', { day: DAYS[8], at: `${DAYS[8]}T12:00:00`, eye: [4.8, 3.9, 1.6] })
extra('sin-fecha-1', 'hundred', { eye: [5.1, 3.2, 1.6], look: 88 })
extra('sin-fecha-2', 'hundred', { eye: [4.7, 3.6, 1.6], look: 181 })
extra('esfera-1', 'hundred', { day: DAYS[6], at: `${DAYS[6]}T12:30:00`, eye: [5, 3.5, 1.6], sphere: true, field: 360, shape: 2 })
extra('movil-1', 'hundred', { day: DAYS[5], at: `${DAYS[5]}T13:00:00`, eye: [5.4, 3.7, 1.6], look: 92, margin: 8 })
extra('sin-lugar-1', null, { day: DAYS[2], at: `${DAYS[2]}T12:00:00`, look: 10 })
extra('sin-lugar-2', null, { day: DAYS[9], at: `${DAYS[9]}T12:00:00` })
// Two corners two metres apart, put by hand with twenty centimetres of hand.
for (const [g, c] of [['east-a', [8.2, 2]], ['east-b', [8.2, 4]]]) for (let i = 0; i < 4; i++) extra(`${g}-${i + 1}`, g, { day: DAYS[i * 3], at: `${DAYS[i * 3]}T16:0${i}:00`, eye: [...near(c, 0.2), 1.6], look: round(between(80, 100), 1) })
// Right over the hundred, on the floor above.
for (let i = 0; i < 3; i++) extra(`arriba-${i + 1}`, 'above', { storey: 'Planta 1', day: DAYS[9 + i], at: `${DAYS[9 + i]}T17:0${i}:00`, eye: [...near(K, 0.3), 4.6], look: round(between(-10, 10) + 360, 1) % 360 })

// ── The answers ───────────────────────────────────────────────────────────────
const groups = {}
for (const p of photos) if (p.group) (groups[p.group] ??= []).push(p.id)
/** The one of that day that looks nearest to where this one looks. Farther than this it looks to another place. */
export const SAME_WAY = 25
const nearest = (from, day) => {
  const l = photos.filter((p) => p.group === 'hundred' && p.day === day && p.look !== null && !p.sphere).map((p) => ({ id: p.id, by: round(off(from.look, p.look), 1) })).sort((a, b) => Math.abs(a.by) - Math.abs(b.by) || (a.id < b.id ? -1 : 1))[0]
  return l && Math.abs(l.by) <= SAME_WAY ? [l.id, l.by] : null
}
const nearestOf = Object.fromEntries(photos.slice(0, hundred).map((p) => [p.id, DAYS.map((d) => (d === p.day ? 0 : nearest(p, d)))]))
/** Of the first photo towards the east (90): the days that have nobody looking there. */
const holes = Object.fromEntries(WAYS.map((w) => [w, DAYS.filter((_, d) => NOBODY.some(([a, b]) => a === d && b === w))]))

if (hundred !== 100) throw new Error(`There are ${hundred}`)
mkdirSync('fixtures/same-place', { recursive: true })
const lines = (o) => JSON.stringify(o).replace(/\},\{/g, '},\n{').replace(/\],"/g, '],\n"')
writeFileSync('fixtures/same-place/truth.json', `${lines({ centre: K, days: DAYS, sameWay: SAME_WAY, photos, groups, nearest: nearestOf, holes })}\n`)
writeFileSync('fixtures/same-place/house.json', `${lines(HOUSE)}\n`)

// ── The same house as an IFC, with its days ───────────────────────────────────
const at = process.argv.indexOf('--ifc')
if (at > 0) {
  const { createHash } = await import('node:crypto'), dir = process.argv[at + 1]
  const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$', guid = (s) => { let x = BigInt(`0x${createHash('sha256').update(s).digest('hex').slice(0, 32)}`), o = ''; for (let i = 0; i < 21; i++) { o = A[Number(x & 63n)] + o; x >>= 6n } return A[Number(x & 3n)] + o }
  const txt = (s) => `'${[...s].map((c) => (c.charCodeAt(0) < 128 ? c : `\\X2\\${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}\\X0\\`)).join('')}'`, f = (x) => (Number.isInteger(x) ? `${x}.` : String(round(x, 4)))
  const l = [], put = (s) => { l.push(`#${l.length + 1}=${s};`); return `#${l.length}` }, point = (...p) => put(`IFCCARTESIANPOINT((${p.map(f).join()}))`)
  const o = point(0, 0, 0), ax = put(`IFCAXIS2PLACEMENT3D(${o},$,$)`), ctx = put(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${ax},$)`), up = put('IFCDIRECTION((0.,0.,1.))'), place = (p) => put(`IFCLOCALPLACEMENT($,${put(`IFCAXIS2PLACEMENT3D(${point(...p)},$,$)`)})`)
  const units = put(`IFCUNITASSIGNMENT((${[put('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)'), put('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)'), put('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)')].join()}))`)
  const project = put(`IFCPROJECT('${guid('p')}',$,'Casa de las cien fotos',$,$,$,$,(${ctx}),${units})`)
  // In Sants, Barcelona, so that the photos of a phone fall on it.
  put(`IFCMAPCONVERSION(${ctx},${put("IFCPROJECTEDCRS('EPSG:25831','ETRS89 / UTM 31N','ETRS89',$,'UTM','31N',$)")},428100.,4581000.,0.,1.,0.,1.)`)
  const site = put(`IFCSITE('${guid('s')}',$,'Solar',$,$,${place([0, 0, 0])},$,$,.ELEMENT.,$,$,$,$,$)`), building = put(`IFCBUILDING('${guid('b')}',$,'Casa',$,$,${place([0, 0, 0])},$,$,.ELEMENT.,$,$,$)`), floor = put(`IFCBUILDINGSTOREY('${guid('f')}',$,'Planta baja',$,$,${place([0, 0, 0])},$,$,.ELEMENT.,0.)`)
  const rel = (k, one, many) => put(`${k}('${guid(k + one + many[0])}',$,$,$,${one},(${many.join()}))`)
  rel('IFCRELAGGREGATES', project, [site]); rel('IFCRELAGGREGATES', site, [building]); rel('IFCRELAGGREGATES', building, [floor])
  const tail = { IFCSLAB: ',.FLOOR.', IFCCOLUMN: ',$', IFCWALL: ',$', IFCWINDOW: ',$,$,$,$,$', IFCDOOR: ',$,$,$,$,$', IFCFURNISHINGELEMENT: '', IFCBUILDINGELEMENTPROXY: ',$' }, ids = [], tasks = []
  const plus = (d, k) => new Date(Date.parse(`${d}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10)
  for (const x of HOUSE) {
    const [w, d, h] = [0, 1, 2].map((i) => x.to[i] - x.from[i]), ink = put(`IFCCOLOURRGB($,${x.ink.map((c) => f(round(c / 255))).join()})`), style = put(`IFCSURFACESTYLE($,.BOTH.,(${put(`IFCSURFACESTYLERENDERING(${ink},0.,$,$,$,$,$,$,.NOTDEFINED.)`)}))`)
    const solid = put(`IFCEXTRUDEDAREASOLID(${put(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${put(`IFCAXIS2PLACEMENT2D(${point(w / 2, d / 2)},$)`)},${f(w)},${f(d)})`)},${ax},${up},${f(h)})`); put(`IFCSTYLEDITEM(${solid},(${style}),$)`)
    const id = put(`${x.c}('${guid(x.g)}',$,${txt(x.g)},$,$,${place(x.from)},${put(`IFCPRODUCTDEFINITIONSHAPE($,$,(${put(`IFCSHAPEREPRESENTATION(${ctx},'Body','SweptSolid',(${solid}))`)}))`)},${txt(x.g.toUpperCase())}${tail[x.c]})`); ids.push(id)
    // Built in the three days before it is seen finished.
    if (x.on < 0) continue
    const time = put(`IFCTASKTIME($,.PREDICTED.,$,.WORKTIME.,'P3D','${plus(DAYS[x.on], -3)}T08:00:00','${plus(DAYS[x.on], -1)}T18:00:00',$,$,$,$,$,$,$,$,$,$,$,$,$)`), task = put(`IFCTASK('${guid(`t${x.g}`)}',$,${txt(`Hacer ${x.g}`)},$,$,'T${tasks.length + 1}',$,$,$,.F.,$,${time},.CONSTRUCTION.)`); tasks.push(task)
    put(`IFCRELASSIGNSTOPRODUCT('${guid(`r${x.g}`)}',$,$,$,(${task}),$,${id})`)
  }
  put(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${guid('in')}',$,$,$,(${ids.join()}),${floor})`)
  const plan = put(`IFCWORKSCHEDULE('${guid('w')}',$,'Programa de la casa',$,$,'P1','2026-09-01T00:00:00',$,$,$,$,'2026-09-01T00:00:00','2026-12-15T00:00:00',.PLANNED.)`)
  put(`IFCRELASSIGNSTOCONTROL('${guid('c')}',$,$,$,(${tasks.join()}),$,${plan})`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(`${dir}/CASA-CIEN-ZZ-XX-M3-A-0001-P01.ifc`, `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [DesignTransferView]','Made up to try the photos: not a real job'),'2;1');\nFILE_NAME('casa','2026-12-27T00:00:00',(''),(''),'truth.mjs','made-up','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${l.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`)
}
console.log(`${photos.length} photos (${hundred} of the hundred), groups ${Object.entries(groups).map(([k, v]) => `${k} ${v.length}`).join(', ')}`)
