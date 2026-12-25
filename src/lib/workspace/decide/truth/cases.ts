// ─── The cases, and what is true in each one ─────────────────────────────────
// Two statements that do not know each other: `esperado` is worked out from the
// boxes (./ifc.ts), and `HAND` says by hand, version by version, what each
// scene was drawn to be. ./models.test.ts checks one against the other, and
// both against the engine. Nothing here looks at how the app decides.

import { classOf, crossings, depthOf, gid, idOf, ifcOf, nameOf, relOf, shared, type Crossing, type El, type Model, type Trade, type V3 } from './ifc.ts'

// ── What is said to be true ───────────────────────────────────────────────────

export type ClashTruth = 'new' | 'same' | 'resolved' | 'gone' | 'unknown'
export interface End { d: Trade; g: string; /** Its GlobalId in the version before, when it is another. */ was?: string; n: string | null }
export interface StepClash {
  /** The scene it belongs to, and which one of it. */
  id: string
  a: End; b: End
  kind: 'hard' | 'duplicate'
  /** Metres one goes into the other in each version. Null = they do not cross, or it is a copy, or it cannot be measured. */
  before: number | null
  now: number | null
  state: ClashTruth
  why?: 'no-shape'
  /** The app may also say that it does not know: with the files alone nobody could be sure. */
  orUnknown?: true
}
export interface StepProblem {
  id: string
  rule: string
  /** Null in a line that speaks for many. */
  g: string | null
  state: 'new' | 'same' | 'fixed' | 'gone'
  before?: string; now?: string
  count?: { before: number | null; after: number | null }
}
export interface Step {
  /** Null = the first one. */
  from: number | null
  to: number
  files: string[]
  clashes: StepClash[]
  problems: StepProblem[]
  /** How many there are of each state, everything included. */
  totals: { clashes: Partial<Record<ClashTruth, number>>; problems: Partial<Record<StepProblem['state'], number>> }
  /** GlobalIds made again in this version: the one before → the one now. */
  renamed?: Partial<Record<Trade, Record<string, string>>>
}
export type Because =
  | { what: 'deeper'; from: number; to: number }
  | { what: 'moved'; by: number }
  | { what: 'more'; from: number; to: number }
  | { what: 'value'; from: string; to: string }
export interface After {
  version: number
  /** `holds`: still accepted. `back`: it is not the same any more. `absent`: there is nothing to accept in this version. */
  is: 'holds' | 'back' | 'absent'
  /** How many of the accepted ones, when it speaks of several. */
  n?: number
  because?: Because
  /** The app may also not recognise it, and then it must say so: never accepted by guess. */
  orUnknown?: true
  /** New ones of the same kind, that nobody has accepted. */
  added?: number
}
export interface Decision { id: string; /** Version it was taken in. */ at: number; /** Scenes it is about. */ on: string[]; about: 'clash' | 'problem'; after: After[] }
export interface Expected {
  case: string
  what: string
  metres: 'depths in metres: the shortest side of what the two boxes share, in the axes of the building'
  check: 'quality' | 'requisitos.ids'
  steps: Step[]
  decisions: Decision[]
  /** Said apart because it is not geometry: what a person would expect. */
  notes?: string[]
}
export interface Case { name: string; what: string; models: Model[]; expected: Expected; ids?: string; lines: Array<[file: string, text: string]>; hand: Record<string, string[]> }

// ── Scenes ────────────────────────────────────────────────────────────────────

const HOME = { x: 0, y: 0, deg: 0 }
const Z = [0, 3.5, 7]
type Kind = 'Beam' | 'Column' | 'Wall' | 'Slab'
/** What the structure has in one place of 6 m, and the duct or pipe that goes `d` metres into it. Below zero it stays that far away. */
function scene(key: string, kind: Kind, m: 'DuctSegment' | 'PipeSegment', bay: number, level: number, d: number, o: { along?: number } = {}): { s: El; m: El } {
  const x = bay * 6, z = Z[level], along = o.along ?? 0
  const [w, h] = m === 'DuctSegment' ? [0.4, 0.3] : [0.2, 0.2]
  const s = (at: V3, size: V3): El => ({ key: `${key}/s`, c: kind, name: `${key}-S`, at, size, level }), duct = (at: V3, size: V3): El => ({ key: `${key}/m`, c: m, name: `${m === 'DuctSegment' ? 'Conducto' : 'Tubo'} ${key}`, type: `${m === 'DuctSegment' ? 'Conducto 40x30' : 'Tubo 20'} P${level}`, at, size, level })
  // A beam or a slab, and the duct coming up into it from below.
  if (kind === 'Beam') return { s: s([x, 0, z + 2.6], [4, 0.3, 0.5]), m: duct([x + 1.5 + along, -1.35, z + 2.6 + d - h], [w, 3, h]) }
  if (kind === 'Slab') return { s: s([x, -2, z + 2.9], [4, 4, 0.2]), m: duct([x + 1.5 + along, -1.5, z + 2.9 + d - h], [w, 3, h]) }
  // A column, and the duct that runs beside it.
  if (kind === 'Column') return { s: s([x + 1, 0, z], [0.4, 0.4, 3.2]), m: duct([x + 1.4 - d, -1.3 + along, z + 2], [w, 3, h]) }
  // A wall, and the duct that ends in it.
  return { s: s([x, 0, z], [4, 0.2, 3.2]), m: duct([x + 1.8 + along, 0.2 - d, z + 2], [w, 2.5, h]) }
}
const FLOORS: El[] = Z.map((z, i) => ({ key: `floor${i}`, c: 'Slab', name: `Suelo ${i}`, at: [-2, -4, z - 0.2], size: [100, 26, 0.2], level: i }))

/** The scenes of one version, already split between the two models. `null` = that one is not in the file. */
type Drawn = Record<string, { s: El | null; m: El | null } | null>
const pick = (d: Drawn, k: 's' | 'm'): El[] => Object.values(d).flatMap((x) => x?.[k] ?? [])

// ── From the boxes to the truth ───────────────────────────────────────────────

interface Seen { key: string; x: Crossing; kind: 'hard' | 'duplicate' }
const sceneOf = (e: El): string => e.key.split('/')[0]

/** What crosses in one version, by who they are and not by their GlobalId. */
function crossingsOf(ms: Model[]): Map<string, Seen> {
  const out = new Map<string, Seen>()
  const [m, s] = [ms.find((x) => x.d === 'M'), ms.find((x) => x.d !== 'M')]
  if (!m || !s) return out
  for (const x of crossings(m, s)) out.set(`${x.a.key}~${x.b.key}`, { key: `${x.a.key}~${x.b.key}`, x, kind: x.depth === null ? 'duplicate' : 'hard' })
  return out
}

/** The models standing in each version: the last one of each discipline up to it. */
export const standing = (models: readonly Model[], version: number): Model[] => (['S', 'A', 'M'] as const).flatMap((d) => models.filter((m) => m.d === d && m.version <= version).sort((a, b) => b.version - a.version)[0] ?? [])

/** An element without a shape is a warning of its own, besides the crossings that nobody can measure. */
function shapeless(from: Model | null, to: Model): StepProblem[] {
  const bare = (m: Model | null, key: string): boolean => m?.els.some((e) => e.key === key && e.shape === false) ?? false
  const line = (e: El, m: Model, state: StepProblem['state']): StepProblem => ({ id: 'shapeless', rule: 'RULE_NO_GEOMETRY', g: idOf(m, e), state })
  return [...to.els.filter((e) => e.shape === false).map((e) => line(e, to, bare(from, e.key) ? 'same' : 'new')),
    ...(from?.els ?? []).filter((e) => e.shape === false && !bare(to, e.key)).map((e) => { const n = to.els.find((x) => x.key === e.key); return n ? line(n, to, 'fixed') : line(e, from!, 'gone') })]
}
function stepsOf(models: Model[], o: { loose?: ReadonlySet<string>; problems?: (from: Model | null, to: Model) => StepProblem[] } = {}): Step[] {
  const versions = [...new Set(models.map((m) => m.version))].sort((a, b) => a - b)
  return versions.map((to, i): Step => {
    const from = i ? versions[i - 1] : null, now = standing(models, to), old = from === null ? [] : standing(models, from)
    const arrived = models.filter((m) => m.version === to), remade = new Set(arrived.filter((m) => old.some((w) => w.d === m.d && w.salt !== m.salt)).map((m) => m.d))
    const seen = crossingsOf(now), was = crossingsOf(old), clashes: StepClash[] = []
    const find = (ms: Model[], key: string): { m: Model; e: El } | null => { for (const m of ms) { const e = m.els.find((x) => x.key === key); if (e) return { m, e } } return null }
    const end = (key: string): End => { const n = find(now, key), w = find(old, key), x = (n ?? w)!, g = idOf(x.m, x.e); return { d: x.m.d, g, ...(n && w && idOf(w.m, w.e) !== g ? { was: idOf(w.m, w.e) } : {}), n: nameOf(x.m, x.e) } }
    for (const k of new Set([...seen.keys(), ...was.keys()])) {
      const a = seen.get(k), b = was.get(k), [p, q] = k.split('~'), any = (a ?? b)!
      const bare = (ms: Model[]): boolean => [p, q].some((x) => find(ms, x)?.e.shape === false), there = [p, q].every((x) => find(now, x))
      const state: ClashTruth = a && b ? 'same' : a ? (bare(old) ? 'unknown' : 'new') : !there ? 'gone' : bare(now) ? 'unknown' : 'resolved'
      const ends = [end(p), end(q)]
      // Which scene it is of is said by the structure: one duct can cross two columns.
      clashes.push({ id: sceneOf(any.x.b), a: ends[0], b: ends[1], kind: any.kind, before: b?.x.depth ?? null, now: a?.x.depth ?? null, state, ...(state === 'unknown' ? { why: 'no-shape' as const } : {}), ...(i && (ends.some((e) => remade.has(e.d)) || o.loose?.has(sceneOf(any.x.b))) ? { orUnknown: true as const } : {}) })
    }
    const problems = arrived.flatMap((m): StepProblem[] => {
      const w = old.find((x) => x.d === m.d) ?? null
      // The review asks for IFC4: one line of the file, in each version of the structure.
      return [...shapeless(w, m), ...(m.schema === 'IFC2X3' ? [{ id: 'schema', rule: 'RULE_INVALID_IFC_VERSION', g: null, state: w ? 'same' as const : 'new' as const }] : []), ...(o.problems?.(w, m) ?? [])]
    })
    const count = <T extends { state: string }>(l: T[]): Record<string, number> => l.reduce<Record<string, number>>((n, x) => ({ ...n, [x.state]: (n[x.state] ?? 0) + 1 }), {})
    const renamed: Step['renamed'] = {}
    for (const m of arrived) { const w = old.find((x) => x.d === m.d); if (w && w.salt !== m.salt) renamed[m.d] = Object.fromEntries(w.els.flatMap((e) => { const n = m.els.find((x) => x.key === e.key); return n ? [[idOf(w, e), idOf(m, n)]] : [] })) }
    return { from, to, files: arrived.map((m) => m.file), clashes, problems, totals: { clashes: count(clashes), problems: count(problems) }, ...(Object.keys(renamed).length ? { renamed } : {}) }
  })
}
const METRES = 'depths in metres: the shortest side of what the two boxes share, in the axes of the building' as const
const holds = (version: number, o: Partial<After> = {}): After => ({ version, is: 'holds', ...o }), back = (version: number, because: Because, o: Partial<After> = {}): After => ({ version, is: 'back', because, ...o }), absent = (version: number, o: Partial<After> = {}): After => ({ version, is: 'absent', ...o })
const P = (v: number): string => `P${String(v).padStart(2, '0')}`

// ── 1. Four versions of two disciplines ───────────────────────────────────────

const GROUP = 50, MORE = 3
/** Sleepers and pipes, one by one, 1 m apart: the last three pipes arrive in the second version. */
const group = (i: number, pipe: boolean): { s: El; m: El | null } => {
  const id = String(i + 1).padStart(2, '0')
  return {
    s: { key: `group/s${id}`, c: 'Member', name: `Vigueta ${id}`, at: [i, 20, 6], size: [0.8, 0.1, 0.2], level: 1 },
    m: pipe ? { key: `group/m${id}`, c: 'PipeSegment', name: `Tubo de grupo ${id}`, type: 'Tubo 10 P1', at: [i + 0.35, 19, 5.94], size: [0.1, 2.1, 0.1], level: 1 } : null,
  }
}
function chain(v: number): Drawn {
  const d = (...by: number[]): number => by[v - 1], out: Drawn = {
    fixed: scene('fixed', 'Beam', 'DuctSegment', 0, 0, d(0.06, -0.24, -0.24, -0.24)),
    worse: scene('worse', 'Column', 'DuctSegment', 1, 0, d(0.02, 0.09, 0.09, 0.09)),
    better: scene('better', 'Wall', 'DuctSegment', 2, 0, d(0.09, 0.05, 0.05, 0.05)),
    muchBetter: scene('muchBetter', 'Wall', 'DuctSegment', 4, 1, d(0.16, 0.05, 0.05, 0.05)),
    slides: scene('slides', 'Beam', 'PipeSegment', 3, 0, 0.06, { along: d(0, 0.3, 0.3, 0.3) }),
    nudged: scene('nudged', 'Column', 'PipeSegment', 4, 0, 0.08, { along: d(0, 0.03, 0.03, 0.03) }),
    deletedPipe: scene('deletedPipe', 'Slab', 'DuctSegment', 5, 0, 0.05),
    deletedBeam: scene('deletedBeam', 'Beam', 'DuctSegment', 0, 2, 0.07),
    noShape: scene('noShape', 'Wall', 'PipeSegment', 6, 0, 0.1),
    returns: scene('returns', 'Slab', 'PipeSegment', 7, 0, d(0.04, -0.3, -0.3, 0.04)),
    returnsWorse: scene('returnsWorse', 'Column', 'DuctSegment', 1, 2, d(0.03, -0.3, -0.3, 0.08)),
    late: scene('late', 'Wall', 'DuctSegment', 2, 2, d(-0.3, -0.3, 0.06, 0.06)),
    still: scene('still', 'Beam', 'DuctSegment', 3, 1, 0.06),
  }
  if (v >= 2) out.deletedPipe!.m = null
  if (v >= 3) out.deletedBeam!.s = null
  if (v === 2) out.noShape!.m!.shape = false
  // Two equal columns, one on top of the other, until somebody deletes one.
  const post = scene('copy', 'Column', 'DuctSegment', 8, 0, 0).s
  out.copy1 = { s: { ...post, key: 'copy/s1', name: 'copy-S1' }, m: null }
  out.copy2 = v < 4 ? { s: { ...post, key: 'copy/s2', name: 'copy-S2' }, m: null } : null
  for (let i = 0; i < GROUP + MORE; i++) out[`group${i}`] = group(i, i < GROUP || v >= 2)
  return out
}
/** Structure as Revit writes it (IFC2X3, numbers in Tag); air conditioning as another program does (IFC4). */
const both = (name: string, v: number, els: Drawn, o: Partial<Model> = {}): Model[] => [
  { d: 'S', version: v, file: `${name}-IVO-ZZ-XX-M3-S-0001-${P(v)}.ifc`, els: [...FLOORS, ...pick(els, 's')], schema: 'IFC2X3', revit: true, unit: 'm', place: HOME, ...o },
  { d: 'M', version: v, file: `${name}-IVO-ZZ-XX-M3-M-0001-${P(v)}.ifc`, els: pick(els, 'm'), schema: 'IFC4', revit: false, unit: 'm', place: HOME, ...o },
]

function chainCase(): Case {
  const models = [1, 2, 3, 4].flatMap((v) => both('CADENA', v, chain(v)))
  const what = 'Cuatro versiones de estructura y de clima. Cada escena está en su sitio y le pasa una sola cosa.'
  return {
    name: 'cadena', what, models,
    hand: {
      fixed: ['new', 'resolved', '-', '-'], worse: ['new', 'same', 'same', 'same'], better: ['new', 'same', 'same', 'same'], muchBetter: ['new', 'same', 'same', 'same'], slides: ['new', 'same', 'same', 'same'], nudged: ['new', 'same', 'same', 'same'],
      deletedPipe: ['new', 'gone', '-', '-'], deletedBeam: ['new', 'same', 'gone', '-'], noShape: ['new', 'unknown', 'unknown', 'same'], shapeless: ['-', 'new', 'fixed', '-'], returns: ['new', 'resolved', '-', 'new'], returnsWorse: ['new', 'resolved', '-', 'new'],
      late: ['-', '-', 'new', 'same'], still: ['new', 'same', 'same', 'same'], copy: ['new', 'same', 'same', 'gone'], schema: ['new', 'same', 'same', 'same'],
    },
    expected: {
      case: 'cadena', what, metres: METRES, check: 'quality', steps: stepsOf(models),
      decisions: [
        { id: 'worse', at: 1, on: ['worse'], about: 'clash', after: [back(2, { what: 'deeper', from: 0.02, to: 0.09 }), back(3, { what: 'deeper', from: 0.02, to: 0.09 }), back(4, { what: 'deeper', from: 0.02, to: 0.09 })] },
        { id: 'worse-again', at: 2, on: ['worse'], about: 'clash', after: [holds(3), holds(4)] },
        { id: 'better', at: 1, on: ['better'], about: 'clash', after: [holds(2), holds(3), holds(4)] },
        { id: 'muchBetter', at: 1, on: ['muchBetter'], about: 'clash', after: [holds(2), holds(3), holds(4)] },
        { id: 'slides', at: 1, on: ['slides'], about: 'clash', after: [back(2, { what: 'moved', by: 0.3 }), back(3, { what: 'moved', by: 0.3 }), back(4, { what: 'moved', by: 0.3 })] },
        { id: 'nudged', at: 1, on: ['nudged'], about: 'clash', after: [holds(2), holds(3), holds(4)] },
        { id: 'still', at: 1, on: ['still'], about: 'clash', after: [holds(2), holds(3), holds(4)] },
        { id: 'fixed', at: 1, on: ['fixed'], about: 'clash', after: [absent(2), absent(3), absent(4)] },
        { id: 'deletedPipe', at: 1, on: ['deletedPipe'], about: 'clash', after: [absent(2), absent(3), absent(4)] },
        { id: 'deletedBeam', at: 1, on: ['deletedBeam'], about: 'clash', after: [holds(2), absent(3), absent(4)] },
        { id: 'noShape', at: 1, on: ['noShape'], about: 'clash', after: [absent(2), holds(3), holds(4)] },
        { id: 'returns', at: 1, on: ['returns'], about: 'clash', after: [absent(2), absent(3), holds(4)] },
        { id: 'returnsWorse', at: 1, on: ['returnsWorse'], about: 'clash', after: [absent(2), absent(3), back(4, { what: 'deeper', from: 0.03, to: 0.08 })] },
        { id: 'schema', at: 1, on: ['schema'], about: 'problem', after: [holds(2), holds(3), holds(4)] },
        { id: 'copy', at: 1, on: ['copy'], about: 'clash', after: [holds(2), holds(3), absent(4)] },
        { id: 'group', at: 1, on: ['group'], about: 'clash', after: [holds(2, { n: GROUP, added: MORE }), holds(3, { n: GROUP, added: MORE }), holds(4, { n: GROUP, added: MORE })] },
      ],
      notes: [
        'muchBetter: from 16 cm to 5 cm the duct had to move 11 cm. It is the same crossing, less deep: "less deep is still accepted" goes before "up to 5 cm in any direction".',
        'noShape: in v2 the pipe is in the file without a shape, so nobody can say that it was fixed. In v3 its shape is back and it crosses as in v1: it is not new.',
        'copy: a copy that disappears is an element that is not there any more. It is "gone" by the contract, although deleting it was the right thing to do.',
        'returns: accepted in v1, not there in v2 and v3, and in v4 exactly as it was accepted. The same print, so it is still accepted.',
      ],
    },
    lines: [1, 2, 3, 4].flatMap((v): Array<[string, string]> => [
      [`CADENA-IVO-ZZ-XX-M3-S-0001-${P(v)}.ifc`, ['Estructura, primera versión.', 'Estructura. No cambia nada.', 'Estructura. Han borrado la viga de una escena («deletedBeam»): ese choque se fue con ella, no está arreglado.', 'Estructura. Han borrado el pilar que estaba repetido.'][v - 1]],
      [`CADENA-IVO-ZZ-XX-M3-M-0001-${P(v)}.ifc`, ['Clima, primera versión: 62 choques con la estructura (50 son viguetas con tubos) y, en la estructura, un pilar repetido.', 'Clima. Se arreglan 3 choques, uno empeora de 2 a 9 cm, dos mejoran (de 9 a 5 cm y de 16 a 5), uno se desplaza 30 cm, un conducto está borrado, un tubo pierde su forma y salen 3 cruces nuevos junto a los 50.', 'Clima. Sale un choque nuevo de 6 cm, y el tubo que no tenía forma la recupera y sigue chocando.', 'Clima. Vuelven dos choques que se habían arreglado en la segunda: uno igual (4 cm) y otro peor (de 3 a 8 cm).'][v - 1]],
    ]),
  }
}

// ── 2. The same step, with every identifier of one discipline made again ──────

function idsCase(): Case {
  const models = [...both('NUEVOSID', 1, chain(1)), ...both('NUEVOSID', 2, chain(2)).map((m) => (m.d === 'M' ? { ...m, salt: 'otra vez/' } : m))]
  const what = 'El mismo paso de la primera a la segunda versión de la cadena, pero el clima llega con todos los identificadores cambiados.', c = chainCase()
  return {
    name: 'identificadores-nuevos', what, models,
    hand: Object.fromEntries(Object.entries(c.hand).map(([k, v]) => [k, v.slice(0, 2)])),
    expected: {
      case: 'identificadores-nuevos', what, metres: METRES, check: 'quality', steps: stepsOf(models),
      decisions: c.expected.decisions.filter((d) => d.at === 1).map((d) => ({ ...d, after: d.after.filter((a) => a.version === 2).map((a) => ({ ...a, ...(d.id === 'copy' || d.id === 'schema' ? {} : { orUnknown: true as const }) })) })),
      notes: ['An element whose identifier changed and that also moved may not be recognised. Then the app has to say so: never new, never resolved, never still accepted by guess. The 50 pipes of the group did not move and keep their name: those should be recognised.'],
    },
    lines: [
      ['NUEVOSID-IVO-ZZ-XX-M3-S-0001-P01.ifc', 'Estructura, igual que la de la cadena.'], ['NUEVOSID-IVO-ZZ-XX-M3-M-0001-P01.ifc', 'Clima, igual que el de la cadena.'],
      ['NUEVOSID-IVO-ZZ-XX-M3-S-0001-P02.ifc', 'Estructura. No cambia nada.'], ['NUEVOSID-IVO-ZZ-XX-M3-M-0001-P02.ifc', 'Clima con otros identificadores en todo. Debe salir lo mismo que en la cadena, o decir de alguno que no lo reconoce. Nunca «todo nuevo y todo arreglado».'],
    ],
  }
}

// ── 3 and 4. The same building, standing or written another way ───────────────

const quiet = (): Drawn => ({
  beam: scene('beam', 'Beam', 'DuctSegment', 0, 0, 0.02), column: scene('column', 'Column', 'DuctSegment', 1, 0, 0.06), wall: scene('wall', 'Wall', 'PipeSegment', 2, 0, 0.1), slab: scene('slab', 'Slab', 'PipeSegment', 3, 0, 0.05),
  far: scene('far', 'Beam', 'PipeSegment', 4, 1, 0.08, { along: 1.8 }),
  // 5 mm into a column, and up to the face of a wall: neither is a crossing.
  graze: scene('graze', 'Column', 'PipeSegment', 5, 1, 0.005), touch: scene('touch', 'Wall', 'DuctSegment', 6, 1, 0),
})
const QUIET = ['beam', 'column', 'wall', 'slab', 'far']
const quietHand = (n: number): Record<string, string[]> => ({ ...Object.fromEntries(QUIET.map((k) => [k, ['new', ...Array<string>(n - 1).fill('same')]])), graze: Array<string>(n).fill('-'), touch: Array<string>(n).fill('-'), schema: ['new', ...Array<string>(n - 1).fill('same')] })
const quietDecisions = (n: number): Decision[] => QUIET.map((id) => ({ id, at: 1, on: [id], about: 'clash', after: Array.from({ length: n - 1 }, (_, i) => holds(i + 2)) }))

function turnedCase(): Case {
  const places = [HOME, { x: 12, y: 0, deg: 0 }, { x: 12, y: 12, deg: 90 }, { x: 24, y: 12, deg: 120 }]
  const models = places.flatMap((place, i) => both('GIRADO', i + 1, quiet(), { place })), what = 'El edificio entero se mueve 12 m en cada versión, y en la tercera y la cuarta también gira. Dentro no cambia nada.'
  return {
    name: 'edificio-girado', what, models, hand: quietHand(4),
    expected: {
      case: 'edificio-girado', what, metres: METRES, check: 'quality', steps: stepsOf(models), decisions: quietDecisions(4),
      notes: ['The place of the building in the site: v1 (0, 0) 0°, v2 (12, 0) 0°, v3 (12, 12) 90°, v4 (24, 12) 120°. Both disciplines move together.', 'While only one of the two has arrived, its elements do not cross the others because the whole model is somewhere else. Nobody has resolved anything: this is what a person would expect, not a figure.'],
    },
    lines: places.flatMap((_, i): Array<[string, string]> => (['S', 'M'] as const).map((d) => [`GIRADO-IVO-ZZ-XX-M3-${d}-0001-${P(i + 1)}.ifc`, `${d === 'S' ? 'Estructura' : 'Clima'}${['. 5 choques.', ', 12 m más allá. Los mismos 5 choques, con las mismas medidas.', ', otros 12 m y un cuarto de vuelta. Los mismos 5.', ', otros 12 m y 30 grados más. Los mismos 5: nada mejor, nada peor, nada nuevo.'][i]}`])),
  }
}
function unitsCase(): Case {
  const models = [...both('UNIDADES', 1, quiet(), { unit: 'mm' }), ...both('UNIDADES', 2, quiet())], what = 'La primera versión está escrita en milímetros y la segunda en metros. Es el mismo edificio.'
  return {
    name: 'milimetros-y-metros', what, models, hand: quietHand(2),
    expected: { case: 'milimetros-y-metros', what, metres: METRES, check: 'quality', steps: stepsOf(models), decisions: quietDecisions(2) },
    lines: (['S', 'M'] as const).flatMap((d): Array<[string, string]> => [[`UNIDADES-IVO-ZZ-XX-M3-${d}-0001-P01.ifc`, `${d === 'S' ? 'Estructura' : 'Clima'} en milímetros. 5 choques.`], [`UNIDADES-IVO-ZZ-XX-M3-${d}-0001-P02.ifc`, `${d === 'S' ? 'Estructura' : 'Clima'} en metros. Los mismos 5 choques y ningún elemento cambiado.`]]),
  }
}

// ── 5. Data ───────────────────────────────────────────────────────────────────

export const NAME_SPEC = 'Nombre de muro', HEIGHT_SPEC = 'Altura libre de puerta', EMPTY = `Property "Zona" in Pset "Pset_Comprobar"`
const LOWEST = 2.2
/** Walls are called MU-000 and doors leave at least 2.20 m. */
export const IDS = `<?xml version="1.0" encoding="UTF-8"?>
<ids xmlns="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://standards.buildingsmart.org/IDS http://standards.buildingsmart.org/IDS/1.0/ids.xsd">
  <info><title>Requisitos de prueba</title></info>
  <specifications>
    <specification name="${NAME_SPEC}" ifcVersion="IFC2X3 IFC4">
      <applicability minOccurs="0" maxOccurs="unbounded"><entity><name><simpleValue>IFCWALL</simpleValue></name></entity></applicability>
      <requirements><attribute cardinality="required"><name><simpleValue>Name</simpleValue></name><value><xs:restriction base="xs:string"><xs:pattern value="MU-[0-9]{3}"/></xs:restriction></value></attribute></requirements>
    </specification>
    <specification name="${HEIGHT_SPEC}" ifcVersion="IFC2X3 IFC4">
      <applicability minOccurs="0" maxOccurs="unbounded"><entity><name><simpleValue>IFCDOOR</simpleValue></name></entity></applicability>
      <requirements><property cardinality="required" dataType="IFCREAL"><propertySet><simpleValue>Pset_Comprobar</simpleValue></propertySet><baseName><simpleValue>AlturaLibre</simpleValue></baseName><value><xs:restriction base="xs:double"><xs:minInclusive value="${LOWEST.toFixed(2)}"/></xs:restriction></value></property></requirements>
    </specification>
  </specifications>
</ids>
`
function dataModel(v: number): Model {
  const d = <T,>(...by: T[]): T => by[v - 1], els: El[] = [FLOORS[0]]
  const wall = (key: string, i: number, name: string | null): void => { if (name !== null) els.push({ key, c: 'Wall', name, at: [i * 6, 0, 0], size: [4, 0.2, 3], level: 0 }) }
  wall('wallChanged', 0, d('Muro 7', 'Muro siete', 'Muro siete')); wall('wallSame', 1, 'Muro 8'); wall('wallFixed', 2, d('Muro 9', 'MU-009', 'MU-009')); wall('wallGone', 3, d<string | null>('Muro 10', null, null)); wall('wallRight', 4, 'MU-005')
  const door = (key: string, i: number, h: number): void => { els.push({ key, c: 'Door', name: `Puerta ${i + 1}`, at: [i * 3, 4, 0], size: [0.9, 0.1, 2.3], level: 0, props: { AlturaLibre: h } }) }
  door('doorLower', 0, d(2.1, 1.95, 1.95)); door('doorSame', 1, 2.05); door('doorLate', 2, d(2.3, 2.3, 2)); door('doorRight', 3, 2.3); door('doorFixed', 4, d(2.15, 2.15, 2.25))
  const post = (key: string, i: number, name: string | null): void => { els.push({ key, c: 'Column', name, at: [i * 3, 8, 0], size: [0.4, 0.4, 3], level: 0 }) }
  post('postLoses', 0, d<string | null>('Pilar 1', null, null)); post('postNever', 1, null); post('postRight', 2, 'Pilar 3')
  // Two with one name, and then two with another one.
  const twins = d('Pilar doble', 'Pilar repetido', 'Pilar repetido'); post('twin1', 3, twins); post('twin2', 4, twins)
  // The same property, empty in 10 slabs, then in 14, then in 9 of them.
  for (let i = 0; i < 16; i++) els.push({ key: `zone${String(i).padStart(2, '0')}`, c: 'Slab', name: `Losa ${i + 1}`, at: [i * 3, 12, 0], size: [2, 2, 0.2], level: 0, props: { Zona: i < d(10, 14, 9) ? null : 'Norte' } })
  return { d: 'A', version: v, file: `DATOS-IVO-ZZ-XX-M3-A-0001-${P(v)}.ifc`, els, schema: 'IFC4', revit: false, unit: 'm', place: HOME }
}
/** What fails, read from what was put in the model. */
function dataFails(m: Model): Map<string, { rule: string; e: El | null; v: string; n?: number }> {
  const out = new Map<string, { rule: string; e: El | null; v: string; n?: number }>()
  for (const e of m.els) {
    if (e.name === null) out.set(`RULE_EMPTY_NAME|${e.key}`, { rule: 'RULE_EMPTY_NAME', e, v: '' })
    if (e.c === 'Wall' && !/^MU-\d{3}$/.test(e.name ?? '')) out.set(`ids:${NAME_SPEC}|${e.key}`, { rule: `ids:${NAME_SPEC}`, e, v: e.name ?? '' })
    if (e.name !== null && m.els.filter((x) => x.name === e.name && x.level === e.level).length > 1) out.set(`RULE_DUPLICATE_NAME|${e.key}`, { rule: 'RULE_DUPLICATE_NAME', e, v: e.name })
    const h = e.props?.AlturaLibre
    if (typeof h === 'number' && h < LOWEST) out.set(`ids:${HEIGHT_SPEC}|${e.key}`, { rule: `ids:${HEIGHT_SPEC}`, e, v: h.toFixed(2) })
  }
  const empty = m.els.filter((e) => e.props && e.props.Zona === null).length
  if (empty) out.set('RULE_EMPTY_PROPERTY_VALUE|Zona', { rule: 'RULE_EMPTY_PROPERTY_VALUE', e: null, v: EMPTY, n: empty })
  return out
}
/** The slabs with an empty zone, one by one: which were already so, which are new and which have it now. */
function zones(from: Model | null, to: Model): StepProblem[] {
  const empty = (m: Model | null): Set<string> => new Set((m?.els ?? []).flatMap((e) => (e.props && e.props.Zona === null ? [e.key] : []))), a = empty(from), b = empty(to), still = [...b].filter((k) => a.has(k)).length
  const line = (id: string, state: StepProblem['state'], before: number | null, after: number): StepProblem[] => (before || after ? [{ id, rule: 'RULE_EMPTY_PROPERTY_VALUE', g: null, state, count: { before, after } }] : [])
  if (!from) return line('Zona', 'new', null, b.size)
  return [...(still ? line('Zona', 'same', a.size, still) : []), ...line('Zona+', 'new', 0, b.size - still), ...line('Zona-', 'fixed', a.size - still, 0)]
}
function dataProblems(from: Model | null, to: Model): StepProblem[] {
  const now = dataFails(to), old = from ? dataFails(from) : new Map<string, { rule: string; e: El | null; v: string; n?: number }>()
  return [...zones(from, to), ...[...new Set([...now.keys(), ...old.keys()])].filter((k) => !k.endsWith('|Zona')).map((k): StepProblem => {
    const a = now.get(k), b = old.get(k), x = (a ?? b)!, still = !x.e || to.els.some((e) => e.key === x.e!.key)
    return { id: x.e?.key ?? 'Zona', rule: x.rule, g: x.e ? idOf(to, x.e) : null, state: a && b ? 'same' : a ? 'new' : still ? 'fixed' : 'gone', ...(b?.v && x.e ? { before: b.v } : {}), ...(a?.v && x.e ? { now: a.v } : {}), }
  })]
}
function dataCase(): Case {
  const models = [1, 2, 3].map(dataModel), what = 'Problemas de datos, sin choques. Se comprueba con requisitos.ids: los muros se llaman MU-000 y las puertas dejan 2,20 m o más.'
  return {
    name: 'datos', what, models, ids: IDS,
    hand: {
      wallChanged: ['new', 'same', 'same'], wallSame: ['new', 'same', 'same'], wallFixed: ['new', 'fixed', '-'], wallGone: ['new', 'gone', '-'], wallRight: ['-', '-', '-'],
      doorLower: ['new', 'same', 'same'], doorSame: ['new', 'same', 'same'], doorLate: ['-', '-', 'new'], doorRight: ['-', '-', '-'], doorFixed: ['new', 'same', 'fixed'],
      postLoses: ['-', 'new', 'same'], postNever: ['new', 'same', 'same'], postRight: ['-', '-', '-'], twin1: ['new', 'same', 'same'], twin2: ['new', 'same', 'same'], Zona: ['new', 'same', 'same'], 'Zona+': ['-', 'new', '-'], 'Zona-': ['-', '-', 'fixed'],
    },
    expected: {
      case: 'datos', what, metres: METRES, check: 'requisitos.ids', steps: stepsOf(models, { problems: dataProblems }),
      decisions: [
        { id: 'wallChanged', at: 1, on: ['wallChanged'], about: 'problem', after: [back(2, { what: 'value', from: 'Muro 7', to: 'Muro siete' }), back(3, { what: 'value', from: 'Muro 7', to: 'Muro siete' })] },
        { id: 'wallSame', at: 1, on: ['wallSame'], about: 'problem', after: [holds(2), holds(3)] },
        { id: 'wallFixed', at: 1, on: ['wallFixed'], about: 'problem', after: [absent(2), absent(3)] },
        { id: 'wallGone', at: 1, on: ['wallGone'], about: 'problem', after: [absent(2), absent(3)] },
        { id: 'doorLower', at: 1, on: ['doorLower'], about: 'problem', after: [back(2, { what: 'value', from: '2.10', to: '1.95' }), back(3, { what: 'value', from: '2.10', to: '1.95' })] },
        { id: 'doorLower-again', at: 2, on: ['doorLower'], about: 'problem', after: [holds(3)] },
        { id: 'doorSame', at: 1, on: ['doorSame'], about: 'problem', after: [holds(2), holds(3)] },
        { id: 'twins', at: 1, on: ['twin1', 'twin2'], about: 'problem', after: [back(2, { what: 'value', from: 'Pilar doble', to: 'Pilar repetido' }), back(3, { what: 'value', from: 'Pilar doble', to: 'Pilar repetido' })] },
        { id: 'postNever', at: 1, on: ['postNever'], about: 'problem', after: [holds(2), holds(3)] },
        { id: 'postLoses', at: 2, on: ['postLoses'], about: 'problem', after: [holds(3)] },
        { id: 'Zona', at: 1, on: ['Zona'], about: 'problem', after: [holds(2), holds(3)] },
        { id: 'Zona-again', at: 2, on: ['Zona', 'Zona+'], about: 'problem', after: [holds(3)] },
      ],
    },
    lines: [
      ['requisitos.ids', 'Lo que se pide. Elígelo al crear el proyecto.'], ['DATOS-IVO-ZZ-XX-M3-A-0001-P01.ifc', '4 muros con mal nombre, 3 puertas bajas, un pilar sin nombre, dos pilares con el mismo nombre y 10 losas sin zona.'],
      ['DATOS-IVO-ZZ-XX-M3-A-0001-P02.ifc', 'Un muro cambia un mal nombre por otro, otro se arregla y otro está borrado. Una puerta pasa de 2,10 a 1,95. Un pilar pierde el nombre. Los dos que se llamaban igual se llaman igual otra vez, con otro nombre. Las losas sin zona pasan de 10 a 14.'],
      ['DATOS-IVO-ZZ-XX-M3-A-0001-P03.ifc', 'Una puerta buena baja a 2,00 (nuevo) y otra se arregla. Las losas sin zona bajan a 9.'],
    ],
  }
}

// ── 6. One identifier on two elements ─────────────────────────────────────────

function repeatedCase(): Case {
  const g1 = gid('repeated/one'), g2 = gid('repeated/two')
  const draw = (v: number): Drawn => {
    const one = scene('one', 'Column', 'DuctSegment', 0, 0, 0.05), a = scene('twoA', 'Column', 'DuctSegment', 2, 1, 0.03), b = scene('twoB', 'Column', 'DuctSegment', 2, 1, 0.07)
    one.s.gid = g1
    // One duct beside two columns, 2 m apart, that go 3 and 7 cm into it.
    const long: El = { ...a.m, key: 'twoA/m', at: [a.m.at[0], -1.3, a.m.at[2]], size: [0.4, 5, 0.3] }, second: El = { ...b.s, gid: g2, at: [b.s.at[0] + 0.04, 2.4, b.s.at[2]] }, first: El = { ...a.s, gid: g2, at: [a.s.at[0] - (v === 2 ? 1 : 0), 0, a.s.at[2]] }
    return {
      one: v === 1 ? one : { s: null, m: one.m }, oneFree: { s: { ...one.s, key: 'oneFree/s', name: 'oneFree-S', at: [4, 6, 0] }, m: null },
      twoA: { s: first, m: long }, twoB: { s: second, m: null }, still: scene('still', 'Beam', 'DuctSegment', 4, 0, 0.06),
    }
  }
  const models = [1, 2].flatMap((v) => both('REPETIDOS', v, draw(v))), what = 'En la estructura hay dos parejas de pilares con el mismo identificador.', rule = 'RULE_DUPLICATE_GUID'
  const steps = stepsOf(models, { loose: new Set(['one', 'twoA', 'twoB']), problems: (from, to) => (to.d !== 'S' ? [] : [
    { id: 'oneId', rule, g: g1, state: from ? 'fixed' : 'new' }, { id: 'twoId', rule, g: g2, state: from ? 'same' : 'new' },
  ]) })
  return {
    name: 'identificadores-repetidos', what, models,
    hand: { one: ['new', 'gone'], twoA: ['new', 'resolved'], twoB: ['new', 'same'], still: ['new', 'same'], oneId: ['new', 'fixed'], twoId: ['new', 'same'], schema: ['new', 'same'] },
    expected: {
      case: 'identificadores-repetidos', what, metres: METRES, check: 'quality', steps,
      decisions: [
        { id: 'still', at: 1, on: ['still'], about: 'clash', after: [holds(2)] },
        { id: 'one', at: 1, on: ['one'], about: 'clash', after: [absent(2)] },
        { id: 'twoA', at: 1, on: ['twoA'], about: 'clash', after: [absent(2)] },
        { id: 'two-id', at: 1, on: ['twoId'], about: 'problem', after: [holds(2)] },
      ],
      notes: [
        'one: the column that crossed is deleted and another one keeps its identifier. "Resolved" would be false: the element is still "there" only by its number.',
        'twoA and twoB: same duct, same identifier in the two columns, 3 cm and 7 cm. Accepting the first one says nothing about the second, in v1 or in v2.',
      ],
    },
    lines: [
      ['REPETIDOS-IVO-ZZ-XX-M3-S-0001-P01.ifc', 'Estructura con dos identificadores repetidos.'], ['REPETIDOS-IVO-ZZ-XX-M3-M-0001-P01.ifc', 'Clima: 4 choques, 3 de ellos con pilares de identificador repetido.'],
      ['REPETIDOS-IVO-ZZ-XX-M3-S-0001-P02.ifc', 'Está borrado un pilar que chocaba (el otro con su número sigue) y se aparta uno de la otra pareja.'], ['REPETIDOS-IVO-ZZ-XX-M3-M-0001-P02.ifc', 'Clima sin cambios. Quedan 2 choques. La app puede decir «no se sabe» de los repetidos; nunca «resuelto» del pilar borrado.'],
    ],
  }
}

// ── 7. Little by little ───────────────────────────────────────────────────────

const VERSIONS = 6
function creepCase(): Case {
  const draw = (v: number): Drawn => ({ creeps: scene('creeps', 'Column', 'DuctSegment', 0, 0, 0.02 + 0.004 * (v - 1)), slides: scene('slides', 'Beam', 'PipeSegment', 1, 0, 0.05, { along: 0.02 * (v - 1) }), still: scene('still', 'Slab', 'DuctSegment', 2, 0, 0.05) })
  const models = [...both('POCO', 1, draw(1)), ...Array.from({ length: VERSIONS - 1 }, (_, i) => both('POCO', i + 2, draw(i + 2))[1])]
  const what = 'Un choque crece 4 mm en cada versión y otro se desplaza 2 cm. Comparado con la versión anterior nunca parece nada; comparado con lo que se aceptó, sí.', all = Array<string>(VERSIONS - 1).fill('same')
  return {
    name: 'poco-a-poco', what, models, hand: { creeps: ['new', ...all], slides: ['new', ...all], still: ['new', ...all], schema: ['new', ...all.map(() => '-')] },
    expected: {
      case: 'poco-a-poco', what, metres: METRES, check: 'quality', steps: stepsOf(models),
      decisions: [
        { id: 'creeps', at: 1, on: ['creeps'], about: 'clash', after: [holds(2), holds(3), back(4, { what: 'deeper', from: 0.02, to: 0.032 }), back(5, { what: 'deeper', from: 0.02, to: 0.036 }), back(6, { what: 'deeper', from: 0.02, to: 0.04 })] },
        { id: 'creeps-again', at: 4, on: ['creeps'], about: 'clash', after: [holds(5), holds(6)] },
        { id: 'slides', at: 1, on: ['slides'], about: 'clash', after: [holds(2), holds(3), back(4, { what: 'moved', by: 0.06 }), back(5, { what: 'moved', by: 0.08 }), back(6, { what: 'moved', by: 0.1 })] },
        { id: 'still', at: 1, on: ['still'], about: 'clash', after: Array.from({ length: VERSIONS - 1 }, (_, i) => holds(i + 2)) },
      ],
    },
    lines: [
      ['POCO-IVO-ZZ-XX-M3-S-0001-P01.ifc', 'Estructura. Solo hay una versión.'],
      ...Array.from({ length: VERSIONS }, (_, i): [string, string] => [`POCO-IVO-ZZ-XX-M3-M-0001-${P(i + 1)}.ifc`, `Clima. El choque que crece mide ${(2 + 0.4 * i).toFixed(1).replace('.', ',')} cm y el otro se ha desplazado ${2 * i} cm.${[' Acepta aquí los dos.', ' Siguen aceptados.', ' Siguen aceptados.', ' Vuelven los dos: el primero de 2,0 a 3,2 cm, el segundo por 6 cm.', ' Si se aceptó otra vez en la P04, sigue aceptado.', ' Si se aceptó otra vez en la P04, sigue aceptado.'][i]}`]),
    ],
  }
}

// ── 8. Nothing, and everything ────────────────────────────────────────────────

export const WORSE = { RULE_EMPTY_NAME: 500, RULE_MISSING_MATERIAL: 250, RULE_MISSING_TYPE: 150 } as const
function extremesCase(): Case {
  const [names, bare] = [WORSE.RULE_EMPTY_NAME, WORSE.RULE_EMPTY_NAME + WORSE.RULE_MISSING_MATERIAL], total = bare + WORSE.RULE_MISSING_TYPE
  const draw = (v: number): Model => {
    const els: El[] = [FLOORS[0]]
    for (let i = 0; i < total; i++) {
      const e: El = { key: `post${String(i).padStart(3, '0')}`, c: 'Column', name: `Pilar ${i + 1}`, tag: String(400000 + i), at: [(i % 45) * 2, -3 + Math.floor(i / 45) * 1.2, 0], size: [0.3, 0.3, 3], level: 0 }
      // The second version: one post, 20 cm to the side.
      if (v === 2 && !i) e.at = [0.2, e.at[1], 0]
      if (v === 3) { if (!i) e.at = [0.2, e.at[1], 0]; if (i < names) e.name = null; else if (i < bare) e.material = false; else e.type = null }
      els.push(e)
    }
    return { d: 'S', version: v, file: `EXTREMOS-IVO-ZZ-XX-M3-S-0001-${P(v)}.ifc`, els, schema: 'IFC4', revit: false, unit: 'm', place: HOME }
  }
  const pipe: Model = { ...draw(1), d: 'M', file: 'EXTREMOS-IVO-ZZ-XX-M3-M-0001-P01.ifc', els: [{ key: 'pipe/m', c: 'PipeSegment', name: 'Tubo alto', at: [-1, 0, 3.2], size: [90, 0.2, 0.2], level: 0 }] }
  const models = [draw(1), pipe, draw(2), draw(3)], what = 'Una versión en la que no hay nada que decidir y otra con 900 problemas nuevos.'
  const problems = (from: Model | null, to: Model): StepProblem[] => {
    const fails = (m: Model | null): Map<string, string> => new Map((m?.els ?? []).filter((e) => e.c === 'Column').flatMap((e): Array<[string, string]> => [...(e.name === null ? [[`RULE_EMPTY_NAME|${e.key}`, 'RULE_EMPTY_NAME'] as [string, string]] : []), ...(e.material === false ? [[`RULE_MISSING_MATERIAL|${e.key}`, 'RULE_MISSING_MATERIAL'] as [string, string]] : []), ...(e.type === null ? [[`RULE_MISSING_TYPE|${e.key}`, 'RULE_MISSING_TYPE'] as [string, string]] : [])]))
    const old = fails(from)
    return [...fails(to)].map(([k, rule]) => ({ id: k.split('|')[1], rule, g: idOf(to, to.els.find((e) => e.key === k.split('|')[1])!), state: old.has(k) ? 'same' : 'new' }))
  }
  return {
    name: 'nada-y-todo', what, models, hand: {},
    expected: {
      case: 'nada-y-todo', what, metres: METRES, check: 'quality', steps: stepsOf(models, { problems }), decisions: [],
      notes: ['v2: one column moves 20 cm and touches nothing. No problems, no crossings, nothing to decide, and it is said with what was checked.', 'v3: 900 new problems of three rules: 500 without a name, 250 without a material, 150 without a type. Three decisions, not 900.'],
    },
    lines: [
      ['EXTREMOS-IVO-ZZ-XX-M3-S-0001-P01.ifc', 'Estructura: 900 pilares, todo bien.'], ['EXTREMOS-IVO-ZZ-XX-M3-M-0001-P01.ifc', 'Clima: un tubo que no choca con nada.'],
      ['EXTREMOS-IVO-ZZ-XX-M3-S-0001-P02.ifc', 'Un pilar se mueve 20 cm. No hay nada que decidir, y la app debe decirlo con lo que ha comprobado.'], ['EXTREMOS-IVO-ZZ-XX-M3-S-0001-P03.ifc', '900 problemas nuevos: 500 pilares sin nombre, 250 sin material y 150 sin tipo. Son 3 decisiones.'],
    ],
  }
}

export const cases = (): Case[] => [chainCase(), idsCase(), turnedCase(), unitsCase(), dataCase(), repeatedCase(), creepCase(), extremesCase()]
export const caseOf = (name: string): Case => { const c = cases().find((x) => x.name === name); if (!c) throw new Error(name); return c }
/** The files of one version, as they are on the disk. */
export const filesOf = (c: Case, version: number): Array<{ m: Model; name: string; text: string }> => c.models.filter((m) => m.version === version).map((m) => ({ m, name: m.file, text: ifcOf(m) }))
export { classOf, crossings, depthOf, idOf, ifcOf, nameOf, relOf, shared }
