// ─── Models with a known truth: boxes, and the IFC that holds them ───────────
// Every element is a box placed by hand, so what crosses, and by how much, is
// worked out here from those boxes and never by the app. No dependencies: node
// runs it as it is (./write.ts), and the tests make the same files in memory.

export type V3 = [number, number, number]
export type Trade = 'S' | 'M' | 'A'

/** One element. `at` is the lowest corner and `size` the sides, metres, in the axes of the building. */
export interface El {
  /** Who it is, whatever its GlobalId says: the truth follows this. */
  key: string
  c: 'Beam' | 'Column' | 'Member' | 'Wall' | 'Slab' | 'Door' | 'DuctSegment' | 'PipeSegment'
  /** Null = it has none. */
  name: string | null
  at: V3
  size: V3
  /** Index of its storey. */
  level: number
  /** False = it is in the file, without any shape. */
  shape?: false
  /** Another GlobalId than the one of its key. */
  gid?: string
  tag?: string
  type?: string | null
  material?: false
  /** One property set, `PSET`: null = the property is there and empty. */
  props?: Record<string, string | number | null>
}
export interface Model {
  d: Trade
  version: number
  file: string
  els: El[]
  schema: 'IFC2X3' | 'IFC4'
  /** Header of a Revit export, and a numeric Tag on each element. */
  revit: boolean
  unit: 'm' | 'mm'
  /** Where the building stands: turned around its origin (degrees), then moved. */
  place: { x: number; y: number; deg: number }
  /** Another text here gives every GlobalId of the file another value. */
  salt?: string
}

export const PSET = 'Pset_Comprobar'
/** Heights of the storeys, metres. */
export const LEVELS = [0, 3.5, 7]

// ── Identity ──────────────────────────────────────────────────────────────────

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
/** Always the same 22 letters for the same text. */
export function gid(text: string): string {
  let h = 0x811c9dc5, out = ''
  for (let i = 0; i < 22; i++) {
    for (const c of `${i}:${text}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0 }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15
    // The first letter holds two bits only.
    out += ALPHABET[(h >>> 7) % (i ? 64 : 4)]
  }
  return out
}
export const idOf = (m: Pick<Model, 'd' | 'salt'>, e: El): string => e.gid ?? gid(`${m.salt ?? ''}${m.d}/${e.key}`)

// ── The truth of the geometry ─────────────────────────────────────────────────

const tidy = (v: number): number => Math.round(v * 1e6) / 1e6 + 0
/** The three sides of what two boxes share; negative = they are that far apart. */
export const shared = (a: El, b: El): V3 => [0, 1, 2].map((k) => tidy(Math.min(a.at[k] + a.size[k], b.at[k] + b.size[k]) - Math.max(a.at[k], b.at[k]))) as V3
/** Metres one goes into the other: the shortest side of what they share, in the axes of the building. Moving or turning the building does not change it. */
export const depthOf = (a: El, b: El): number => Math.min(...shared(a, b))
/** Middle of b seen from the middle of a, in the axes of the building. */
export const relOf = (a: El, b: El): V3 => [0, 1, 2].map((k) => tidy(b.at[k] + b.size[k] / 2 - a.at[k] - a.size[k] / 2)) as V3
/** Less than this is not a crossing (metres). */
export const LEAST = 0.01

export interface Crossing { a: El; b: El; /** Null in a copy. */ depth: number | null; rel: V3 }
/** Every crossing between two models that stand in the same place, and the copies inside the first one. `a` is of `x`. */
export function crossings(x: Model, y: Model): Crossing[] {
  if (JSON.stringify(x.place) !== JSON.stringify(y.place)) throw new Error('not in the same place')
  const out: Crossing[] = [], has = (e: El): boolean => e.shape !== false
  for (const a of x.els) for (const b of y.els) if (has(a) && has(b) && depthOf(a, b) >= LEAST) out.push({ a, b, depth: depthOf(a, b), rel: relOf(a, b) })
  for (const m of [x, y]) m.els.forEach((a, i) => { for (const b of m.els.slice(i + 1)) if (has(a) && has(b) && a.c === b.c && [0, 1, 2].every((k) => a.at[k] === b.at[k] && a.size[k] === b.size[k])) out.push({ a, b, depth: null, rel: [0, 0, 0] }) })
  return out
}

// ── STEP ──────────────────────────────────────────────────────────────────────

const real = (v: number): string => { const s = String(Math.round(v * 1e7) / 1e7 + 0); return /[.e]/.test(s) ? s.replace('e', 'E') : `${s}.` }
const str = (s: string | null | undefined): string => (s === null || s === undefined ? '$' : `'${s.replace(/'/g, "''")}'`)

/** What each kind is called in each schema: element, its type, and the last attribute of both. */
const KINDS: Record<El['c'], { old: string; new: string; type: string; what: string; family: string }> = {
  Beam: { old: 'IFCBEAM', new: 'IFCBEAM', type: 'IFCBEAMTYPE', what: '.BEAM.', family: 'Viga:V-30x50' },
  Column: { old: 'IFCCOLUMN', new: 'IFCCOLUMN', type: 'IFCCOLUMNTYPE', what: '.COLUMN.', family: 'Pilar:P-40x40' },
  Member: { old: 'IFCMEMBER', new: 'IFCMEMBER', type: 'IFCMEMBERTYPE', what: '.MEMBER.', family: 'Vigueta:VT-10x20' },
  Wall: { old: 'IFCWALL', new: 'IFCWALL', type: 'IFCWALLTYPE', what: '.STANDARD.', family: 'Muro basico:M-20' },
  Slab: { old: 'IFCSLAB', new: 'IFCSLAB', type: 'IFCSLABTYPE', what: '.FLOOR.', family: 'Forjado:F-20' },
  Door: { old: 'IFCDOOR', new: 'IFCDOOR', type: 'IFCDOORTYPE', what: '.DOOR.,.SINGLE_SWING_LEFT.', family: 'Puerta:PU-90' },
  DuctSegment: { old: 'IFCFLOWSEGMENT', new: 'IFCDUCTSEGMENT', type: 'IFCDUCTSEGMENTTYPE', what: '.RIGIDSEGMENT.', family: 'Conducto 40x30' },
  PipeSegment: { old: 'IFCFLOWSEGMENT', new: 'IFCPIPESEGMENT', type: 'IFCPIPESEGMENTTYPE', what: '.RIGIDSEGMENT.', family: 'Tubo 10' },
}
/** The class of an element in its file, as the app writes it. */
export const classOf = (m: Pick<Model, 'schema'>, e: El): string => (m.schema === 'IFC4' ? KINDS[e.c].new : KINDS[e.c].old)
/** Its name in the file: Revit writes family, type and number. The storey is in the type, so nothing repeats from storey to storey. */
export const nameOf = (m: Pick<Model, 'revit'>, e: El): string | null => (e.name === null ? null : m.revit ? `${KINDS[e.c].family} N${e.level}:${e.tag ?? tagOf(e)}` : e.name)
const tagOf = (e: El): string => { let h = 0; for (const c of e.key) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return String(300000 + (h % 600000)) }

export function ifcOf(m: Model): string {
  const four = m.schema === 'IFC4', k = m.unit === 'mm' ? 1000 : 1, day = String(m.version).padStart(2, '0')
  // Exporters number the lines again every time.
  const lines: string[] = []
  let n = 100 * m.version
  const add = (s: string): string => { lines.push(`#${++n}=${s};`); return `#${n}` }
  const pt = (...v: number[]): string => add(`IFCCARTESIANPOINT((${v.map((x) => real(x * k)).join(',')}))`), dir = (...v: number[]): string => add(`IFCDIRECTION((${v.map(real).join(',')}))`)
  const root = (what: string): string => `'${gid(`${m.salt ?? ''}${m.d}/${what}`)}',${own}`

  const app = m.revit ? ['Autodesk Revit 2021 (ENU)', '2021', 'Revit'] : ['Modelos con verdad conocida', '1', 'verdad']
  const maker = add(`IFCORGANIZATION($,${str(m.revit ? 'Autodesk Revit 2021 (ENU)' : 'Prueba')},$,$,$)`), person = add(`IFCPERSON($,'Prueba',$,$,$,$,$,$)`)
  const own = add(`IFCOWNERHISTORY(${add(`IFCPERSONANDORGANIZATION(${person},${maker},$)`)},${add(`IFCAPPLICATION(${maker},'${app[1]}','${app[0]}','${app[2]}')`)},$,.NOCHANGE.,$,$,$,${1790000000 + m.version * 86400})`)
  const zero = pt(0, 0, 0), up = dir(0, 0, 1), axes = add(`IFCAXIS2PLACEMENT3D(${zero},$,$)`), rad = add('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)')
  const units = add(`IFCUNITASSIGNMENT((${add(`IFCSIUNIT(*,.LENGTHUNIT.,${m.unit === 'mm' ? '.MILLI.' : '$'},.METRE.)`)},${add('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)')},${add('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)')},${rad}))`)
  const model = add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-005,${axes},$)`), body = add(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${model},$,.MODEL_VIEW.,$)`)
  const project = add(`IFCPROJECT(${root('project')},'0001',$,$,'Edificio de prueba','Proyecto',(${model}),${units})`)

  // Moved and turned where real files do it: in the place of the site.
  const a = (m.place.deg * Math.PI) / 180
  const sitePlace = add(`IFCLOCALPLACEMENT($,${add(`IFCAXIS2PLACEMENT3D(${pt(m.place.x, m.place.y, 0)},${up},${dir(Math.cos(a), Math.sin(a), 0)})`)})`)
  const site = add(`IFCSITE(${root('site')},'Parcela',$,$,${sitePlace},$,'Parcela',.ELEMENT.,$,$,0.,$,$)`)
  const buildingPlace = add(`IFCLOCALPLACEMENT(${sitePlace},${axes})`), building = add(`IFCBUILDING(${root('building')},'Edificio',$,$,${buildingPlace},$,'Edificio',.ELEMENT.,$,$,$)`)
  const levels = LEVELS.map((z, i) => { const p = add(`IFCLOCALPLACEMENT(${buildingPlace},${add(`IFCAXIS2PLACEMENT3D(${pt(0, 0, z)},$,$)`)})`); return { z, p, id: add(`IFCBUILDINGSTOREY(${root(`storey${i}`)},'Planta ${i}',$,$,${p},$,'Planta ${i}',.ELEMENT.,${real(z * k)})`) } })
  add(`IFCRELAGGREGATES(${root('rel-project')},$,$,${project},(${site}))`)
  add(`IFCRELAGGREGATES(${root('rel-site')},$,$,${site},(${building}))`)
  add(`IFCRELAGGREGATES(${root('rel-building')},$,$,${building},(${levels.map((l) => l.id).join()}))`)

  // A box, pushed along its longest side as a beam or a column is. Equal ones share the solid.
  const flat = add(`IFCAXIS2PLACEMENT2D(${pt(0, 0)},$)`), solids = new Map<string, string>(), alongX = dir(1, 0, 0), alongY = dir(0, 1, 0)
  const solidOf = ([x, y, z]: V3): string => {
    const key = [x, y, z].map(tidy).join(), have = solids.get(key)
    if (have) return have
    const long = z >= x && z >= y ? 2 : x >= y ? 0 : 1, box = (w: number, h: number): string => add(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${flat},${real(w * k)},${real(h * k)})`)
    const s = long === 2 ? add(`IFCEXTRUDEDAREASOLID(${box(x, y)},${add(`IFCAXIS2PLACEMENT3D(${pt(x / 2, y / 2, 0)},$,$)`)},${up},${real(z * k)})`)
      : long === 0 ? add(`IFCEXTRUDEDAREASOLID(${box(y, z)},${add(`IFCAXIS2PLACEMENT3D(${pt(0, y / 2, z / 2)},${alongX},${alongY})`)},${up},${real(x * k)})`)
        : add(`IFCEXTRUDEDAREASOLID(${box(x, z)},${add(`IFCAXIS2PLACEMENT3D(${pt(x / 2, 0, z / 2)},${alongY},${alongX})`)},${up},${real(y * k)})`)
    solids.set(key, s)
    return s
  }

  const inLevel = LEVELS.map((): string[] => []), ofType = new Map<string, { e: El; ids: string[] }>(), solid: string[] = [], rels: Array<() => void> = []
  for (const e of m.els) {
    const l = levels[e.level], kind = KINDS[e.c], tag = m.revit ? e.tag ?? tagOf(e) : e.tag
    const place = add(`IFCLOCALPLACEMENT(${l.p},${add(`IFCAXIS2PLACEMENT3D(${pt(e.at[0], e.at[1], e.at[2] - l.z)},$,$)`)})`)
    const shape = e.shape === false ? '$' : add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${add(`IFCSHAPEREPRESENTATION(${body},'Body','SweptSolid',(${solidOf(e.size)}))`)}))`)
    const size = `,${real(e.size[2] * k)},${real(Math.max(e.size[0], e.size[1]) * k)}`
    const last = e.c === 'Door' ? `${size}${four ? `,${kind.what},$` : ''}` : e.c === 'Slab' || four ? `,${kind.what}` : ''
    const id = add(`${classOf(m, e)}('${idOf(m, e)}',${own},${str(nameOf(m, e))},$,$,${place},${shape},${str(tag)}${last})`)
    inLevel[e.level].push(id)
    if (e.material !== false) solid.push(id)
    if (e.type !== null) { const t = `${e.c}|${e.type ?? `${kind.family} N${e.level}`}`, o = ofType.get(t); if (o) o.ids.push(id); else ofType.set(t, { e, ids: [id] }) }
    if (e.props) rels.push(() => {
      const props = Object.entries(e.props!).map(([p, v]) => add(`IFCPROPERTYSINGLEVALUE('${p}',$,${v === null ? '$' : typeof v === 'number' ? `IFCREAL(${real(v)})` : `IFCLABEL(${str(v)})`},$)`))
      add(`IFCRELDEFINESBYPROPERTIES(${root(`rel-pset/${e.key}`)},$,$,(${id}),${add(`IFCPROPERTYSET(${root(`pset/${e.key}`)},'${PSET}',$,(${props.join()}))`)})`)
    })
  }
  inLevel.forEach((ids, i) => { if (ids.length) add(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${root(`rel-storey${i}`)},$,$,(${ids.join()}),${levels[i].id})`) })
  for (const [t, { e, ids }] of ofType) {
    const kind = KINDS[e.c], name = t.slice(t.indexOf('|') + 1), type = e.c === 'Door' ? `IFCDOORTYPE(${root(`type/${t}`)},${str(name)},$,$,$,$,$,$,${kind.what},$,$)` : `${kind.type}(${root(`type/${t}`)},${str(name)},$,$,$,$,$,$,${kind.what})`
    add(`IFCRELDEFINESBYTYPE(${root(`rel-type/${t}`)},$,$,(${ids.join()}),${add(type)})`)
  }
  if (solid.length) add(`IFCRELASSOCIATESMATERIAL(${root('rel-material')},$,$,(${solid.join()}),${add(`IFCMATERIAL('Hormigon'${four ? ',$,$' : ''})`)})`)
  for (const r of rels) r()

  const when = `2026-11-${day}T10:00:00`
  const head = m.revit
    ? ["FILE_DESCRIPTION(('ViewDefinition [CoordinationView_V2.0]'),'2;1');", `FILE_NAME('0001','${when}',('Prueba'),('Prueba'),'The EXPRESS Data Manager Version 5.02.0100.07 : 28 Aug 2013','21.1.0.0 - Exporter 21.1.0.0 - Alternate UI 21.1.0.0','');`]
    : ["FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');", `FILE_NAME('${m.file}','${when}',('Prueba'),('Prueba'),'Modelos con verdad conocida','Modelos con verdad conocida','');`]
  return ['ISO-10303-21;', 'HEADER;', ...head, `FILE_SCHEMA(('${m.schema}'));`, 'ENDSEC;', 'DATA;', ...lines, 'ENDSEC;', 'END-ISO-10303-21;', ''].join('\n')
}
