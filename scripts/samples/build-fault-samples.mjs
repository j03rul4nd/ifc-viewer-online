// IFC files with one known fault each, for the "why does my IFC…" articles and
// /ifc-sample-files/. Each one is one of our own samples (MIT) with a single
// change, so whatever a program shows differently comes from that change.
//
//   node scripts/samples/build-fault-samples.mjs        # writes public/samples/ifc/fault-*.ifc
//
// Plain text edits of the STEP lines: nothing is re-serialised, GlobalIds stay.
// What each file must show is tested in build-fault-samples.test.ts.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve('public/samples/ifc')
const read = (f) => readFileSync(resolve(DIR, f), 'utf8').replace(/\r\n/g, '\n')

/** Id → { type, args } of the DATA section, one line per entity as our files have it. */
export function parse(text) {
  const lines = text.split('\n'), rows = new Map()
  lines.forEach((l, i) => { const m = /^#(\d+)=([A-Z0-9]+)\((.*)\);\s*$/.exec(l); if (m) rows.set(+m[1], { type: m[2], args: m[3], i }) })
  return { lines, rows }
}
/** Top-level arguments of an entity. */
export function split(args) {
  const out = []; let depth = 0, quoted = false, cur = ''
  for (const c of args) {
    if (c === "'") quoted = !quoted
    if (!quoted && c === '(') depth++
    if (!quoted && c === ')') depth--
    if (!quoted && c === ',' && depth === 0) { out.push(cur); cur = '' } else cur += c
  }
  return [...out, cur]
}
const refs = (args) => [...args.replace(/'[^']*'/g, '').matchAll(/#(\d+)/g)].map((m) => +m[1])
const GEOMETRY = /^IFC(PRODUCTDEFINITIONSHAPE|SHAPEREPRESENTATION|EXTRUDEDAREASOLID|ARBITRARYCLOSEDPROFILEDEF|INDEXEDPOLYCURVE|CARTESIANPOINTLIST2D|DIRECTION|CARTESIANPOINT|AXIS2PLACEMENT3D|QUANTITY[A-Z]+|ELEMENTQUANTITY|PROPERTYSINGLEVALUE)$/

/** The file again, with the entities in `drop` gone and nothing left dangling below them. */
function write({ lines, rows }, name, drop = []) {
  for (const id of drop) rows.delete(id)
  for (;;) {
    const used = new Set([...rows.values()].flatMap((r) => refs(r.args)))
    const loose = [...rows].filter(([id, r]) => GEOMETRY.test(r.type) && !used.has(id))
    if (!loose.length) break
    for (const [id] of loose) rows.delete(id)
  }
  const at = new Map([...rows].map(([id, r]) => [r.i, `#${id}=${r.type}(${r.args});`]))
  return lines.flatMap((l, i) => (/^#\d+=/.test(l) ? (at.has(i) ? [at.get(i)] : []) : [l])).join('\n')
    .replace(/FILE_NAME\('[^']*'/, `FILE_NAME('${name}'`)
}
const byName = ({ rows }, type, name) => [...rows].find(([, r]) => r.type === type && split(r.args)[2] === `'${name}'`)?.[0]
const set = (f, id, n, value) => { const r = f.rows.get(id), a = split(r.args); a[n] = value; r.args = a.join(',') }
/** The point an element's own placement sits on. */
const point = ({ rows }, id) => { const pl = refs(split(rows.get(id).args)[5])[0], axis = refs(split(rows.get(pl).args)[1])[0]; return refs(split(rows.get(axis).args)[0])[0] }

const PAVILION = 'BCN-IVO-ZZ-XX-M3-A-0001.ifc'
const shaped = (f, keep) => [...f.rows].filter(([, r]) => { const a = split(r.args); return a.length > 6 && f.rows.get(refs(a[6])[0])?.type === 'IFCPRODUCTDEFINITIONSHAPE' && r.type !== keep }).map(([id]) => id)

export const FAULTS = {
  /** Every element, property and storey is there; none has a shape. */
  'fault-no-geometry.ifc'(name) { const f = parse(read(PAVILION)); for (const id of shaped(f)) set(f, id, 6, '$'); return write(f, name) },
  /** Only the three rooms keep a shape: a program that hides IfcSpace shows nothing. */
  'fault-only-spaces.ifc'(name) { const f = parse(read(PAVILION)); for (const id of shaped(f, 'IFCSPACE')) set(f, id, 6, '$'); return write(f, name) },
  /** The building modelled in map coordinates (432 km E, 4,584 km N) with no IfcMapConversion. */
  'fault-far-from-origin.ifc'(name) {
    const f = parse(read(PAVILION)), site = byName(f, 'IFCSITE', 'Poblenou Plot')
    f.rows.get(point(f, site)).args = '(432290.,4584167.,12.5)'
    return write(f, name, [...f.rows].filter(([, r]) => /^IFC(MAPCONVERSION|PROJECTEDCRS)$/.test(r.type)).map(([id]) => id))
  },
  /** One door 50 km east of the rest: "zoom to fit" turns the building into a dot. */
  'fault-stray-element.ifc'(name) {
    const f = parse(read(PAVILION)), p = f.rows.get(point(f, byName(f, 'IFCDOOR', 'Core Door - Level 01')))
    const [x, y, z] = p.args.slice(1, -1).split(',')
    p.args = `(${+x + 50000}.,${y},${z})`.replace(/(\.\d+)\.,/, '$1,')
    return write(f, name)
  },
  /** The first 60 % of the file, as an interrupted download leaves it. */
  'fault-cut-short.ifc'(name) { const t = read(PAVILION).replace(/FILE_NAME\('[^']*'/, `FILE_NAME('${name}'`); return t.slice(0, Math.floor(t.length * 0.6)) },
  /** Four walls, the door and the stair of Level 02 listed under Level 01. Nothing moves in 3D. */
  'fault-wrong-storey.ifc'(name) {
    const f = parse(read(PAVILION)), stay = (id) => /'Core .* - Level 02'/.test(f.rows.get(id).args)
    const rel = (storey) => [...f.rows].find(([, r]) => r.type === 'IFCRELCONTAINEDINSPATIALSTRUCTURE' && refs(r.args).at(-1) === byName(f, 'IFCBUILDINGSTOREY', storey))[0]
    const from = rel('Level 02'), to = rel('Level 01'), ids = refs(split(f.rows.get(from).args)[4]), moved = ids.filter(stay)
    set(f, from, 4, `(${ids.filter((i) => !stay(i)).map((i) => `#${i}`)})`)
    set(f, to, 4, `(${[...refs(split(f.rows.get(to).args)[4]), ...moved].map((i) => `#${i}`)})`)
    return write(f, name)
  },
  /** The steel hall without a single weight: same parts, profiles and lengths. */
  'fault-steel-no-weight.ifc'(name) {
    const f = parse(read('steel-hall.ifc'))
    const gone = [...f.rows].filter(([, r]) => r.type === 'IFCQUANTITYWEIGHT' || (r.type === 'IFCPROPERTYSINGLEVALUE' && /^'Weight'/.test(r.args))).map(([id]) => id), is = new Set(gone)
    for (const r of f.rows.values()) if (/^IFC(ELEMENTQUANTITY|PROPERTYSET)$/.test(r.type)) { const a = split(r.args), n = a.length - 1; a[n] = `(${refs(a[n]).filter((i) => !is.has(i)).map((i) => `#${i}`)})`; r.args = a.join(',') }
    return write(f, name, gone)
  },
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const [name, build] of Object.entries(FAULTS)) { const text = build(name); writeFileSync(resolve(DIR, name), text); console.log(name, `${(text.length / 1024).toFixed(0)} KB`) }
}
