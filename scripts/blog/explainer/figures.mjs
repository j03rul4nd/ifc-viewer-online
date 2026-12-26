// The explainer figures, one entry each. Pure data plus two small functions:
// `facts(ifc, elements)` reads every number from the IFC, and `group(e, facts)`
// says which finish an element wears (null hides it). Texts take the facts, so a
// number in a picture can never drift from the file. `**bold**` is the accent.
//
// IFC class names, property names, profiles and GlobalIds are never translated.
// A group with `xray` (0-1) shows through whatever stands in front of it.
// The words live in texts.mjs, by figure and language; the wordless render is shared.
// Claims shrink to fit the box in `claim`; anything that still collides is rejected.

import { FILE_FIGURES } from './figures-files.mjs'
import { TEXT } from './texts.mjs'

export const INK = '#1F1E1B', RED = '#D92B2B'
/** Number formats a text may use, in its own language. */
export const formats = (lang) => {
  const f = (n, d) => new Intl.NumberFormat(lang, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n)
  return { n: (x) => f(x, 0), t: (kg) => f(kg / 1000, 1), m2: (x) => f(x, 2) }
}
/** Finishes shared by the figures: matte, pale, one accent. */
const PALE = { color: '#D8D0C4' }
const GLASS = { color: '#6F9A9C', roughness: 0.35, specular: 0.4 }
const ACCENT = { color: '#D8201C', roughness: 0.6, glow: 0.12 }

const HOTEL = (d) => `public/models/hotel-vela/BCN-IVO-ZZ-XX-M3-${d}-0002.ifc`
const POBLENOU = (d) => `public/models/poblenou/BCN-IVO-ZZ-XX-M3-${d}-0001.ifc`
const VIENNA = 'public/models/tuwien-vienna/vienna-apartment-building.ifc', TU_WIEN = 'IFC: Fischer et al., TU Wien (CC BY 4.0)'
const AMBER_INK = '#B86200'
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
const STEEL = 'public/models/steel-demo/steel-hall.ifc'
/** CC BY 4.0, (C) buildingSMART International Ltd. Downloaded to a temp folder, never committed. */
const BRIDGE = { file: 'Infra-Bridge.ifc', url: 'https://raw.githubusercontent.com/buildingSMART/Sample-Test-Files/main/IFC%204.3.2.0%20(IFC%204.3%20ADD2)/Simple-Scene/Infra-Bridge.ifc' }

/** MIT, (C) buildingSMART International Ltd: a girder bridge with its alignment. Pinned commit, never committed here. */
const GIRDERS = { file: 'pass-sps005-valid_structural_relationship.ifc', url: 'https://raw.githubusercontent.com/buildingSMART/ifc-gherkin-rules/ce6f7087902f4cdef8251a60a8bf734095044773/test/files/SPS/sps005/pass-sps005-valid_structural_relationship.ifc' }

const must = (ok, what) => { if (!ok) throw new Error(`fact check failed: ${what}`) }

/** Every property and quantity of every element: own sets and those of its type. */
function propertiesByElement({ line, all, val, idsOf }) {
  const out = new Map()
  const add = (id, setId) => {
    const set = line(setId), p = out.get(id) ?? {}
    for (const q of idsOf(set.Quantities ?? set.HasProperties)) { const x = line(q); p[`${val(set.Name)}.${val(x.Name)}`] = val(x.NominalValue ?? x.WeightValue ?? x.VolumeValue ?? x.AreaValue ?? x.LengthValue) }
    out.set(id, p)
  }
  for (const r of all('IFCRELDEFINESBYPROPERTIES')) { const l = line(r); for (const o of idsOf(l.RelatedObjects)) add(o, val(l.RelatingPropertyDefinition)) }
  for (const r of all('IFCRELDEFINESBYTYPE')) { const l = line(r), t = line(val(l.RelatingType)); for (const o of idsOf(l.RelatedObjects)) for (const s of idsOf(t.HasPropertySets)) add(o, s) }
  return out
}

/** Hits of the product's clash engine: element pairs of model `a` against model `b`, per test. */
async function clashes(appModule, elements, a, b, tests) {
  const { runClashTests } = await appModule('src/lib/clash/engine.ts')
  const offsets = [0], positions = []
  for (const e of elements) { for (const n of e.idx) positions.push(e.pos[n * 3], e.pos[n * 3 + 1], e.pos[n * 3 + 2]); offsets.push(positions.length) }
  const of = (m) => elements.flatMap((e, i) => (e.model === m ? [i] : []))
  const out = runClashTests({ positions: Float32Array.from(positions), offsets, modelIndex: elements.map((e) => e.model), tests: tests.map(([kind, tolerance], i) => ({ id: String(i), kind, tolerance, a: of(a), b: of(b) })) })
  return tests.map((_, i) => out.filter((c) => c.test === String(i)).map((c) => ({ ...c, a: elements[c.a], b: elements[c.b] })))
}

export const FIGURES = [
  {
    slug: 'ifc-walls-missing-fire-rating',
    // The architectural IFC only: the 116 core walls of the structural one do carry
    // REI 120, so that file must not be in the picture and the note must say which one this is.
    model: HOTEL('A'),
    facts(ifc) {
      const walls = ifc.all('IFCWALL', true), props = propertiesByElement(ifc)
      const rated = walls.filter((w) => Object.keys(props.get(w) ?? {}).some((k) => /\.fire\s*rating$/i.test(k)))
      must(rated.length === 0, `${rated.length} walls do have a FireRating`)
      return { walls: walls.length, rated: rated.length }
    },
    group: (e) => (e.type === 'IfcWall' ? 'walls' : e.type === 'IfcCurtainWall' ? 'glass' : 'rest'),
    groups: { walls: { finish: ACCENT, xray: 0.88 }, glass: { finish: GLASS }, rest: { finish: PALE } },
    camera: { azimuth: -66, elevation: 5, lens: 70, frame: [0.045, 0.05, 0.61, 0.92] },
    pills: [
      { group: 'walls', near: [0.355, 0.215], at: [800, 165], tone: RED },
      { group: 'walls', near: [0.4, 0.5], at: [800, 290], tone: RED },
    ],
    claim: { at: [1015, 530], width: 545, height: 300 },
  },
  {
    slug: 'ifc-bridge-parts-not-storeys',
    model: BRIDGE,
    credit: 'IFC: buildingSMART International (CC BY 4.0)',
    facts({ all, line, val, idsOf }, elements) {
      // The girder road bridge: the only one of the three that declares a DECK part.
      const kids = new Map(all('IFCRELAGGREGATES').map((r) => { const l = line(r); return [val(l.RelatingObject), idsOf(l.RelatedObjects)] }))
      const parts = (id) => (kids.get(id) ?? []).flatMap((k) => [k, ...parts(k)]).filter((k) => all('IFCBRIDGEPART').includes(k))
      const bridges = all('IFCBRIDGE').map((id) => ({ id, parts: [...new Set(parts(id))].map((p) => ({ id: p, use: val(line(p).PredefinedType) })) }))
      const b = bridges.find((x) => x.parts.some((p) => p.use === 'DECK'))
      must(b?.parts.filter((p) => p.use === 'NOTDEFINED').every((p) => val(line(p.id).ObjectType) === 'approach'), 'the untyped parts are approaches')
      must(b && b.parts.some((p) => p.use === 'PIER'), 'no bridge with a deck and a pier')
      must(elements.filter((e) => e.ancestors.includes(b.id)).every((e) => b.parts.some((p) => p.id === e.ancestors[0])), 'an element hangs from something other than a part')
      return { bridge: b.id, parts: b.parts.length, use: Object.fromEntries(b.parts.map((p) => [p.id, p.use])), direct: kids.get(b.id).length }
    },
    group: (e, f) => (e.ancestors.includes(f.bridge) ? f.use[e.ancestors[0]].toLowerCase() : null),
    groups: {
      deck: { finish: { color: '#D8201C', roughness: 0.6 }, offset: [0, 3.6, 0] },
      superstructure: { finish: { color: '#E9A23B' }, offset: [0, 1.9, 0] },
      notdefined: { finish: PALE, offset: [0, 1.0, 0] },
      // The abutments hang from the approaches in the file, so they move with them.
      abutment: { finish: PALE, offset: [0, 1.0, 0] },
      pier: { finish: { color: '#2F6F73' }, offset: [0, 0, 0] },
    },
    camera: { azimuth: -20, elevation: 24, lens: 70, frame: [0.07, 0.08, 0.61, 0.9] },
    pills: [
      { group: 'deck', near: [0.522, 0.25], at: [900, 195], tone: RED },
      { group: 'superstructure', near: [0.51, 0.41], at: [900, 325], tone: '#9A5B00' },
      { group: 'notdefined', near: [0.608, 0.52], at: [1010, 441], tone: '#6B6154' },
      { group: 'pier', near: [0.15, 0.66], at: [40, 706], tone: '#23585B' },
    ],
    claim: { at: [1040, 655], width: 520, height: 235 },
  },
  {
    slug: 'steel-tonnage-by-profile',
    model: STEEL,
    facts(ifc) {
      // Same order as the takeoff panel: weight in the file, else net volume × 7850.
      const props = propertiesByElement(ifc), profiles = {}
      let total = 0, unweighed = 0
      for (const t of ['IFCCOLUMN', 'IFCBEAM', 'IFCMEMBER', 'IFCPLATE', 'IFCMECHANICALFASTENER', 'IFCELEMENTASSEMBLY']) for (const id of ifc.all(t)) {
        const p = props.get(id) ?? {}, find = (re) => Object.entries(p).find(([k]) => re.test(k))?.[1]
        const kg = find(/\.NetWeight$/) ?? find(/\.Weight$/) ?? (find(/\.NetVolume$/) != null ? find(/\.NetVolume$/) * 7850 : null)
        if (kg == null) { unweighed++; continue }
        const o = (profiles[find(/\.Profile$/)] ??= { n: 0, kg: 0, ids: [] })
        o.n++; o.kg += kg; o.ids.push(id); total += kg
      }
      return { profiles, total, unweighed }
    },
    group: (e, f) => ({ IPE400: 'ipe400', HEA300: 'hea300', IPE160: 'ipe160', UPE160: 'upe160' })[Object.keys(f.profiles).find((k) => f.profiles[k].ids.includes(e.id))] ?? 'rest',
    groups: {
      ipe400: { finish: { color: '#D8201C', roughness: 0.6 } },
      hea300: { finish: { color: '#1F5F66' } },
      ipe160: { finish: { color: '#EBA53A' } },
      upe160: { finish: { color: '#7FA8AB' } },
      rest: { finish: PALE },
    },
    camera: { azimuth: -52, elevation: 24, lens: 60, frame: [0.05, 0.19, 0.69, 0.84] },
    pills: [
      { group: 'ipe400', near: [0.3, 0.3], at: [300, 90], dot: '#D8201C' },
      { group: 'ipe160', near: [0.5, 0.3], at: [760, 90], dot: '#EBA53A' },
      { group: 'hea300', near: [0.394, 0.755], at: [430, 806], dot: '#1F5F66' },
      { group: 'upe160', near: [0.55, 0.57], at: [790, 690], dot: '#7FA8AB' },
    ],
    claim: { at: [1180, 450], width: 390, height: 235 },
  },
  {
    slug: 'ifc-walls-same-name',
    model: VIENNA,
    credit: TU_WIEN,
    accent: AMBER_INK,
    facts({ all, line, val }) {
      const ids = all('IFCWALL', true).filter((w) => val(line(w).Name) === 'Wand-003')
      return { ids, walls: ids.length }
    },
    group: (e, f) => ([e.id, ...e.ancestors].some((a) => f.ids.includes(a)) ? 'same' : e.type === 'IfcWindow' ? 'glass' : 'rest'),
    groups: { same: { finish: { color: '#EE8B12', roughness: 0.6, glow: 0.1 }, xray: 0.86 }, glass: { finish: GLASS }, rest: { finish: PALE } },
    camera: { azimuth: -50, elevation: 24, lens: 70, frame: [0.4, 0.1, 0.96, 0.9] },
    pills: [
      { group: 'same', near: [0.56, 0.35], at: [470, 110], tone: AMBER_INK },
      { group: 'same', near: [0.75, 0.3], at: [1180, 70], tone: AMBER_INK },
      { group: 'same', near: [0.6, 0.75], at: [640, 780], tone: AMBER_INK },
    ],
    checkAnchors([hits], f) {
      const walls = hits.map((h) => [h.id, ...h.ancestors].find((a) => f.ids.includes(a)))
      must(new Set(walls).size === 3, 'the three labels point at three different walls')
    },
    claim: { at: [70, 430], width: 480, height: 330 },
  },
  {
    slug: 'ifc-wall-net-gross-area',
    model: VIENNA,
    credit: TU_WIEN,
    accent: '#1E7A45',
    facts(ifc, elements, { readOne }) {
      const { all, line, val } = ifc
      const wall = all('IFCWALL', true).find((w) => val(line(w).GlobalId) === '1HtCAoIo54K96NGHBQl4DM')
      const p = propertiesByElement(ifc).get(wall)
      // The voids are cut by long prisms: flatten each onto the wall to get its true outline.
      // Its run is the longest straight edge of the outer layer; its face, the side away from the rest of the building.
      const outer = elements.filter((e) => e.ancestors[0] === wall).at(-1), at = (n) => [outer.pos[n * 3], outer.pos[n * 3 + 1], outer.pos[n * 3 + 2]]
      let run = [0, 0], long = 0
      for (let k = 0; k < outer.idx.length; k++) {
        const p = at(outer.idx[k]), q = at(outer.idx[k % 3 === 2 ? k - 2 : k + 1]), d = Math.hypot(q[0] - p[0], q[2] - p[2])
        if (Math.abs(q[1] - p[1]) < 1e-4 && d > long) { long = d; run = [(q[0] - p[0]) / d, (q[2] - p[2]) / d] }
      }
      let n = [-run[1], 0, run[0]]
      const reach = (x, z) => x * n[0] + z * n[2], house = elements.reduce((t, e) => [t[0] + (e.min[0] + e.max[0]) / 2, t[1] + (e.min[2] + e.max[2]) / 2], [0, 0]).map((v) => v / elements.length)
      if (reach(outer.pos[0], outer.pos[2]) < reach(...house)) n = n.map((v) => -v)
      let face = -Infinity
      for (let k = 0; k < outer.pos.length; k += 3) face = Math.max(face, reach(outer.pos[k], outer.pos[k + 2]))
      face -= 0.06 // just behind the plaster
      const voids = all('IFCRELVOIDSELEMENT').map(line).filter((l) => val(l.RelatingBuildingElement) === wall).map((l) => val(l.RelatedOpeningElement))
      for (const id of voids) {
        const e = readOne(ifc, id)
        e.min = [Infinity, Infinity, Infinity]; e.max = [-Infinity, -Infinity, -Infinity]
        for (let k = 0; k < e.pos.length; k += 3) {
          const d = reach(e.pos[k], e.pos[k + 2]) - face
          e.pos[k] -= d * n[0]; e.pos[k + 2] -= d * n[2]
          for (let i = 0; i < 3; i++) { e.min[i] = Math.min(e.min[i], e.pos[k + i]); e.max[i] = Math.max(e.max[i], e.pos[k + i]) }
        }
        elements.push({ ...e, key: `void${id}` })
      }
      const net = p['Qto_WallBaseQuantities.NetSideArea'], gross = p['Qto_WallBaseQuantities.GrossSideArea']
      return { wall, net, gross, sum: net + gross, openings: voids.length }
    },
    group: (e, f) => (e.type === 'IfcOpeningElement' ? 'voids' : e.ancestors[0] === f.wall ? 'wall' : e.type === 'IfcWindow' ? 'glass' : 'rest'),
    groups: { wall: { finish: { color: '#2F9A5C', roughness: 0.6 }, offset: [8.3, 0, 10] }, voids: { finish: { color: '#F2C777' }, offset: [8.3, 0, 10] }, glass: { finish: GLASS }, rest: { finish: PALE } },
    camera: { azimuth: -62, elevation: 16, lens: 70, frame: [0.05, 0.07, 0.66, 0.86] },
    pills: [
      { group: 'wall', near: [0.5, 0.6], at: [1010, 560], tone: '#1E7A45' },
      { group: 'voids', near: [0.4, 0.7], at: [1010, 690], tone: '#8A5A00' },
    ],
    claim: { at: [1080, 300], width: 480, height: 330 },
  },
  {
    slug: 'ids-check-walls-pass-fail',
    model: [POBLENOU('A'), POBLENOU('S')],
    async facts(ifc, _elements, { ifcs, appModule }) {
      // The product's own IDS engine on its built-in sample "Walls have a fire rating".
      const [{ IDS_EXAMPLES }, { parseIds }, { gatherIdsElements }, { checkSpec }] = await Promise.all(['ids-examples', 'ids-parser', 'ids-gather', 'ids-engine'].map((m) => appModule(`src/lib/ids/${m}.ts`)))
      const doc = parseIds(IDS_EXAMPLES.find((x) => x.id === 'wall-fire-rating').xml), els = await gatherIdsElements(ifc.api, ifc.model, doc)
      const r = checkSpec(doc.specifications[0], els, { modelSchema: ifc.api.GetModelSchema(ifc.model) })
      must(ifcs[1].all('IFCWALL', true).length === 0, 'the structural file has no walls of its own')
      const props = propertiesByElement(ifc), walls = ifc.all('IFCWALL', true)
      const rating = (w) => props.get(w)?.['Pset_WallCommon.FireRating'] ?? null
      const pass = walls.filter(rating), fail = walls.filter((w) => !rating(w))
      must(r.passedCount === pass.length && r.failedCount === fail.length, `IDS engine ${r.passedCount}/${r.failedCount}, file ${pass.length}/${fail.length}`)
      must(pass.every((w) => rating(w) === 'EI 60'), 'every rated wall says EI 60')
      must(fail.every((w) => /^Parapet/.test(ifc.val(ifc.line(w).Name))), 'the failing walls are the parapets')
      return { pass, fail, passed: pass.length, failed: fail.length }
    },
    group: (e, f) => (e.model === 0 && f.pass.includes(e.id) ? 'pass' : e.model === 0 && f.fail.includes(e.id) ? 'fail' : e.type === 'IfcFooting' ? null : e.type === 'IfcPlate' ? 'glass' : 'rest'),
    groups: { pass: { finish: { color: '#2F9A5C', roughness: 0.6, glow: 0.1 }, xray: 0.86 }, fail: { finish: ACCENT, xray: 0.86 }, glass: { finish: GLASS }, rest: { finish: PALE } },
    camera: { azimuth: -58, elevation: 26, lens: 70, frame: [0.36, 0.2, 0.96, 0.86] },
    pills: [
      { group: 'fail', near: [0.6, 0.3], at: [700, 90], tone: RED },
      { group: 'pass', near: [0.65, 0.65], at: [900, 790], tone: '#1E7A45' },
    ],
    claim: { at: [70, 440], width: 505, height: 330 },
  },
  {
    slug: 'cloud-or-browser-ifc-check',
    model: [POBLENOU('A'), POBLENOU('S')],
    facts: () => ({}),
    copies: 3,
    group: (e, _f, copy) => (e.type === 'IfcFooting' ? null : copy === 1 ? 'sent' : `${e.type === 'IfcPlate' ? 'glass' : 'rest'}${copy}`),
    groups: {
      glass0: { finish: GLASS }, rest0: { finish: PALE },
      sent: { finish: { color: '#D8201C', roughness: 0.6 }, offset: [78, 0, 0] },
      glass2: { finish: GLASS, offset: [0, 0, 56] }, rest2: { finish: PALE, offset: [0, 0, 56] },
    },
    outlines: [
      { points: rect(-7, -29, 43, 7), color: '#8B8478', width: 0.7 },
      { points: rect(71, -29, 121, 7), color: RED, width: 0.7 },
      { points: [[46, -11], [63, -11]], closed: false, color: RED, width: 1.5, arrow: 1.6 },
      { points: rect(-7, 27, 43, 63), color: '#1F6B70', width: 1.1 },
    ],
    camera: { azimuth: -78, elevation: 34, lens: 70, frame: [0.04, 0.13, 0.96, 0.95] },
    pills: [
      { group: 'sent', near: [0.8, 0.2], at: [1282, 50], align: 'center', tone: RED },
      { group: 'rest2', near: [0.35, 0.7], at: [735, 560], tone: '#1F6B70' },
    ],
    claim: { at: [900, 740], width: 640, height: 170 },
  },
  {
    slug: 'hard-clash-or-clearance',
    model: [POBLENOU('S'), POBLENOU('M')],
    async facts(_ifc, elements, { appModule }) {
      const find = (name) => elements.find((e) => e.name === name)
      const duct = find('Supply Duct Spine - Ground'), column = find('Column D3 - Ground'), beam = find('Beam D3-E3 - Level 01')
      const run = await clashes(appModule, elements, 1, 0, [['hard', 0.01], ['clearance', 0.4], ['clearance', 0.1]])
      const of = (i, other) => run[i].find((c) => c.a === duct && c.b === other)
      must(Math.abs(duct.max[1] - 3) < 1e-3 && Math.abs(beam.min[1] - 3.3) < 1e-3, 'the gap runs from 3.00 to 3.30 m')
      must(of(0, column) && !of(0, beam), 'the duct cuts the column and not the beam')
      must(of(1, beam) && !of(2, beam), 'the beam fails a 400 mm test and passes a 100 mm one')
      return { duct: duct.key, column: column.key, beam: beam.key, overlap: Math.round(of(0, column).depth * 1000), gap: Math.round(of(1, beam).distance * 1000) }
    },
    group: (e, f) => (e.key === f.duct ? 'duct' : e.key === f.column ? 'column' : e.key === f.beam ? 'beam' : /^(Column [B-E]3 - Ground|Beam [B-D]3-[C-E]3 - Level 01)$/.test(e.name) ? 'rest' : null),
    groups: { duct: { finish: { color: '#EBA53A', roughness: 0.55 } }, column: { finish: ACCENT, xray: 0.75 }, beam: { finish: { color: '#2F7C82' } }, rest: { finish: PALE } },
    camera: { azimuth: -64, elevation: 13, lens: 60, frame: [0.05, 0.34, 0.95, 0.9] },
    // The gap, measured where it is: from the top of the duct to the underside of the beam.
    dims: [{ from: [25.2, 3, -14.1], to: [25.2, 3.3, -14.1] }],
    pills: [
      { group: 'column', near: [0.6, 0.55], at: [900, 700], align: 'right', tone: RED },
      { dim: 0, at: [1536, 250], align: 'right', tone: INK },
    ],
    claim: { at: [70, 150], width: 1000, height: 165, size: 72 },
  },
  {
    slug: 'ifc-clearance-tight-spots',
    model: [HOTEL('S'), HOTEL('M')],
    async facts(_ifc, elements, { ifcs, appModule }) {
      const [run] = await clashes(appModule, elements, 1, 0, [['clearance', 0.1]])
      const storey = (e) => e.ancestors.map((a) => ifcs[1].val(ifcs[1].line(a).Name)).find((n) => /^(Ground|Level)/.test(n))
      const at = {}
      for (const c of run) (at[/Ground$/.test(c.a.name) ? 'Ground' : /Level 26$/.test(c.a.name) ? 'Level 26' : storey(c.a) ?? '?'] ??= []).push(c.a.key)
      must(run.every((c) => /^Supply Riser/.test(c.a.name)), 'only risers are on the list')
      must(Object.keys(at).sort().join() === 'Ground,Level 26', `storeys ${Object.keys(at)}`)
      return { spots: run.length, ground: at.Ground, top: at['Level 26'], gaps: run.map((c) => Math.round(c.distance * 1000)) }
    },
    group: (e, f) => (f.ground.includes(e.key) ? 'ground' : f.top.includes(e.key) ? 'top' : e.max[1] < -0.2 ? null : e.type === 'IfcDuctSegment' ? 'ducts' : 'rest'),
    groups: { ground: { finish: { ...ACCENT, glow: 0.35 }, xray: 0.9 }, top: { finish: { ...ACCENT, glow: 0.35 }, xray: 0.9 }, ducts: { finish: { color: '#B9CCCA' }, xray: 0.9 }, rest: { finish: PALE } },
    camera: { azimuth: -118, elevation: 9, lens: 70, frame: [0.4, 0.05, 0.97, 0.92] },
    pills: [
      { group: 'top', near: [0.65, 0.12], at: [900, 90], align: 'right', tone: RED },
      { group: 'ground', near: [0.65, 0.8], at: [622, 700], align: 'right', tone: RED },
    ],
    claim: { at: [70, 420], width: 480, height: 260 },
  },
  {
    slug: 'bcf-viewpoint-axes-converted',
    model: [POBLENOU('A'), POBLENOU('S')],
    facts: () => ({}),
    group: (e) => (e.name === 'Glazed Panel South 08 - Level 01' ? 'issue' : e.type === 'IfcFooting' ? null : e.type === 'IfcPlate' ? 'glass' : 'rest'),
    groups: { issue: { finish: { ...ACCENT, glow: 0.2 }, xray: 0.95 }, glass: { finish: GLASS }, rest: { finish: PALE } },
    // `solid`: no x-ray, what this camera cannot see stays hidden.
    panels: [
      { at: [32, 200], size: [756, 640], camera: { azimuth: -58, elevation: 24, lens: 55, straight: true, frame: [0.07, 0.16, 0.93, 0.92] }, pills: [{ at: [62, 226], tone: '#1F6B70' }] },
      { at: [812, 200], size: [756, 640], noGround: true, solid: true, camera: { azimuth: -58, elevation: 24, lens: 55, unconverted: true, frame: [0.07, 0.16, 0.93, 0.92] }, pills: [{ at: [842, 226], tone: RED }] },
    ],
    claim: { at: [70, 105], width: 1460, height: 90, size: 72 },
  },
  {
    slug: 'ifc-elements-listed-under-wrong-storey',
    model: 'public/samples/ifc/fault-wrong-storey.ifc',
    facts({ all, line, val, idsOf }) {
      const named = (id) => val(line(id).Name)
      const rel = all('IFCRELCONTAINEDINSPATIALSTRUCTURE').map(line).find((l) => named(val(l.RelatingStructure)) === 'Level 01')
      return { wrong: idsOf(rel.RelatedElements).filter((id) => / - Level 02$/.test(named(id))) }
    },
    // Level 02 and the roof are switched off: what is left up there belongs to Level 01 in the file.
    group: (e, f) => ([e.id, ...e.ancestors].some((a) => f.wrong.includes(a)) ? 'wrong' : / - Level 02$|Roof|Parapet/i.test(e.name) || e.type === 'IfcFooting' || e.type === 'IfcSpace' ? null : e.type === 'IfcPlate' ? 'glass' : 'rest'),
    groups: { wrong: { finish: ACCENT }, glass: { finish: GLASS }, rest: { finish: PALE } },
    camera: { azimuth: -56, elevation: 24, lens: 70, frame: [0.36, 0.14, 0.97, 0.9] },
    pills: [{ group: 'wrong', near: [0.62, 0.25], at: [560, 120], tone: RED }],
    claim: { at: [70, 420], width: 500, height: 330 },
  },
  {
    slug: 'ifc-4-3-drawn-and-listed',
    model: GIRDERS,
    credit: 'IFC: buildingSMART International, ifc-gherkin-rules (MIT)',
    facts({ all }, elements) {
      const drawn = (type) => elements.filter((e) => e.type === type).length
      const f = { beams: drawn('IfcBeam'), slabs: drawn('IfcSlab'), railings: drawn('IfcRailing'), alignments: all('IFCALIGNMENT').length, beamsInFile: all('IFCBEAM').length }
      must(f.beams === f.beamsInFile && f.beams === 5 && f.slabs === 1 && f.railings === 2, `the bridge changed: ${JSON.stringify(f)}`)
      must(f.alignments === 1 && drawn('IfcAlignment') === 0, 'the alignment is in the file and has no shape in the viewer')
      return f
    },
    group: (e) => ({ IfcBeam: 'beams', IfcSlab: 'slab', IfcRailing: 'railings' })[e.type] ?? null,
    groups: {
      beams: { finish: { color: '#E9A23B' }, offset: [0, 0, 0] },
      slab: { finish: PALE, offset: [0, 3.2, 0] },
      railings: { finish: { color: '#2F6F73' }, offset: [0, 3.2, 0] },
    },
    camera: { azimuth: 8, elevation: 20, lens: 60, frame: [0.04, 0.12, 0.62, 0.86] },
    pills: [
      { group: 'railings', near: [0.45, 0.2], at: [780, 110], tone: '#23585B' },
      { group: 'slab', near: [0.5, 0.3], at: [900, 215], tone: '#6B6154' },
      { group: 'beams', near: [0.25, 0.75], at: [80, 660], tone: '#9A5B00' },
      { at: [1010, 740], tone: RED },
    ],
    claim: { at: [1010, 530], width: 545, height: 300 },
  },
].map((f) => ({ ...f, text: TEXT[f.slug] })).concat(FILE_FIGURES)
