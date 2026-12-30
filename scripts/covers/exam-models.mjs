// Buildings made for the exam of the covers (exam.mjs), each with something that
// hurts: a drain in a building of five floors, a pipe under a slab, a room
// without windows, red walls, a file with map coordinates. Written here and not
// kept as files, so nobody's model is in the repository.
//
// Runs in the page. Metres: x to the east, y to the north, z up.

const SET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
export function idOf(key) {
  let out = ''
  for (let i = 0; i < 22; i++) { let h = 0x811c9dc5 ^ (i * 0x9e3779b1); for (let k = 0; k < key.length; k++) h = Math.imul(h ^ key.charCodeAt(k), 0x01000193) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; out += SET[(h >>> 7) % (i ? 64 : 4)] }
  return out
}
const num = (x) => { const s = String(Math.round(x * 1e5) / 1e5); return /[.e]/.test(s) ? s : `${s}.` }, pt = (l) => `(${l.map(num).join(',')})`

/** parts: { key, cls, at: corner, size, storey, colour?, none?: no shape, turn?: degrees }. `shift`: where the file puts it all. */
export function ifcOf(parts, storeys, shift = [0, 0, 0]) {
  const l = [], add = (x) => { l.push(x); return `#${l.length}` }, colours = new Map()
  const unit = add('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)'), units = add(`IFCUNITASSIGNMENT((${unit}))`), zero = add('IFCCARTESIANPOINT((0.,0.,0.))'), axis = add(`IFCAXIS2PLACEMENT3D(${zero},$,$)`), up = add('IFCDIRECTION((0.,0.,1.))')
  const ctx = add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${axis},$)`), project = add(`IFCPROJECT('${idOf('project')}',$,'Exam',$,$,$,$,(${ctx}),${units})`)
  const flat = add('IFCCARTESIANPOINT((0.,0.))'), plane = add(`IFCAXIS2PLACEMENT2D(${flat},$)`), base = add(`IFCLOCALPLACEMENT($,${add(`IFCAXIS2PLACEMENT3D(${add(`IFCCARTESIANPOINT(${pt(shift)})`)},$,$)`)})`)
  const site = add(`IFCSITE('${idOf('site')}',$,'Site',$,$,${base},$,$,.ELEMENT.,$,$,$,$,$)`), house = add(`IFCBUILDING('${idOf('building')}',$,'Building',$,$,${base},$,$,.ELEMENT.,$,$,$)`)
  const floors = storeys.map(([name, z]) => add(`IFCBUILDINGSTOREY('${idOf(`storey ${name}`)}',$,'${name}',$,$,${base},$,$,.ELEMENT.,${num(z)})`)), inside = storeys.map(() => []), spaces = storeys.map(() => [])
  const colourOf = (c) => { const k = c.join(); if (!colours.has(k)) colours.set(k, add(`IFCSURFACESTYLE($,.BOTH.,(${add(`IFCSURFACESTYLERENDERING(${add(`IFCCOLOURRGB($,${num(c[0])},${num(c[1])},${num(c[2])})`)},${num(1 - (c[3] ?? 1))},$,$,$,$,$,$,.NOTDEFINED.)`)}))`)); return colours.get(k) }
  for (const p of parts) {
    const [x, y, z] = p.at, [w, d, h] = p.size, a = ((p.turn ?? 0) * Math.PI) / 180
    let shape = '$'
    if (!p.none) {
      const solid = add(`IFCEXTRUDEDAREASOLID(${add(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${plane},${num(w)},${num(d)})`)},${axis},${up},${num(h)})`); if (p.colour) add(`IFCSTYLEDITEM(${solid},(${colourOf(p.colour)}),$)`)
      shape = add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${add(`IFCSHAPEREPRESENTATION(${ctx},'Body','SweptSolid',(${solid}))`)}))`)
    }
    const at = add(`IFCCARTESIANPOINT(${pt([x + w / 2, y + d / 2, z])})`), place = add(`IFCLOCALPLACEMENT(${base},${add(`IFCAXIS2PLACEMENT3D(${at},${a ? `${up},${add(`IFCDIRECTION(${pt([Math.cos(a), Math.sin(a), 0])})`)}` : '$,$'})`)})`)
    const more = { IFCDOOR: ',$,$,$,$,$,$', IFCWINDOW: ',$,$,$,$,$,$', IFCSPACE: ',$,.ELEMENT.,$,$', IFCGEOGRAPHICELEMENT: ',$,.TERRAIN.' }[p.cls] ?? ',$,$'
    ;(p.cls === 'IFCSPACE' ? spaces : inside)[p.storey ?? 0].push(add(`${p.cls}('${idOf(p.key)}',$,'${p.key}',$,$,${place},${shape}${more})`))
  }
  add(`IFCRELAGGREGATES('${idOf('r1')}',$,$,$,${project},(${site}))`); add(`IFCRELAGGREGATES('${idOf('r2')}',$,$,$,${site},(${house}))`); add(`IFCRELAGGREGATES('${idOf('r3')}',$,$,$,${house},(${floors.join()}))`)
  inside.forEach((x, i) => { if (x.length) add(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${idOf(`in ${i}`)}',$,$,$,(${x.join()}),${floors[i]})`) }); spaces.forEach((x, i) => { if (x.length) add(`IFCRELAGGREGATES('${idOf(`sp ${i}`)}',$,$,$,${floors[i]},(${x.join()}))`) })
  return ['ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('exam.ifc','2026-01-01T09:00:00',(''),(''),'','','');", "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...l.map((x, i) => `#${i + 1}=${x};`), 'ENDSEC;', 'END-ISO-10303-21;'].join('\n')
}

const FLOORS = [['Basement', -3.4], ['P00', 0], ['P01', 3.4], ['P02', 6.8], ['P03', 10.2], ['P04', 13.6]]
/** Offices of five floors and a basement: 42 × 16 m, a corridor in the middle and rooms on both sides. `red`: of red brick; `second`: the version after. */
export function offices({ red = false, second = false } = {}) {
  const l = [], W = 42, D = 16, H = 3.4, T = 0.3, wall = red ? [0.72, 0.22, 0.16] : [0.88, 0.85, 0.78], glass = [0.55, 0.7, 0.8, 0.35], inner = [0.93, 0.92, 0.9], concrete = [0.7, 0.7, 0.68], wood = [0.55, 0.38, 0.24]
  const add = (key, cls, storey, at, size, colour, more) => l.push({ key, cls, storey, at: [at[0], at[1], at[2] + FLOORS[storey][1]], size, colour, ...more })
  for (let i = 0; i < 8; i++) for (const j of [0, 1, 2]) add(`F-${i}${j}`, 'IFCFOOTING', 0, [i * 6 - 0.9, j * 7.85 - 0.9, -0.8], [1.8, 1.8, 0.6], concrete)
  for (let s = 0; s < 6; s++) {
    add(`S-${s}`, 'IFCSLAB', s, [0, 0, -0.25], [W, D, 0.25], concrete)
    for (let i = 0; i < 8; i++) for (const j of [0, 1, 2]) add(`C-${s}${i}${j}`, 'IFCCOLUMN', s, [Math.min(W - 0.7, Math.max(0.35, i * 6 - 0.17)), [0.35, 7.8, D - 0.7][j], 0], [0.35, 0.35, H - 0.25], concrete)
    const b = s ? wall : concrete
    add(`WS-${s}`, 'IFCWALL', s, [0, 0, 0], [W, T, H - 0.25], b); add(`WN-${s}`, 'IFCWALL', s, [0, D - T, 0], [W, T, H - 0.25], b); add(`WW-${s}`, 'IFCWALL', s, [0, T, 0], [T, D - 2 * T, H - 0.25], b); add(`WE-${s}`, 'IFCWALL', s, [W - T, T, 0], [T, D - 2 * T, H - 0.25], b)
    if (s) for (let i = 0; i < 14; i++) for (const y of [-0.03, D - T - 0.03]) if (!(s === 1 && y < 0 && i === 6)) add(`V-${s}${y < 0 ? 'S' : 'N'}${i}`, 'IFCWINDOW', s, [i * 3 + 0.75, y, 0.9], [1.5, T + 0.06, 1.5], glass)
    for (const y of [6.6, 9.1]) add(`I-${s}${y}`, 'IFCWALL', s, [T, y, 0], [W - 2 * T, 0.12, H - 0.25], inner)
    for (let i = 1; i < 7; i++) { add(`IS-${s}${i}`, 'IFCWALL', s, [i * 6 - 0.06, T, 0], [0.12, 6.6 - T, H - 0.25], inner); add(`IN-${s}${i}`, 'IFCWALL', s, [i * 6 - 0.06, 9.22, 0], [0.12, D - T - 9.22, H - 0.25], inner) }
    for (let i = 0; i < 7; i++) { add(`D-${s}S${i}`, 'IFCDOOR', s, [i * 6 + 2.4, 6.57, 0], [0.9, 0.18, 2.1], wood); add(`D-${s}N${i}`, 'IFCDOOR', s, [i * 6 + 2.4, 9.07, 0], [0.9, 0.18, 2.1], wood); if (s) add(`T-${s}${i}`, 'IFCFURNITURE', s, [i * 6 + 2, 2.4, 0], [1.6, 0.8, 0.74], wood); add(`R-${s}${i}`, 'IFCSPACE', s, [i * 6 + 0.1, T, 0], [5.8, 6.2, H - 0.3]) }
    // A closed room in the middle of the corridor: nothing of it is seen from the street.
    add(`K-${s}a`, 'IFCWALL', s, [18, 6.72, 0], [0.12, 2.38, H - 0.25], inner); add(`K-${s}b`, 'IFCWALL', s, [21, 6.72, 0], [0.12, 2.38, H - 0.25], inner); add(`KW-${s}`, 'IFCSANITARYTERMINAL', s, [19.2, 6.9, 0], [0.4, 0.6, 0.42], [0.95, 0.95, 0.95])
    add(`G-${s}`, 'IFCDUCTSEGMENT', s, [1, 7.4, H - 0.75], [W - 2, 0.6, 0.35], [0.6, 0.7, 0.75])
    for (let i = 0; i < 7; i++) add(`GB-${s}${i}`, 'IFCDUCTSEGMENT', s, [i * 6 + 2.9, 1.4, H - 0.7], [0.3, 6, 0.25], [0.6, 0.7, 0.75])
  }
  add('ROOF', 'IFCSLAB', 5, [-0.3, -0.3, H - 0.25], [W + 0.6, D + 0.6, 0.3], concrete); add('ENTRY', 'IFCDOOR', 1, [18.6, -0.04, 0], [1.8, T + 0.08, 2.4], wood)
  add('BEAM', 'IFCBEAM', 2, [0.3, 7.75, H - 0.7], [W - 0.6, 0.3, 0.45], [0.5, 0.5, 0.55]); add('DRAIN', 'IFCWASTETERMINAL', 3, [19.6, 8.2, 0], [0.12, 0.12, 0.03], [0.5, 0.5, 0.5])
  add('PIPE', 'IFCPIPESEGMENT', 0, [3, 4, -0.72], [30, 0.16, 0.16], [0.3, 0.5, 0.4]); add('EMPTY', 'IFCBUILDINGELEMENTPROXY', 2, [0, 0, 0], [1, 1, 1], undefined, { none: true }); add('TILE', 'IFCCOVERING', 3, [24.2, 9.4, -0.0], [5.6, 6, 0.02], [0.8, 0.8, 0.82])
  if (!second) return l
  const gone = new Set(['V-3S5', 'IS-22', 'D-2S1']); return [...l.filter((x) => !gone.has(x.key)).map((x) => (x.key === 'T-23' ? { ...x, at: [x.at[0] + 1.6, x.at[1] + 1.5, x.at[2]] } : x.key === 'IS-24' ? { ...x, at: [x.at[0] + 1.2, x.at[1], x.at[2]] } : x)), { key: 'NEW', cls: 'IFCWALL', storey: 2, at: [9, 0.3, 3.4], size: [0.12, 6.3, 3.15], colour: inner }]
}

/** Nothing in it but what is said. */
export const MADE = {
  offices: () => ifcOf(offices(), FLOORS),
  'offices-2': () => ifcOf(offices({ second: true }), FLOORS),
  brick: () => ifcOf(offices({ red: true }), FLOORS),
  far: () => ifcOf(offices(), FLOORS, [431250.5, 4581900.25, 12]),
  lost: () => ifcOf([...offices(), { key: 'LOST', cls: 'IFCFURNITURE', storey: 1, at: [2900, 1700, 0], size: [1, 1, 1] }], FLOORS),
  columns: () => ifcOf([[0, 0], [5, 0], [5, 4], [0, 4]].map(([x, y], i) => ({ key: `C${i}`, cls: 'IFCCOLUMN', storey: 0, at: [x, y, 0], size: [0.3, 0.3, 3] })), [['P00', 0]]),
  land: () => ifcOf(Array.from({ length: 144 }, (_, i) => { const x = i % 12, y = Math.floor(i / 12); return { key: `L${i}`, cls: 'IFCGEOGRAPHICELEMENT', storey: 0, at: [x * 10, y * 10, -4], size: [10, 10, 4 + 2.2 * Math.sin(x / 2.5) + 1.8 * Math.cos(y / 3)], colour: [0.55, 0.6, 0.4] } }), [['P00', 0]]),
  road: () => ifcOf([...Array.from({ length: 60 }, (_, i) => ({ key: `RD${i}`, cls: 'IFCSLAB', storey: 0, at: [i * 20, 0, 0], size: [20, 9, 0.3], colour: [0.35, 0.35, 0.36] })), ...Array.from({ length: 60 }, (_, i) => ({ key: `RL${i}`, cls: 'IFCRAILING', storey: 0, at: [i * 20, 9, 0.3], size: [20, 0.15, 0.8], colour: [0.7, 0.7, 0.72] })), { key: 'GULLY', cls: 'IFCWASTETERMINAL', storey: 0, at: [604, 0.4, 0.3], size: [0.5, 0.4, 0.05], colour: [0.2, 0.2, 0.2] }], [['Road', 0]]),
  pipes: () => ifcOf([...Array.from({ length: 6 }, (_, i) => ({ key: `P${i}`, cls: 'IFCPIPESEGMENT', storey: 0, at: [0, i * 3, 3 + (i % 2) * 0.4], size: [40, 0.1, 0.1], colour: [0.2, 0.5, 0.55] })), ...Array.from({ length: 14 }, (_, i) => ({ key: `Q${i}`, cls: 'IFCPIPESEGMENT', storey: 0, at: [i * 3, 0, 3.2], size: [0.08, 15, 0.08], colour: [0.8, 0.4, 0.3] })), { key: 'VALVE', cls: 'IFCVALVE', storey: 0, at: [20.9, 6, 3.1], size: [0.25, 0.2, 0.3], colour: [0.2, 0.2, 0.2] }], [['P00', 0]]),
}
