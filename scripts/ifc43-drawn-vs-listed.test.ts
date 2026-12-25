// @vitest-environment node
// ─── IFC 4.3: what the viewer draws and what it only lists ────────────────────
// Pins the table in /blog/ifc-4-3-infrastructure-explained/. If one of these
// fails because the viewer learnt something new, good: update the article.
//
// The real pipeline: web-ifc and fragments' IfcImporter with the classes and
// settings of src/workers/ifc-parser.worker.ts, and the spatial tree of
// src/workers/validator.worker.ts, which is the tree the visitor sees. The
// files here are synthetic (one box per class), so the test needs no network.
// The numbers in the article were read the same way on 2026-12-24 from:
//
//  • buildingSMART/Certification-datasets, "IFC 4.3.2.0 (IFC 4.3 ADD2)/Simple-Scene",
//    CC BY 4.0. Road: 16 IfcCourse, 16 IfcEarthworksFill, 20 IfcSurfaceFeature.
//    Rail: 66 IfcTrackElement, 4 IfcRail, 2 IfcCourse. Bridge: 48 elements.
//    Every one drawn; the ten files give 0 errors in the validator.
//  • buildingSMART/ifc-gherkin-rules at ce6f708, test/files, MIT.
//    SPS/sps005/pass-…: 5 IfcBeam, IfcSlab, 2 IfcRailing drawn (all
//    IfcSectionedSolidHorizontal); IfcAlignment and 3 IfcReferent listed.
//    ALS/als008/pass-…: 2 IfcSignal left out and reported (web-ifc misreads
//    their height; scripts/undrawn-elements.test.ts).
//  • buildingSMART/IFC4.x-IF (Implementers Forum), no licence stated, so only
//    linked to: 2 IfcSign placed by distance on a plan curve land beside their
//    chambers (BC003_ALX4); 2 sleepers placed on an IfcSegmentedReferenceCurve
//    (cant) are left out and reported, their mesh twin is at 425 m; the 6
//    SectionedSolidHorizontal-N files come out empty.

import { beforeAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { IfcAPI } from 'web-ifc'
import { IfcImporter, SingleThreadedFragmentsModel } from '@thatopen/fragments'
import { addImporterClasses } from '../src/lib/ifc-importer-classes'

const WASM = path.join(process.cwd(), 'node_modules', 'web-ifc') + '/'
type Node = { ifcClass: string; name: string; children?: Node[]; containedElements?: Node[] }
type Reply = { type: string; id: string; tree?: Node[]; message?: string }
const replies: Reply[] = []
const worker = globalThis as unknown as { self: unknown; postMessage: (m: Reply) => void; onmessage: (e: { data: unknown }) => void }

beforeAll(async () => {
  const setPath = IfcAPI.prototype.SetWasmPath
  IfcAPI.prototype.SetWasmPath = function (this: IfcAPI) { return setPath.call(this, WASM, true) }
  worker.self = globalThis
  worker.postMessage = (m) => { replies.push(m) }
  await import('../src/workers/validator.worker')
}, 120_000)

const guid = (n: number) => `0YvctVUKr0kugbFTf5${String(n).padStart(4, '0')}`
/** A site with one 1 m box per class, plus whatever `extra` adds. */
function file(classes: [cls: string, tail: string][], extra: string[] = [], contained: number[] = []): Uint8Array {
  const boxes = classes.map(([cls, tail], i) => `#${100 + i}=${cls}('${guid(100 + i)}',$,'${cls} 1',$,$,#20,#33${tail});`)
  const ids = [...classes.map((_, i) => 100 + i), ...contained].map((n) => `#${n}`)
  return new TextEncoder().encode(['ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('t.ifc','2026-01-01T00:00:00',(''),(''),'','','');", "FILE_SCHEMA(('IFC4X3_ADD2'));", 'ENDSEC;', 'DATA;',
    `#1=IFCPROJECT('${guid(1)}',$,'P',$,$,$,$,(#10),#5);`, '#5=IFCUNITASSIGNMENT((#6,#7));', '#6=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);', '#7=IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.);',
    "#10=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#12,$);", '#11=IFCCARTESIANPOINT((0.,0.,0.));', '#12=IFCAXIS2PLACEMENT3D(#11,$,$);',
    '#20=IFCLOCALPLACEMENT($,#12);', `#2=IFCSITE('${guid(2)}',$,'Site',$,$,#20,$,$,.ELEMENT.,$,$,$,$,$);`, `#3=IFCRELAGGREGATES('${guid(3)}',$,$,$,#1,(#2));`,
    '#30=IFCRECTANGLEPROFILEDEF(.AREA.,$,$,1.,1.);', '#34=IFCDIRECTION((0.,0.,1.));', '#31=IFCEXTRUDEDAREASOLID(#30,#12,#34,1.);', "#32=IFCSHAPEREPRESENTATION(#10,'Body','SweptSolid',(#31));", '#33=IFCPRODUCTDEFINITIONSHAPE($,$,(#32));',
    ...boxes, ...extra, `#4=IFCRELCONTAINEDINSPATIALSTRUCTURE('${guid(4)}',$,$,$,(${ids.join(',')}),#2);`, 'ENDSEC;', 'END-ISO-10303-21;'].join('\n'))
}

async function convert(bytes: Uint8Array) {
  const importer = new IfcImporter()
  addImporterClasses(importer)
  importer.wasm = { path: WASM, absolute: true }
  importer.webIfcSettings = { ...importer.webIfcSettings, COORDINATE_TO_ORIGIN: false }
  return new SingleThreadedFragmentsModel('m', await importer.process({ bytes }))
}
const drawn = async (bytes: Uint8Array) => {
  const m = await convert(bytes), ids = new Set(m.getItemsWithGeometry() as unknown as number[])
  return Object.entries(m.getItemsOfCategories([/.*/])).filter(([, list]) => list.some((i) => ids.has(i))).map(([c]) => c).sort()
}

let n = 0
async function listed(bytes: Uint8Array): Promise<string[]> {
  const id = `tree${n++}`
  worker.onmessage({ data: { type: 'build-tree', id, buffer: bytes.slice().buffer } })
  for (let i = 0; i < 500 && !replies.some((m) => m.id === id && m.type !== 'tree'); i++) await new Promise((r) => setTimeout(r, 20))
  const out: string[] = []
  const walk = (list: Node[]) => { for (const x of list) { out.push(x.ifcClass.toUpperCase()); walk(x.children ?? []); walk(x.containedElements ?? []) } }
  walk(replies.find((m) => m.id === id && m.type === 'tree')?.tree ?? [])
  return out
}

const T = ',$,$'
const DRAWN: [string, string][] = [['IFCCOURSE', T], ['IFCPAVEMENT', T], ['IFCEARTHWORKSFILL', T], ['IFCEARTHWORKSCUT', T], ['IFCRAIL', T], ['IFCTRACKELEMENT', T], ['IFCSIGN', T], ['IFCBUILTELEMENT', ',$']]
const DEVICES: [string, string][] = [['IFCSIGNAL', T], ['IFCBEARING', T], ['IFCKERB', T], ['IFCMOORINGDEVICE', T], ['IFCNAVIGATIONELEMENT', T], ['IFCGEOTECHNICALSTRATUM', T]]
const names = (list: [string, string][]) => list.map(([c]) => c).sort()

describe('IFC 4.3 in the viewer', () => {
  it('draws and lists pavement, earthworks, track and signs', async () => {
    const f = file(DRAWN)
    expect(await drawn(f)).toEqual(names(DRAWN))
    expect(await listed(f)).toEqual(expect.arrayContaining(names(DRAWN)))
  }, 60_000)

  it('draws and lists signals, bearings, kerbs, marine devices and strata', async () => {
    const f = file(DEVICES)
    expect(await drawn(f)).toEqual(names(DEVICES))
    expect(await listed(f)).toEqual(expect.arrayContaining(names(DEVICES)))
  }, 60_000)

  it('lists an alignment without drawing it, and lists and draws the referent nested under it', async () => {
    const f = (aggregated: boolean) => file([['IFCRAIL', T]], [
      `#50=IFCALIGNMENT('${guid(50)}',$,'Axis 1',$,$,#20,$,$);`, `#51=IFCALIGNMENTHORIZONTAL('${guid(51)}',$,$,$,$,$,$);`,
      `#52=IFCALIGNMENTSEGMENT('${guid(52)}',$,$,$,$,$,$,#53);`, '#54=IFCCARTESIANPOINT((0.,0.));', '#53=IFCALIGNMENTHORIZONTALSEGMENT($,$,#54,0.,0.,0.,100.,$,.LINE.);',
      `#55=IFCRELNESTS('${guid(55)}',$,$,$,#51,(#52));`, `#56=IFCRELNESTS('${guid(56)}',$,$,$,#50,(#51));`,
      `#57=IFCREFERENT('${guid(57)}',$,'0+100',$,$,#20,#33,.STATION.);`, `#58=IFCRELNESTS('${guid(58)}',$,$,$,#50,(#57));`, ...(aggregated ? [`#59=IFCRELAGGREGATES('${guid(59)}',$,$,$,#1,(#50));`] : []),
    ], aggregated ? [] : [50])
    expect(await drawn(f(true))).toEqual(['IFCRAIL', 'IFCREFERENT'])
    // Aggregated to the project or contained in the site: once, either way.
    for (const aggregated of [true, false]) {
      const tree = await listed(f(aggregated))
      expect(tree).toContain('IFCALIGNMENT')
      expect(tree.filter((c) => c === 'IFCREFERENT')).toHaveLength(1)
    }
    // A referent that is contained in the site as well is not listed twice.
    const both = new TextDecoder().decode(f(true)).replace('(#100),#2)', '(#100,#57),#2)')
    expect((await listed(new TextEncoder().encode(both))).filter((c) => c === 'IFCREFERENT')).toHaveLength(1)
  }, 60_000)

  it('places by distance on a plan curve, but not on a track curve with cant', async () => {
    const track = (curve: string[], basis: string) => file([], [
      '#60=IFCCARTESIANPOINT((0.,0.));', '#61=IFCCARTESIANPOINT((500.,0.));', '#62=IFCPOLYLINE((#60,#61));', ...curve,
      `#63=IFCPOINTBYDISTANCEEXPRESSION(IFCLENGTHMEASURE(425.),$,$,$,${basis});`, '#64=IFCAXIS2PLACEMENTLINEAR(#63,$,$);', '#67=IFCLINEARPLACEMENT($,#64,$);',
      `#68=IFCTRACKELEMENT('${guid(68)}',$,'Sleeper',$,$,#67,#33,$,.SLEEPER.);`,
    ], [68])
    const cant = [
      '#70=IFCDIRECTION((1.,0.));', '#71=IFCAXIS2PLACEMENT2D(#60,#70);', '#72=IFCVECTOR(#70,1.);', '#73=IFCLINE(#60,#72);',
      '#74=IFCAXIS2PLACEMENT3D(#11,$,$);', '#75=IFCCURVESEGMENT(.CONTINUOUS.,#74,IFCLENGTHMEASURE(0.),IFCLENGTHMEASURE(500.),#73);',
      '#76=IFCSEGMENTEDREFERENCECURVE((#75),.F.,#62,$);',
    ]
    const x = async (bytes: Uint8Array) => {
      const api = new IfcAPI(); await api.Init()
      const id = api.OpenModel(bytes, { COORDINATE_TO_ORIGIN: false }); let at = NaN
      api.StreamAllMeshes(id, (m) => { at = m.geometries.get(0).flatTransformation[12] })
      api.CloseModel(id)
      return at
    }
    expect(await x(track([], '#62'))).toBeCloseTo(425)
    expect(await x(track(cant, '#76'))).toBeCloseTo(0)
  }, 60_000)

  // Faults of web-ifc 0.0.77, not of the viewer: the files say what is expected
  // and are ready for an upstream report. If one of these fails after an update,
  // web-ifc has fixed it: turn the assertion round and update the article.
  it('web-ifc still gets three curves wrong', async () => {
    const box = async (name: string) => {
      const api = new IfcAPI(); await api.Init()
      const id = api.OpenModel(new Uint8Array(readFileSync(path.join('test', 'fixtures', 'web-ifc-upstream', name))), { COORDINATE_TO_ORIGIN: false })
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
      api.StreamAllMeshes(id, (mesh) => {
        const part = mesh.geometries.get(0), g = api.GetGeometry(id, part.geometryExpressID), t = part.flatTransformation
        const v = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize())
        for (let i = 0; i < v.length; i += 6) for (let j = 0; j < 3; j++) {
          const c = t[j] * v[i] + t[4 + j] * v[i + 1] + t[8 + j] * v[i + 2] + t[12 + j]
          min[j] = Math.min(min[j], c); max[j] = Math.max(max[j], c)
        }
      })
      api.CloseModel(id)
      return { length: max[0] - min[0], top: max[1], x: (min[0] + max[0]) / 2 }
    }
    expect((await box('swept-nonnegative-length.ifc')).length).toBeCloseTo(1) // should be 50
    expect((await box('swept-vertical-arc.ifc')).top).toBeGreaterThan(30)     // should be 10.5
    expect((await box('placement-on-cant.ifc')).x).toBeCloseTo(0)             // should be 425
  }, 60_000)
})
