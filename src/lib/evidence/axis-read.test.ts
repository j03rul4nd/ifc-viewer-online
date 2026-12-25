// @vitest-environment node
import { IfcAPI } from 'web-ifc'
import { beforeAll, describe, expect, it } from 'vitest'
import { alongOf, lengthOf, saidAt } from './axis'
import { axesOf, bent, heightOf, pathOf, stationsOf, type Axes, type Slope } from './axis-read'

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init(undefined, true) }, 60_000)

// A road written by hand: 100 m to the east, a quarter of a circle of 50 m to the left, 100 m to the north.
const Q = (Math.PI / 2) * 50
interface How { length?: string; angle?: string; k?: number; deg?: boolean; at?: string; stations?: string; plan?: string }
const file = ({ length = 'IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)', angle = 'IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)', k = 1, deg = false, at = '#8=IFCAXIS2PLACEMENT3D(#7,$,$);', stations = '', plan }: How = {}): Uint8Array => {
  const n = (v: number): string => (v * k).toFixed(6), d = (v: number): string => (deg ? (v * 180) / Math.PI : v).toFixed(9)
  return new TextEncoder().encode(`ISO-10303-21;
HEADER;
FILE_DESCRIPTION((''),'2;1');
FILE_NAME('','',(''),(''),'','','');
FILE_SCHEMA(('IFC4X3_ADD2'));
ENDSEC;
DATA;
#1=IFCPROJECT('0000000000000000000001',$,'Road',$,$,$,$,$,#2);
#2=IFCUNITASSIGNMENT((#3,#4));
#3=${length};
#4=${angle};
#5=IFCMEASUREWITHUNIT(IFCPLANEANGLEMEASURE(0.017453292519943295),#6);
#6=IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.);
#7=IFCCARTESIANPOINT((${n(1000)},${n(2000)},${n(5)}));
${at}
#9=IFCLOCALPLACEMENT($,#8);
#10=IFCALIGNMENT('0000000000000000000010',$,'Main',$,$,#9,$,$);
#11=IFCALIGNMENTHORIZONTAL('0000000000000000000011',$,$,$,$,$,$);
#12=IFCALIGNMENTVERTICAL('0000000000000000000012',$,$,$,$,$,$);
#13=IFCRELNESTS('0000000000000000000013',$,$,$,#10,(#11,#12));
#20=IFCCARTESIANPOINT((0.,0.));
#21=IFCALIGNMENTHORIZONTALSEGMENT($,$,#20,0.,0.,0.,${n(100)},$,.LINE.);
#22=IFCALIGNMENTSEGMENT('0000000000000000000022',$,$,$,$,$,$,#21);
#23=IFCCARTESIANPOINT((${n(100)},0.));
#24=${plan ?? `IFCALIGNMENTHORIZONTALSEGMENT($,$,#23,0.,${n(50)},${n(50)},${n(Q)},$,.CIRCULARARC.)`};
#25=IFCALIGNMENTSEGMENT('0000000000000000000025',$,$,$,$,$,$,#24);
#26=IFCCARTESIANPOINT((${n(150)},${n(50)}));
#27=IFCALIGNMENTHORIZONTALSEGMENT($,$,#26,${d(Math.PI / 2)},0.,0.,${n(100)},$,.LINE.);
#28=IFCALIGNMENTSEGMENT('0000000000000000000028',$,$,$,$,$,$,#27);
#29=IFCRELNESTS('0000000000000000000029',$,$,$,#11,(#22,#25,#28));
#30=IFCALIGNMENTVERTICALSEGMENT($,$,0.,${n(200)},${n(10)},0.02,0.02,$,.CONSTANTGRADIENT.);
#31=IFCALIGNMENTSEGMENT('0000000000000000000031',$,$,$,$,$,$,#30);
#32=IFCRELNESTS('0000000000000000000032',$,$,$,#12,(#31));
${stations}
ENDSEC;
END-ISO-10303-21;
`) }
/** A sign at `m`, of what is written there. */
const sign = (i: number, m: number, props: string): string => `#${i}=IFCPOINTBYDISTANCEEXPRESSION(IFCLENGTHMEASURE(${m.toFixed(3)}),$,$,$,#${i + 9});
#${i + 1}=IFCAXIS2PLACEMENTLINEAR(#${i},$,$);
#${i + 2}=IFCLINEARPLACEMENT($,#${i + 1},$);
#${i + 3}=IFCREFERENT('00000000000000000${i}00',$,'x',$,$,#${i + 2},$,.STATION.);
${props.split(';').map((p, k) => `#${i + 5 + k}=IFCPROPERTYSINGLEVALUE(${p},$);`).join('\n')}
#${i + 4}=IFCPROPERTYSET('00000000000000000${i}04',$,'Pset_Stationing',$,(${props.split(';').map((_, k) => `#${i + 5 + k}`).join()}));
#${i + 8}=IFCRELDEFINESBYPROPERTIES('00000000000000000${i}08',$,$,$,(#${i + 3}),#${i + 4});
`
const read = (b: Uint8Array, perUnit = 1): Axes => { const m = api.OpenModel(b); try { return axesOf(api, m, perUnit) } finally { api.CloseModel(m) } }

describe('the axis of a file', () => {
  it('is where the file says, with its curve and its height', () => {
    const { read: [a], not } = read(file()); expect(not).toEqual([]); expect(a.axis.name).toBe('Main'); expect(a.off).toBeLessThan(0.001); expect(lengthOf(a.axis)).toBeCloseTo(200 + Q, 2)
    // Every point of the curve is 50 m from its centre.
    for (const [x, y] of a.axis.path) if (x > 1100.001 && y < 2049.999) expect(Math.hypot(x - 1100, y - 2050)).toBeCloseTo(50, 2)
    expect(alongOf(a.axis, [1050, 1997])[0]).toMatchObject({ off: 3 }); expect(alongOf(a.axis, [1050, 1997])[0].z).toBeCloseTo(5 + 10 + 1, 3); expect(alongOf(a.axis, [1150, 2100])[0].m).toBeCloseTo(150 + Q, 2)
    expect([a.says, a.axis.stations]).toEqual([false, [{ m: 0, says: 0, dir: 1 }]])
  })
  it('in millimetres and degrees it is the same one', () => {
    const one = read(file()).read[0].axis.path, two = read(file({ length: 'IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.)', angle: "IFCCONVERSIONBASEDUNIT($,.PLANEANGLEUNIT.,'DEGREE',#5)", k: 1000, deg: true }), 0.001).read[0].axis.path
    expect(two.length).toBe(one.length); two.forEach((p, i) => { for (const k of [0, 1, 2]) expect(p[k]!).toBeCloseTo(one[i][k]!, 4) })
  })
  it('turned with its placement: the middle of what web-ifc puts somewhere else', () => {
    const p = read(file({ at: '#8=IFCAXIS2PLACEMENT3D(#7,#80,#81);\n#80=IFCDIRECTION((0.,0.,1.));\n#81=IFCDIRECTION((0.,1.,0.));' })).read[0].axis.path
    expect(p[0].map((v) => Math.round(v! * 100) / 100)).toEqual([1000, 2000, 15]); const e = p[p.length - 1]; expect(e[0]).toBeCloseTo(1000 - 150, 2); expect(e[1]).toBeCloseTo(2000 + 150, 2)
  })
  it('one that does not follow, or of a curve not known here, is not given, and it is said why', () => {
    expect(read(file({ plan: `IFCALIGNMENTHORIZONTALSEGMENT($,$,#23,0.,50.,50.,60.,$,.CIRCULARARC.)` }))).toEqual({ read: [], not: [{ name: 'Main', why: 'broken' }] })
    expect(read(file({ plan: `IFCALIGNMENTHORIZONTALSEGMENT($,$,#23,0.,50.,50.,${Q.toFixed(6)},$,.VIENNESEBEND.)` })).not).toEqual([{ name: 'Main', why: 'curve' }])
  })
  it('its signs say where it starts and where it jumps', () => {
    const s = `${sign(100, 0, "'Station',$,IFCLENGTHMEASURE(100000.)")}${sign(120, 100, "'Station',$,IFCLENGTHMEASURE(100500.);'IncomingStation',$,IFCLENGTHMEASURE(100100.)")}${sign(140, 200, "'Station',$,IFCLENGTHMEASURE(100600.)")}#90=IFCRELNESTS('0000000000000000000090',$,$,$,#10,(#103,#123,#143));`
    const { axis, says } = read(file({ stations: s })).read[0]; expect(says).toBe(true); expect(axis.stations).toEqual([{ m: 0, says: 100_000, dir: 1 }, { m: 100, says: 100_500, dir: 1 }]); expect(saidAt(axis, 150).says).toBe(100_550)
  })
})

describe('its curves', () => {
  it('a clothoid is the one of the books', () => {
    // Fresnel, with A² = R·L: x = L(1 − L²/40R² + L⁴/3456R⁴), y = L²/6R (1 − L²/56R² + L⁴/7040R⁴).
    const L = 110, R = 700, e = bent({ x: 0, y: 0, dir: 0, from: 0, to: 1 / R, len: L, type: 'CLOTHOID' })!.at(-1)!, q = (L * L) / (R * R)
    expect(e[0]).toBeCloseTo(L * (1 - q / 40 + q ** 2 / 3456), 5); expect(e[1]).toBeCloseTo(((L * L) / (6 * R)) * (1 - q / 56 + q ** 2 / 7040), 5)
    // And from the curve to the straight, the same one seen from its other end.
    const back = bent({ x: 0, y: 0, dir: 0, from: 1 / R, to: 0, len: L, type: 'CLOTHOID' })!.at(-1)!; expect(Math.hypot(...back)).toBeCloseTo(Math.hypot(...e), 6)
  })
  it('the others turn as much as they have to', () => {
    for (const type of ['BLOSSCURVE', 'COSINECURVE', 'SINECURVE', 'HELMERTCURVE', 'CLOTHOID']) { const l = bent({ x: 0, y: 0, dir: 0, from: 0, to: 0.01, len: 100, type })!, [a, b] = [l.at(-2)!, l.at(-1)!]; expect([type, Math.atan2(b[1] - a[1], b[0] - a[0])]).toEqual([type, expect.closeTo(0.5, 2)]) }
  })
  it('heights: a parabola and an arc start and end with their slopes', () => {
    const p: Slope[] = [{ m: 0, len: 380, z: 128, from: 0.016, to: 0.016, type: 'CONSTANTGRADIENT' }, { m: 380, len: 280, z: 134.08, from: 0.016, to: -0.012, type: 'PARABOLICARC' }, { m: 660, len: 450, z: 134.64, from: -0.012, to: -0.012, type: 'CONSTANTGRADIENT' }]
    expect(heightOf(p, 380)).toBeCloseTo(134.08, 6); expect(heightOf(p, 659.9999)).toBeCloseTo(134.64, 4); expect(heightOf(p, 540)).toBeCloseTo(134.08 + 0.016 * 160 - (0.028 / 560) * 160 ** 2, 6)
    const arc = (d: number): number => heightOf([{ m: 0, len: 280, z: 0, from: 0.016, to: -0.012, type: 'CIRCULARARC' }], d)!; expect(arc(160)).toBeCloseTo(1.28, 2); expect((arc(0.01) - arc(0)) / 0.01).toBeCloseTo(0.016, 4); expect(arc(280)).toBeCloseTo(0.56, 3)
    expect(heightOf([], 5)).toBeNull()
  })
  it('on a straight plan the height still bends', () => {
    const got = pathOf([{ x: 0, y: 0, dir: 0, from: 0, to: 0, len: 1000, type: 'LINE' }], [{ m: 0, len: 1000, z: 0, from: 0.04, to: -0.04, type: 'PARABOLICARC' }])
    expect(typeof got === 'object' && Math.max(...got.path.map((p) => p[2]!))).toBeCloseTo(10, 3)
  })
  it('signs in any order, backwards, or two in one place', () => {
    expect(stationsOf([{ m: 200, says: 800 }, { m: 0, says: 1000 }, { m: 100, says: 900 }])).toEqual([{ m: 0, says: 1000, dir: -1 }]); expect(stationsOf([{ m: 0, says: 50, up: false }])).toEqual([{ m: 0, says: 50, dir: -1 }])
    expect(stationsOf([{ m: 0, says: 0 }, { m: 500, says: 0, was: 500 }, { m: 900, says: 400 }])).toEqual([{ m: 0, says: 0, dir: 1 }, { m: 500, says: 0, dir: 1 }]); expect(stationsOf([])).toEqual([])
  })
})
