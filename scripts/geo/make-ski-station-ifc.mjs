#!/usr/bin/env node
// Writes a small INVENTED IFC4 model of a gondola base station, to prove what the map does
// when a user's model stands where a mapped lift begins. Not a real building, no real brand.
//
//   node scripts/geo/make-ski-station-ifc.mjs --out /tmp/x.ifc --lat 42.5761147 --lon 1.6683711 --elevation 1800 --heading 193
//
// lat/lon: under the wheel. heading: compass direction the line leaves in.
// --site-lat/--site-lon: the project's own origin, when it is not under the wheel.
import { writeFileSync } from 'node:fs'

const args = {}
for (let i = 2; i + 1 < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1]
const lat = Number(args.lat ?? 42.5761147), lon = Number(args.lon ?? 1.6683711), elev = Number(args.elevation ?? 1800)
const siteLat = Number(args['site-lat'] ?? lat), siteLon = Number(args['site-lon'] ?? lon)
const heading = (Number(args.heading ?? 193) * Math.PI) / 180

const out = []
const add = (s) => { out.push(`#${out.length + 1}=${s};`); return `#${out.length}` }
const n = (v) => { const s = String(Math.round(v * 1e6) / 1e6); return s.includes('.') ? s : `${s}.` }
let serial = 0
const guid = () => `0InventedSki${String(++serial).padStart(10, '0')}`
const pt = (...v) => add(`IFCCARTESIANPOINT((${v.map(n).join(',')}))`)
const dir = (...v) => add(`IFCDIRECTION((${v.map(n).join(',')}))`)
const dms = (v) => {
  const t = Math.round(Math.abs(v) * 3600e6), s = v < 0 ? -1 : 1
  return `(${[Math.floor(t / 3600e6), Math.floor(t / 60e6) % 60, Math.floor(t / 1e6) % 60, t % 1e6].map((x) => s * x).join(',')})`
}

const origin = pt(0, 0, 0), up = dir(0, 0, 1), east = dir(1, 0, 0)
const world = add(`IFCAXIS2PLACEMENT3D(${origin},${up},${east})`)
const context = add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-5,${world},${dir(0, 1)})`)
const siUnits = [['LENGTHUNIT', 'METRE'], ['AREAUNIT', 'SQUARE_METRE'], ['VOLUMEUNIT', 'CUBIC_METRE'], ['PLANEANGLEUNIT', 'RADIAN']]
const units = add(`IFCUNITASSIGNMENT((${siUnits.map(([u, m]) => add(`IFCSIUNIT(*,.${u}.,$,.${m}.)`)).join(',')}))`)
const project = add(`IFCPROJECT('${guid()}',$,'INVENTED test model: gondola base station','Invented by a script for testing. Not a real building.',$,$,$,(${context}),${units})`)
const sitePlace = add(`IFCLOCALPLACEMENT($,${world})`)
const site = add(`IFCSITE('${guid()}',$,'Invented site',$,$,${sitePlace},$,$,.ELEMENT.,${dms(siteLat)},${dms(siteLon)},${n(elev)},$,$)`)
// The building's own +y is the way the line leaves.
const wheelAt = pt((lon - siteLon) * 111320 * Math.cos((lat * Math.PI) / 180), (lat - siteLat) * 110574, 0)
const turned = add(`IFCAXIS2PLACEMENT3D(${wheelAt},${up},${dir(Math.cos(heading), -Math.sin(heading), 0)})`)
const place = add(`IFCLOCALPLACEMENT(${sitePlace},${turned})`)
const building = add(`IFCBUILDING('${guid()}',$,'Gondola base station (invented)',$,$,${place},$,$,.ELEMENT.,$,$,$)`)
const storey = add(`IFCBUILDINGSTOREY('${guid()}',$,'Platform',$,$,${place},$,$,.ELEMENT.,0.)`)

const style = (name, r, g, b, clear = 0) => {
  const c = add(`IFCCOLOURRGB($,${n(r)},${n(g)},${n(b)})`)
  return add(`IFCSURFACESTYLE('${name}',.BOTH.,(${add(`IFCSURFACESTYLESHADING(${c},${n(clear)})`)}))`)
}
const CONCRETE = style('concrete', 0.66, 0.66, 0.64), WOOD = style('larch', 0.55, 0.38, 0.24), GLASS = style('glass', 0.45, 0.62, 0.7, 0.55)
const METAL = style('metal', 0.32, 0.35, 0.38), ROOF = style('roof', 0.28, 0.3, 0.33)

const elements = []
// A profile in the xy plane pushed up from z0; or, with `along`, an xz profile pushed towards +y from y0.
function solid(type, name, pts, z0, h, look, tail, along) {
  const ring = add(`IFCPOLYLINE((${[...pts, pts[0]].map((p) => pt(...p)).join(',')}))`)
  const profile = add(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${ring})`)
  const at = along === undefined
    ? add(`IFCAXIS2PLACEMENT3D(${pt(0, 0, z0)},${up},${east})`)
    : add(`IFCAXIS2PLACEMENT3D(${pt(0, along + h, z0)},${dir(0, -1, 0)},${east})`)
  const s = add(`IFCEXTRUDEDAREASOLID(${profile},${at},${up},${n(h)})`)
  add(`IFCSTYLEDITEM(${s},(${look}),$)`)
  const rep = add(`IFCSHAPEREPRESENTATION(${context},'Body','SweptSolid',(${s}))`)
  const shape = add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${rep}))`)
  elements.push(add(`${type}('${guid()}',$,'${name}',$,$,${place},${shape},$${tail})`))
}
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

const W = 9, BACK = -13, FRONT = 15
solid('IFCSLAB', 'Platform slab', rect(-W, BACK, W, FRONT), -0.6, 0.6, CONCRETE, ',.BASESLAB.')
solid('IFCWALL', 'Back wall', rect(-W, BACK, W, BACK + 0.35), 0, 7, WOOD, ',.STANDARD.')
for (const s of [-1, 1]) {
  const x = s * W, i = x - s * 0.35, g = x - s * 0.15
  solid('IFCWALL', 'Side wall', rect(Math.min(x, i), BACK, Math.max(x, i), 2), 0, 7, WOOD, ',.STANDARD.')
  solid('IFCBUILDINGELEMENTPROXY', 'Side glazing', rect(Math.min(x, g), 2, Math.max(x, g), FRONT - 1), 0.4, 6.4, GLASS, ',.NOTDEFINED.')
  for (const y of [2, 8, FRONT - 0.8]) solid('IFCCOLUMN', 'Column', rect(x - 0.3, y - 0.3, x + 0.3, y + 0.3), 0, 7, METAL, ',.COLUMN.')
}
solid('IFCROOF', 'Roof', [[-W - 1.4, 0], [W + 1.4, 0], [W + 1.4, 0.45], [0, 2.6], [-W - 1.4, 0.45]], 7, FRONT - BACK + 3, ROOF, ',.GABLE_ROOF.', BACK - 1)
const wheel = Array.from({ length: 24 }, (_, i) => [2.9 * Math.cos((i / 12) * Math.PI), 2.9 * Math.sin((i / 12) * Math.PI)])
solid('IFCBUILDINGELEMENTPROXY', 'Drive bullwheel', wheel, 4.85, 0.3, METAL, ',.NOTDEFINED.')
solid('IFCCOLUMN', 'Drive mast', rect(-0.7, -0.7, 0.7, 0.7), 0, 4.85, METAL, ',.COLUMN.')
solid('IFCBUILDINGELEMENTPROXY', 'Control room', rect(-W + 0.6, BACK + 0.6, -W + 4.2, BACK + 5), 0, 2.8, GLASS, ',.NOTDEFINED.')

add(`IFCRELAGGREGATES('${guid()}',$,$,$,${project},(${site}))`)
add(`IFCRELAGGREGATES('${guid()}',$,$,$,${site},(${building}))`)
add(`IFCRELAGGREGATES('${guid()}',$,$,$,${building},(${storey}))`)
add(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${guid()}',$,$,$,(${elements.join(',')}),${storey})`)

const file = args.out ?? 'invented-gondola-station.ifc'
writeFileSync(file, [
  'ISO-10303-21;', 'HEADER;',
  "FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]','INVENTED test model - not a real building'),'2;1');",
  "FILE_NAME('invented-gondola-station.ifc','2026-12-24T00:00:00',('make-ski-station-ifc.mjs'),('invented'),'','','');",
  "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...out, 'ENDSEC;', 'END-ISO-10303-21;', '',
].join('\n'))
console.log(file, out.length, 'entities')
