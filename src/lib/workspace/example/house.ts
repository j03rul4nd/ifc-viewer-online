// ─── The house of the example ────────────────────────────────────────────────
// Two versions of a small house and one of its air conditioning, written as an IFC would leave a program, about
// 20 KB each. Made here and not kept as files, so it weighs nothing and says
// exactly what it has: things that fail, and what became of each in the second
// version. Names are codes on purpose: they read the same in every language.

const SET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
/** The same GlobalId for the same thing, in both versions. */
function guid(key: string): string {
  let out = ''
  for (let i = 0; i < 22; i++) {
    let h = 0x811c9dc5 ^ (i * 0x9e3779b1)
    for (let k = 0; k < key.length; k++) h = Math.imul(h ^ key.charCodeAt(k), 0x01000193) >>> 0
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0
    out += SET[(h >>> 7) % (i ? 64 : 4)]
  }
  return out
}

type Kind = 'wall' | 'slab' | 'roof' | 'door' | 'window' | 'column' | 'duct' | 'heater'
/** Metres from the corner of the house and from its storey: where it starts, and its size. */
interface Part { key: string; kind: Kind; storey: 0 | 1 | 2; at: [number, number, number]; size: [number, number, number]; name?: string; material?: boolean; type?: boolean }

const T = 0.3, W = 8, D = 6, H = 2.8

/** What each version has, and what it lacks: read the second one against the first. */
export function partsOf(version: 1 | 2): Part[] {
  const second = version === 2, out: Part[] = []
  const add = (key: string, kind: Kind, storey: Part['storey'], at: Part['at'], size: Part['size'], lacks: Partial<Pick<Part, 'name' | 'material' | 'type'>> = {}): void => { out.push({ key, kind, storey, at, size, name: key, ...lacks }) }
  const outside = (s: 0 | 1, n: number, lacks?: Parameters<typeof add>[5]): void => {
    add(`W-${n}`, 'wall', s, [0, 0, 0], [W, T, H], lacks); add(`W-${n + 1}`, 'wall', s, [0, D - T, 0], [W, T, H], lacks)
    add(`W-${n + 2}`, 'wall', s, [0, T, 0], [T, D - 2 * T, H]); add(`W-${n + 3}`, 'wall', s, [W - T, T, 0], [T, D - 2 * T, H])
  }
  /** On a wall and a little thicker, so it is seen from both sides. */
  const hole = (key: string, kind: 'door' | 'window', s: 0 | 1, side: 'south' | 'north' | 'east' | 'west', along: number, wide: number, lacks?: Parameters<typeof add>[5]): void => {
    const z = kind === 'door' ? 0 : 0.9, h = kind === 'door' ? 2.1 : 1.3, e = 0.04
    const [at, size] = side === 'south' || side === 'north'
      ? [[along, side === 'south' ? -e : D - T - e, z], [wide, T + 2 * e, h]] : [[side === 'west' ? -e : W - T - e, along, z], [T + 2 * e, wide, h]]
    add(key, kind, s, at as Part['at'], size as Part['size'], lacks)
  }

  add('S-01', 'slab', 0, [0, 0, -0.2], [W, D, 0.2])
  outside(0, 1)
  // It moves half a metre in the second version.
  add('W-05', 'wall', 0, [second ? 4.5 : 4, T, 0], [0.12, D - 2 * T, H])
  add('C-01', 'column', 0, [1, -1.4, 0], [0.25, 0.25, H], { type: false })
  hole('D-01', 'door', 0, 'south', 1, 1.1)
  hole('V-01', 'window', 0, 'south', 5, 1.8)
  // Two with the same name, put right in the second version.
  hole('V-02', 'window', 0, 'north', 1.4, 1.4); hole('V-03', 'window', 0, 'north', 5.2, 1.4, second ? {} : { name: 'V-02' })
  hole('V-04', 'window', 0, 'east', 2.2, 1.6, { type: false })

  add('S-02', 'slab', 1, [0, 0, -0.2], [W, D, 0.2])
  // Without a material in the first version, with it in the second.
  outside(1, 6, { material: second })
  add('W-10', 'wall', 1, [4, T, 0], [0.12, D - 2 * T, H], { material: second })
  hole('D-02', 'door', 1, 'south', 3, 1, second ? {} : { name: '' })
  hole('V-05', 'window', 1, 'south', 5, 1.8)
  // Without a name in both: marked as done, and it fails again.
  hole('V-06', 'window', 1, 'north', 1.4, 1.4, { name: '' }); hole('V-07', 'window', 1, 'north', 5.2, 1.4)
  // Without a name too, and gone in the second version: nobody fixed it.
  if (!second) add('W-11', 'wall', 1, [4.12, 3, 0], [W - T - 4.12, 0.12, H], { name: '' })
  // New in the second version, and without a type.
  if (second) { hole('V-08', 'window', 0, 'west', 2.2, 1.6, { type: false }); hole('V-09', 'window', 1, 'west', 2.2, 1.6, { type: false }) }

  add('R-01', 'roof', 2, [-0.4, -0.4, 0], [W + 0.8, D + 0.8, 0.25])
  return out
}

/** The air conditioning, made for the first version: its duct goes up beside the inner wall, and the second version puts that wall through it. */
export const AIR: readonly Part[] = [
  { key: 'K-01', kind: 'duct', storey: 0, at: [4.36, 2.6, 0], size: [0.4, 0.4, 2.75], name: 'K-01' },
  { key: 'K-02', kind: 'duct', storey: 0, at: [4.76, 2.65, 2.3], size: [2.7, 0.3, 0.3], name: 'K-02' },
  { key: 'H-01', kind: 'heater', storey: 0, at: [5.4, 0.36, 0.12], size: [1, 0.1, 0.6], name: 'H-01' },
  { key: 'H-02', kind: 'heater', storey: 0, at: [5.4, D - T - 0.16, 0.12], size: [1, 0.1, 0.6], name: 'H-02' },
]

const CLASS: Record<Kind, [entity: string, type: string, tail: (p: Part) => string]> = {
  wall: ['IFCWALL', 'IFCWALLTYPE', () => '.STANDARD.'], slab: ['IFCSLAB', 'IFCSLABTYPE', () => '.FLOOR.'], roof: ['IFCSLAB', 'IFCSLABTYPE', () => '.ROOF.'], column: ['IFCCOLUMN', 'IFCCOLUMNTYPE', () => '.COLUMN.'],
  duct: ['IFCDUCTSEGMENT', 'IFCDUCTSEGMENTTYPE', () => '.RIGIDSEGMENT.'], heater: ['IFCSPACEHEATER', 'IFCSPACEHEATERTYPE', () => '.RADIATOR.'],
  door: ['IFCDOOR', 'IFCDOORTYPE', (p) => `${real(p.size[2])},${real(Math.max(p.size[0], p.size[1]))},.DOOR.,.SINGLE_SWING_LEFT.,$`],
  window: ['IFCWINDOW', 'IFCWINDOWTYPE', (p) => `${real(p.size[2])},${real(Math.max(p.size[0], p.size[1]))},.WINDOW.,.SINGLE_PANEL.,$`],
}
const TYPE_TAIL: Record<Kind, string> = { wall: '.STANDARD.', slab: '.FLOOR.', roof: '.ROOF.', column: '.COLUMN.', duct: '.RIGIDSEGMENT.', heater: '.RADIATOR.', door: '.DOOR.,.SINGLE_SWING_LEFT.,.F.,$', window: '.WINDOW.,.SINGLE_PANEL.,.F.,$' }
const COLOUR: Record<Kind, [number, number, number]> = { wall: [0.93, 0.91, 0.87], slab: [0.68, 0.68, 0.66], roof: [0.62, 0.36, 0.28], column: [0.55, 0.55, 0.55], duct: [0.2, 0.55, 0.75], heater: [0.85, 0.85, 0.85], door: [0.5, 0.35, 0.22], window: [0.5, 0.68, 0.78] }
const real = (n: number): string => { const s = String(Math.round(n * 1e4) / 1e4); return s.includes('.') ? s : `${s}.` }
const xyz = (v: readonly number[]): string => `(${v.map(real).join(',')})`

/** The file. The same text for the same version, always. */
export const houseIfc = (version: 1 | 2): string => ifcOf(partsOf(version), houseName(version), version)
export const airIfc = (): string => ifcOf(AIR, AIR_NAME, 1)
function ifcOf(parts: readonly Part[], fileName: string, day: 1 | 2): string {
  const lines: string[] = []
  const put = (s: string): string => { lines.push(`#${lines.length + 1}=${s};`); return `#${lines.length}` }
  const point = (v: readonly number[]): string => put(`IFCCARTESIANPOINT(${xyz(v)})`)
  const placed = (parent: string, v: readonly number[]): string => put(`IFCLOCALPLACEMENT(${parent},${put(`IFCAXIS2PLACEMENT3D(${point(v)},$,$)`)})`)

  const flat = put(`IFCAXIS2PLACEMENT2D(${put('IFCCARTESIANPOINT((0.,0.))')},$)`)
  const up = put('IFCDIRECTION((0.,0.,1.))'), context = put(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${put(`IFCAXIS2PLACEMENT3D(${point([0, 0, 0])},$,$)`)},$)`)
  const units = put(`IFCUNITASSIGNMENT((${[put('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)'), put('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)'), put('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)'), put('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)')].join(',')}))`)
  const project = put(`IFCPROJECT('${guid('project')}',$,'IVO-H1','Example made by IFC Viewer Online',$,'Small house',$,(${context}),${units})`)
  const ground = placed('$', [0, 0, 0])
  const site = put(`IFCSITE('${guid('site')}',$,'Site',$,$,${ground},$,'Site',.ELEMENT.,$,$,0.,$,$)`)
  const building = put(`IFCBUILDING('${guid('building')}',$,'House',$,$,${ground},$,'Small house',.ELEMENT.,$,$,$)`)
  const heights = [0, 3, 5.8], places = heights.map((z) => placed(ground, [0, 0, z]))
  const storeys = heights.map((z, i) => put(`IFCBUILDINGSTOREY('${guid(`storey${i}`)}',$,'Level ${i}',$,$,${places[i]},$,'Level ${i}',.ELEMENT.,${real(z)})`))
  const rel = (key: string, s: string): string => put(s.replace('(', () => `('${guid(key)}',$,$,$,`)) // A function: an id can end in $, and "$'" means something to replace().
  rel('in-project', `IFCRELAGGREGATES(${project},(${site}))`); rel('in-site', `IFCRELAGGREGATES(${site},(${building}))`); rel('in-building', `IFCRELAGGREGATES(${building},(${storeys.join(',')}))`)

  const kinds = (Object.keys(COLOUR) as Kind[]).filter((k) => parts.some((p) => p.kind === k))
  const styles = Object.fromEntries(kinds.map((k) => [k, put(`IFCSURFACESTYLE('${k}',.BOTH.,(${put(`IFCSURFACESTYLESHADING(${put(`IFCCOLOURRGB($,${COLOUR[k].map(real).join(',')})`)},${k === 'window' ? '0.5' : '0.'})`)}))`)]))
  const ref = new Map<Part, string>()
  for (const p of parts) {
    const [sx, sy, sz] = p.size, [entity, , tail] = CLASS[p.kind]
    const solid = put(`IFCEXTRUDEDAREASOLID(${put(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${flat},${real(sx)},${real(sy)})`)},${put(`IFCAXIS2PLACEMENT3D(${point([sx / 2, sy / 2, 0])},$,$)`)},${up},${real(sz)})`)
    put(`IFCSTYLEDITEM(${solid},(${styles[p.kind]}),$)`)
    const shape = put(`IFCPRODUCTDEFINITIONSHAPE($,$,(${put(`IFCSHAPEREPRESENTATION(${context},'Body','SweptSolid',(${solid}))`)}))`)
    ref.set(p, put(`${entity}('${guid(p.key)}',$,${p.name ? `'${p.name}'` : '$'},$,$,${placed(places[p.storey], p.at)},${shape},'${p.key}',${tail(p)})`))
  }
  const refs = (f: (p: Part) => boolean): string => parts.filter(f).map((p) => ref.get(p)!).join(',')
  storeys.forEach((s, i) => { const its = refs((p) => p.storey === i); if (its) rel(`on-storey${i}`, `IFCRELCONTAINEDINSPATIALSTRUCTURE((${its}),${s})`) })
  for (const k of kinds) {
    const mine = refs((p) => p.kind === k && p.type !== false)
    if (mine) rel(`of-type-${k}`, `IFCRELDEFINESBYTYPE((${mine}),${put(`${CLASS[k][1]}('${guid(`type-${k}`)}',$,'${k}',$,$,$,$,$,$,${TYPE_TAIL[k]})`)})`)
    const made = refs((p) => p.kind === k && p.material !== false && k !== 'door' && k !== 'window')
    if (made) rel(`of-material-${k}`, `IFCRELASSOCIATESMATERIAL((${made}),${put(`IFCMATERIAL('${k === 'wall' ? 'Brick' : k === 'duct' || k === 'heater' ? 'Steel' : 'Concrete'}',$,$)`)})`)
  }
  return [
    'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');",
    `FILE_NAME('${fileName}','2026-01-0${day}T09:00:00',(''),('IFC Viewer Online'),'IFC Viewer Online','IFC Viewer Online','');`, "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...lines, 'ENDSEC;', 'END-ISO-10303-21;', '',
  ].join('\n')
}
export const houseName = (version: 1 | 2): string => `IVO-H1-ZZ-XX-M3-A-0001_v${version}.ifc`
export const AIR_NAME = 'IVO-H1-ZZ-XX-M3-M-0001_v1.ifc'
