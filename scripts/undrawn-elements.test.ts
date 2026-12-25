// @vitest-environment node
// What the converter leaves out of the 3D, and that it says so. Real web-ifc and
// fragments, small synthetic files; the same files buildingSMART publishes were
// compared by hand (als008, the ACCA sleepers, Quadri STN01, linear-placement-of-signal).

import { describe, expect, it } from 'vitest'
import path from 'node:path'
import { IfcAPI } from 'web-ifc'
import { IfcImporter, SingleThreadedFragmentsModel } from '@thatopen/fragments'
import { addImporterClasses } from '../src/lib/ifc-importer-classes'
import { watchUndrawn } from '../src/workers/undrawn-elements'

const WASM = path.join(process.cwd(), 'node_modules', 'web-ifc') + '/'
const guid = (n: number) => `0YvctVUKr0kugbFTf5${String(n).padStart(4, '0')}`

function file(lines: string[], elements: number[], unit = '#6=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);'): Uint8Array {
  return new TextEncoder().encode(['ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('t.ifc','2026-01-01T00:00:00',(''),(''),'','','');", "FILE_SCHEMA(('IFC4X3_ADD2'));", 'ENDSEC;', 'DATA;',
    unit, `#1=IFCPROJECT('${guid(1)}',$,'P',$,$,$,$,(#10),#5);`, '#5=IFCUNITASSIGNMENT((#6,#7));', '#7=IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.);',
    "#10=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#12,$);", '#11=IFCCARTESIANPOINT((0.,0.,0.));', '#12=IFCAXIS2PLACEMENT3D(#11,$,$);', '#20=IFCLOCALPLACEMENT($,#12);',
    `#2=IFCSITE('${guid(2)}',$,'Site',$,$,#20,$,$,.ELEMENT.,$,$,$,$,$);`, `#3=IFCRELAGGREGATES('${guid(3)}',$,$,$,#1,(#2));`,
    '#30=IFCRECTANGLEPROFILEDEF(.AREA.,$,$,1.,1.);', '#34=IFCDIRECTION((0.,0.,1.));', '#31=IFCEXTRUDEDAREASOLID(#30,#12,#34,1.);', "#32=IFCSHAPEREPRESENTATION(#10,'Body','SweptSolid',(#31));", '#33=IFCPRODUCTDEFINITIONSHAPE($,$,(#32));',
    '#60=IFCCARTESIANPOINT((0.,0.));', '#61=IFCDIRECTION((1.,0.));', '#62=IFCAXIS2PLACEMENT2D(#60,#61);', '#63=IFCVECTOR(#61,1.);', '#64=IFCLINE(#60,#63);',
    '#65=IFCCURVESEGMENT(.CONTINUOUS.,#62,IFCLENGTHMEASURE(0.),IFCLENGTHMEASURE(500.),#64);', '#66=IFCCOMPOSITECURVE((#65),.F.);',
    ...lines, `#4=IFCRELCONTAINEDINSPATIALSTRUCTURE('${guid(4)}',$,$,$,(${elements.map((n) => `#${n}`).join(',')}),#2);`, 'ENDSEC;', 'END-ISO-10303-21;'].join('\n'))
}
const sleeper = (id: number, placement: number, shape = '#33') => `#${id}=IFCTRACKELEMENT('${guid(id)}',$,'S',$,$,#${placement},${shape},$,.SLEEPER.);`
/** Placement `id` at a distance along a curve. */
const along = (id: number, curve: number, d: number) => [
  `#${id + 1}=IFCPOINTBYDISTANCEEXPRESSION(IFCLENGTHMEASURE(${d}.),$,$,$,#${curve});`, `#${id + 2}=IFCAXIS2PLACEMENTLINEAR(#${id + 1},$,$);`, `#${id}=IFCLINEARPLACEMENT($,#${id + 2},$);`]
/** Gradient curve #80: level at 10 m, then from 100 m a 100 m arc of radius 5000 going down to a -2 % slope. */
const profile = (arcStart: string, arcLength: string) => [
  '#81=IFCCARTESIANPOINT((0.,10.));', '#82=IFCAXIS2PLACEMENT2D(#81,#61);', '#83=IFCCURVESEGMENT(.CONTINUOUS.,#82,IFCLENGTHMEASURE(0.),IFCLENGTHMEASURE(100.),#64);',
  '#84=IFCCARTESIANPOINT((100.,10.));', '#85=IFCAXIS2PLACEMENT2D(#84,#61);', '#86=IFCCIRCLE(#62,5000.);', `#87=IFCCURVESEGMENT(.CONTINUOUS.,#85,${arcStart},${arcLength},#86);`,
  '#88=IFCCARTESIANPOINT((200.,9.));', '#89=IFCDIRECTION((0.9998,-0.02));', '#90=IFCAXIS2PLACEMENT2D(#88,#89);', '#91=IFCCURVESEGMENT(.CONTINUOUS.,#90,IFCLENGTHMEASURE(0.),IFCLENGTHMEASURE(300.),#64);',
  '#80=IFCGRADIENTCURVE((#83,#87,#91),.F.,#66,$);']
const CANT = ['#75=IFCCURVESEGMENT(.CONTINUOUS.,#12,IFCLENGTHMEASURE(0.),IFCLENGTHMEASURE(500.),#64);', '#76=IFCSEGMENTEDREFERENCECURVE((#75),.F.,#66,$);']

async function convert(bytes: Uint8Array) {
  const importer = new IfcImporter()
  addImporterClasses(importer)
  importer.wasm = { path: WASM, absolute: true }
  importer.webIfcSettings = { ...importer.webIfcSettings, COORDINATE_TO_ORIGIN: false }
  const watch = watchUndrawn()
  try {
    const model = new SingleThreadedFragmentsModel('m', await importer.process({ bytes }))
    return { model, drawn: ([...model.getItemsWithGeometry()] as unknown as number[]).sort((a, b) => a - b), undrawn: watch.result() }
  } finally { watch.stop() }
}

describe('elements web-ifc would misplace', () => {
  it('are left out of the 3D and reported, and so is what hangs from them; the rest is drawn', async () => {
    const { drawn, undrawn, model } = await convert(file([
      ...CANT, ...along(100, 76, 425), sleeper(110, 100),
      '#111=IFCLOCALPLACEMENT(#100,#12);', sleeper(112, 111),
      ...along(120, 66, 425), sleeper(130, 120), sleeper(131, 20),
    ], [110, 112, 130, 131]))
    expect(drawn).toEqual([130, 131])
    expect(undrawn).toEqual({ unsupported: [], misplaced: [110, 112] })
    // Still in the model, so the panel has their name and properties.
    expect(Object.values(model.getItemsOfCategories([/^IFCTRACKELEMENT$/])).flat()).toEqual(expect.arrayContaining([110, 112]))
  }, 60_000)

  it('vertical arcs: left out when web-ifc gets the height wrong', async () => {
    const bad = profile('IFCLENGTHMEASURE(0.)', 'IFCLENGTHMEASURE(-100.)')
    const { drawn, undrawn } = await convert(file([...bad, ...along(100, 80, 60), sleeper(110, 100), ...along(120, 80, 300), sleeper(130, 120)], [110, 130]))
    expect(drawn).toEqual([])
    expect(undrawn?.misplaced).toEqual([110, 130])
  }, 60_000)

  it('heights along a profile: drawn where web-ifc agrees with the file, left out where it does not', async () => {
    // web-ifc takes heights at the vertices of the plan, so with one every 50 m
    // it is right on this arc, at 150; past it, on the slope, it is not.
    const plan = Array.from({ length: 10 }, (_, i) => [
      `#${200 + i * 3}=IFCCARTESIANPOINT((${i * 50}.,0.));`, `#${201 + i * 3}=IFCAXIS2PLACEMENT2D(#${200 + i * 3},#61);`,
      `#${202 + i * 3}=IFCCURVESEGMENT(.CONTINUOUS.,#${201 + i * 3},IFCLENGTHMEASURE(0.),IFCLENGTHMEASURE(50.),#64);`]).flat()
    const dense = [...plan, `#199=IFCCOMPOSITECURVE((${Array.from({ length: 10 }, (_, i) => `#${202 + i * 3}`).join(',')}),.F.);`]
    // The arc written from the top of the circle: 5000 × π / 2 along it.
    const arcs = profile('IFCLENGTHMEASURE(7853.98163398)', 'IFCLENGTHMEASURE(-100.)')
    const on = (lines: string[]) => file([...lines, ...along(100, 80, 150), sleeper(110, 100), ...along(120, 80, 300), sleeper(130, 120)], [110, 130])
    const right = await convert(on([...dense, ...arcs.map((l) => l.replace('.F.,#66,$', '.F.,#199,$'))]))
    expect(right.drawn).toEqual([110])
    expect(right.undrawn).toEqual({ unsupported: [], misplaced: [130] })
    // Heights are compared in metres, whatever the unit: the same slip
    // (2 units) is 2 m in metres and 2 mm in millimetres, also through a derived unit.
    const small = (...unit: string[]) => file([...dense, ...arcs.map((l) => l.replace('.F.,#66,$', '.F.,#199,$')), ...along(100, 80, 150), sleeper(110, 100), ...along(120, 80, 300), sleeper(130, 120)],
      [110, 130], unit.join('\n'))
    expect((await convert(small('#6=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);'))).undrawn).toBeNull()
    expect((await convert(small("#6=IFCCONVERSIONBASEDUNIT(#13,.LENGTHUNIT.,'INCH',#14);", '#13=IFCDIMENSIONALEXPONENTS(1,0,0,0,0,0,0);',
      '#14=IFCMEASUREWITHUNIT(IFCLENGTHMEASURE(0.0254),#15);', '#15=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);'))).undrawn).toBeNull()
  }, 60_000)
})

describe('placement parent and other curves', () => {
  /** Placement #100 at 300 m of `curve`, relative to a parent at `origin` turned to `axis`. */
  const under = (origin: string, curve = 66, axis = '1.,0.,0.') => ['#90=IFCCARTESIANPOINT((' + origin + '));', `#91=IFCDIRECTION((${axis}));`, '#92=IFCAXIS2PLACEMENT3D(#90,#34,#91);', '#93=IFCLOCALPLACEMENT($,#92);',
    ...along(100, curve, 300).map((l) => l.replace('IFCLINEARPLACEMENT($', 'IFCLINEARPLACEMENT(#93')), sleeper(110, 100), sleeper(111, 20)]
  const left = async (lines: string[]) => (await convert(file(lines, [110, 111]))).undrawn?.misplaced ?? []

  it('a parent that moves or turns the element is ignored by web-ifc: left out', async () => {
    expect(await left(under('0.,0.,0.'))).toEqual([])
    expect(await left(under('50.,60.,0.'))).toEqual([110])
    expect(await left(under('0.,0.,7.'))).toEqual([110])
    expect(await left(under('0.,0.,0.', 66, '0.,1.,0.'))).toEqual([110])
  }, 60_000)

  it('a curve already in world coordinates under a site far away stays drawn', async () => {
    const world = ['#94=IFCCARTESIANPOINT((43000.,45000.));', '#95=IFCAXIS2PLACEMENT2D(#94,#61);', '#96=IFCCURVESEGMENT(.CONTINUOUS.,#95,IFCLENGTHMEASURE(0.),IFCLENGTHMEASURE(500.),#64);', '#97=IFCCOMPOSITECURVE((#96),.F.);']
    expect(await left([...world, ...under('43000.,45000.,0.', 97)])).toEqual([])
  }, 60_000)

  it('along a trimmed curve: right, so drawn; along an offset curve: at the origin, so left out', async () => {
    const trimmed = '#98=IFCTRIMMEDCURVE(#64,(IFCPARAMETERVALUE(0.)),(IFCPARAMETERVALUE(500.)),.T.,.PARAMETER.);'
    expect(await left([trimmed, ...under('0.,0.,0.', 98)])).toEqual([])
    const offset = ['#98=IFCOFFSETCURVEBYDISTANCES(#66,(#99),$);', '#99=IFCPOINTBYDISTANCEEXPRESSION(IFCLENGTHMEASURE(0.),2.,$,$,#66);']
    expect(await left([...offset, ...under('0.,0.,0.', 98)])).toEqual([110])
  }, 60_000)
})

describe('elements with a shape that comes out empty', () => {
  it('are reported; one without a shape in the file is not', async () => {
    const dome = ['#40=IFCCARTESIANPOINTLIST2D(((0.,0.),(3.,0.),(0.,3.)),$);', '#41=IFCINDEXEDPOLYCURVE(#40,$,$);', '#42=IFCCARTESIANPOINT((0.,0.));', '#43=IFCCARTESIANPOINT((3.,0.));', '#44=IFCCARTESIANPOINT((0.,3.));',
      '#45=IFCPOLYLINE((#42,#43,#44,#42));', '#46=IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,#45);', '#47=IFCDIRECTION((0.,1.,0.));', '#48=IFCAXIS1PLACEMENT(#11,#47);',
      '#49=IFCREVOLVEDAREASOLID(#46,#12,#48,6.283185307179586);', "#50=IFCSHAPEREPRESENTATION(#10,'Body','SweptSolid',(#49));", '#51=IFCPRODUCTDEFINITIONSHAPE($,$,(#50));']
    const { drawn, undrawn } = await convert(file([...dome, sleeper(110, 20, '#51'), sleeper(111, 20, '$'), sleeper(112, 20),
      `#113=IFCMECHANICALFASTENER('${guid(113)}',$,'S',$,$,#20,#51,$,$,$,$);`, `#114=IFCMECHANICALFASTENER('${guid(114)}',$,'S',$,$,#20,$,$,$,$,$);`], [110, 111, 112, 113, 114]))
    expect(drawn).toEqual([112])
    expect(undrawn?.unsupported.sort()).toEqual([110, 113])
    expect(undrawn?.misplaced).toEqual([])
    // IfcProxy: gone in IFC 4.3.
    const old = file([...dome.filter((l) => !/^#4[01]=/.test(l)), `#110=IFCPROXY('${guid(110)}',$,'S',$,$,#20,#51,.PRODUCT.,$);`, `#111=IFCPROXY('${guid(111)}',$,'S',$,$,#20,#33,.PRODUCT.,$);`], [110, 111])
    const ifc4 = await convert(new TextEncoder().encode(new TextDecoder().decode(old).replace('IFC4X3_ADD2', 'IFC4').replace(/#6[56]=.*\n/g, '')))
    expect(ifc4.drawn).toEqual([111])
    expect(ifc4.undrawn).toEqual({ unsupported: [110], misplaced: [] })
  }, 60_000)

  it('one the converter drops for being over 100 km away is reported', async () => {
    const far = ['#90=IFCCARTESIANPOINT((90000.,90000.,0.));', '#91=IFCAXIS2PLACEMENT3D(#90,$,$);', '#92=IFCLOCALPLACEMENT($,#91);', '#93=IFCLOCALPLACEMENT(#92,#91);']
    const { drawn, undrawn } = await convert(file([...far, sleeper(110, 93), sleeper(111, 20)], [110, 111]))
    expect(drawn).toEqual([111])
    expect(undrawn).toEqual({ unsupported: [], misplaced: [110] })
  }, 60_000)

  it('the three classes only IFC2x3 has are drawn', async () => {
    const own = [`#110=IFCELECTRICALELEMENT('${guid(110)}',#94,'S',$,$,#20,#33,$);`, `#111=IFCEQUIPMENTELEMENT('${guid(111)}',#94,'S',$,$,#20,#33,$);`, `#112=IFCELECTRICDISTRIBUTIONPOINT('${guid(112)}',#94,'S',$,$,#20,#33,$,.DISTRIBUTIONBOARD.,$);`]
    const text = new TextDecoder().decode(file(own, [110, 111, 112])).replace('IFC4X3_ADD2', 'IFC2X3').replace(/#6[56]=.*\n/g, '').replaceAll('#94', '$')
    expect((await convert(new TextEncoder().encode(text))).drawn).toEqual([110, 111, 112])
  }, 60_000)

  it('nothing to report is null, and web-ifc is left as it was', async () => {
    const before = [IfcAPI.prototype.StreamMeshes, IfcAPI.prototype.GetGeometry, IfcAPI.prototype.Dispose]
    expect((await convert(file([sleeper(110, 20), sleeper(111, 20, '$')], [110, 111]))).undrawn).toBeNull()
    expect([IfcAPI.prototype.StreamMeshes, IfcAPI.prototype.GetGeometry, IfcAPI.prototype.Dispose]).toEqual(before)
  }, 60_000)
})
