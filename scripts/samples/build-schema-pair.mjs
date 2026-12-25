// The same planter written twice: as IFC2x3 and as IFC4, for /blog/ifc2x3-vs-ifc4/.
//
//   node scripts/samples/build-schema-pair.mjs
//
// One round concrete planter on a storey, 40 facets around. Same points, same
// faces, same GlobalIds, same names in both files. Only the way the shape is
// written changes: IFC2x3 has no tessellated face set, so every face needs a
// loop, a bound and a face (IfcFacetedBrep); IFC4 lists the points once and each
// face by its point numbers (IfcPolygonalFaceSet).
//
// The `extruded` variant is the control: a plain cylinder drawn as a circle and a
// height, which both schemas write with the same lines. It is not published.
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve('public/samples/ifc')
export const AROUND = 40
/** Outline of half the planter, metres: [radius, height], from the outside of the base over the rim to the inside. */
export const OUTLINE = [[0.3, 0], [0.36, 0.05], [0.43, 0.15], [0.48, 0.27], [0.505, 0.4], [0.5, 0.52], [0.47, 0.63], [0.45, 0.7], [0.47, 0.76], [0.52, 0.8], [0.47, 0.8], [0.42, 0.75], [0.4, 0.68], [0.42, 0.6], [0.45, 0.5], [0.45, 0.4], [0.42, 0.28], [0.36, 0.18], [0.28, 0.12]]

/** Points (3 decimals, millimetres) and faces (point numbers from 1), outward. */
export function shape() {
  const points = OUTLINE.flatMap(([r, z]) => Array.from({ length: AROUND }, (_, i) => {
    const a = (2 * Math.PI * i) / AROUND
    return [r * Math.cos(a), r * Math.sin(a), z].map((v) => +v.toFixed(3) + 0)
  }))
  const at = (ring, i) => ring * AROUND + (i % AROUND) + 1
  const faces = [Array.from({ length: AROUND }, (_, i) => at(0, AROUND - 1 - i))]
  for (let r = 0; r < OUTLINE.length - 1; r++) for (let i = 0; i < AROUND; i++) {
    // Two triangles: four points rounded to the millimetre are not exactly flat.
    faces.push([at(r, i), at(r, i + 1), at(r + 1, i + 1)], [at(r, i), at(r + 1, i + 1), at(r + 1, i)])
  }
  faces.push(Array.from({ length: AROUND }, (_, i) => at(OUTLINE.length - 1, i)))
  return { points, faces }
}

const real = (v) => (Number.isInteger(v) ? `${v}.` : `${v}`)
const point = (p) => `(${p.map(real).join(',')})`

/** The STEP text. `schema`: IFC2X3 or IFC4. */
export function build(schema, { extruded = false } = {}) {
  const old = schema === 'IFC2X3', lines = []
  const add = (s) => { lines.push(s); return `#${lines.length}` }
  // IFC2x3 asks every rooted entity for an owner history; IFC4 does not.
  const owner = old ? (() => {
    const person = add("IFCPERSON($,$,'IFC Viewer Online',$,$,$,$,$)"), org = add("IFCORGANIZATION($,'IFC Viewer Online',$,$,$)")
    const who = add(`IFCPERSONANDORGANIZATION(${person},${org},$)`), app = add(`IFCAPPLICATION(${org},'1','build-schema-pair','IVO')`)
    return add(`IFCOWNERHISTORY(${who},${app},$,.ADDED.,$,$,$,1766534400)`)
  })() : '$'
  const origin = add('IFCCARTESIANPOINT((0.,0.,0.))'), axes = add(`IFCAXIS2PLACEMENT3D(${origin},$,$)`)
  const context = add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${axes},$)`)
  const units = add(`IFCUNITASSIGNMENT((${add('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)')},${add('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)')}))`)
  const project = add(`IFCPROJECT('0PlanterProject00000AA',${owner},'Schema comparison',$,$,$,$,(${context}),${units})`)
  const placed = (parent) => add(`IFCLOCALPLACEMENT(${parent},${axes})`)
  const p1 = placed('$'), site = add(`IFCSITE('0PlanterSite0000000AAA',${owner},'Site',$,$,${p1},$,$,.ELEMENT.,$,$,$,$,$)`)
  const p2 = placed(p1), building = add(`IFCBUILDING('0PlanterBuilding0000AA',${owner},'Building',$,$,${p2},$,'Building',.ELEMENT.,$,$,$)`)
  const p3 = placed(p2), storey = add(`IFCBUILDINGSTOREY('0PlanterStorey000000AA',${owner},'Ground Floor',$,$,${p3},$,'Ground Floor',.ELEMENT.,0.)`)
  add(`IFCRELAGGREGATES('0PlanterRelSite00000AA',${owner},$,$,${project},(${site}))`)
  add(`IFCRELAGGREGATES('0PlanterRelBuild0000AA',${owner},$,$,${site},(${building}))`)
  add(`IFCRELAGGREGATES('0PlanterRelStorey000AA',${owner},$,$,${building},(${storey}))`)

  let item, kind
  if (extruded) {
    const flat = add(`IFCAXIS2PLACEMENT2D(${add('IFCCARTESIANPOINT((0.,0.))')},$)`)
    item = add(`IFCEXTRUDEDAREASOLID(${add(`IFCCIRCLEPROFILEDEF(.AREA.,$,${flat},0.5)`)},${axes},${add('IFCDIRECTION((0.,0.,1.))')},0.8)`)
    kind = 'SweptSolid'
  } else {
    const { points, faces } = shape()
    if (old) {
      const ref = points.map((p) => add(`IFCCARTESIANPOINT(${point(p)})`))
      const ids = faces.map((f) => add(`IFCFACE((${add(`IFCFACEOUTERBOUND(${add(`IFCPOLYLOOP((${f.map((n) => ref[n - 1]).join(',')}))`)},.T.)`)}))`))
      item = add(`IFCFACETEDBREP(${add(`IFCCLOSEDSHELL((${ids.join(',')}))`)})`)
      kind = 'Brep'
    } else {
      const list = add(`IFCCARTESIANPOINTLIST3D((${points.map(point).join(',')}))`)
      const ids = faces.map((f) => add(`IFCINDEXEDPOLYGONALFACE((${f.join(',')}))`))
      item = add(`IFCPOLYGONALFACESET(${list},.T.,(${ids.join(',')}),$)`)
      kind = 'Tessellation'
    }
  }
  const body = add(`IFCSHAPEREPRESENTATION(${context},'Body','${kind}',(${item}))`)
  const planter = add(`IFCFURNISHINGELEMENT('0PlanterElement00000AA',${owner},'Planter',$,$,${placed(p3)},${add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${body}))`)},$)`)
  add(`IFCRELCONTAINEDINSPATIALSTRUCTURE('0PlanterRelInside000AA',${owner},$,$,(${planter}),${storey})`)

  return `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('ViewDefinition [${old ? 'CoordinationView_V2.0' : 'ReferenceView_V1.2'}]'),'2;1');
FILE_NAME('planter-${schema.toLowerCase()}.ifc','2026-12-24T00:00:00',('IFC Viewer Online'),('IFC Viewer Online'),'scripts/samples/build-schema-pair.mjs','IFC Viewer Online','');
FILE_SCHEMA(('${schema}'));
ENDSEC;
DATA;
${lines.map((l, i) => `#${i + 1}=${l};`).join('\n')}
ENDSEC;
END-ISO-10303-21;
`
}

export const PAIR = { 'planter-ifc2x3.ifc': () => build('IFC2X3'), 'planter-ifc4.ifc': () => build('IFC4') }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [name, make] of Object.entries(PAIR)) { writeFileSync(join(DIR, name), make()); console.log(name, make().length) }
}
