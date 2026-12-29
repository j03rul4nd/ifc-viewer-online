// ─── The requirement tables a client publishes ───────────────────────────────
// Every public client draws its own table: one row per property (Finland,
// Norway, Singapore), one sheet per object with a column per phase (Spain,
// Brazil), and mixtures. Nobody fills our template. So the table is read by
// what its cells say (an IFC class, a property set, a property) and by its
// headings in any of the languages we know, not by the place of its columns.
//
// Pure: rows of text in, what was found out, always with the sheet and the row
// it came from. What is not understood is counted, never guessed.

import { ifcClassNameFromUpper } from '../../ifc-class-names'
import { isSubtypeOf, type IfcSchemaKey } from '../../ids/ifc-hierarchy'

export interface FoundRule {
  entity: string
  predefinedType?: string
  /** A property (with its set when the table says it) or an attribute of the element. */
  pset?: string
  property?: string
  attribute?: string
  /** The only values it may have, when the table lists them. */
  values?: string[]
  /** Columns with a mark (phase, discipline, use…) where it is asked for. Missing = the table has none. */
  marks?: number[]
  from: { sheet: string; row: number }
}
export interface MarkColumn { sheet: string; col: number; label: string }
export interface TableReading {
  rules: FoundRule[]
  marks: MarkColumn[]
  /** Rows under a heading that name a property and could not be used, because no element could be told. */
  noElement: Array<{ sheet: string; row: number; text: string; pset?: string; property?: string }>
}

const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

const HEAD = {
  pset: /\bpset\b|nombre del grupo|property group|property ?set|propertyset|(conjunto|grupo|conjunt|grup)s? d(e|')? ?prop|set de prop|jeu de prop|merkmalsgruppe|eigenschaftssatz|gruppo di prop|insieme di prop|egenskapss[ae]tt|ominaisuusjoukko|プロパティセット|属性集/,
  property: /\bpropert(y|ies)\b|propiedad|propietat|propriete|proprieta|propriedade|parametr|parameter|\bmerkmal\b|eigenschaft|egenskap|ominaisuus|プロパティ|属性/,
  attribute: /\bat+ribut/,
  type: /predefined ?type|ifc sub ?type|tipo predefinido|type predefini/,
  values: /allowed|permitted|permitid|admisib|admes|autoris|zulassig|ammess|\benum|valores|\bvalues\b|sallitu|tillat|許容|允许/,
  element: /\bifc\b.*(entit|clas|klas)|(entit|clas|klas).*\bifc\b|\bentit(y|ies|at|e|a|ade)\b|\bentidad\b|ifc[ -]?class/,
} as const

/** Root attributes a table may ask for, written as people write them. */
const ATTRIBUTES: Record<string, string> = {
  name: 'Name', longname: 'LongName', description: 'Description', objecttype: 'ObjectType', tag: 'Tag', globalid: 'GlobalId', guid: 'GlobalId',
  predefinedtype: 'PredefinedType', phase: 'Phase', compositiontype: 'CompositionType', elevation: 'Elevation', reflatitude: 'RefLatitude', reflongitude: 'RefLongitude', refelevation: 'RefElevation',
}
const attributeOf = (s: string): string | undefined => { const k = plain(s).replace(/[^a-z]/g, ''); return Object.prototype.hasOwnProperty.call(ATTRIBUTES, k) ? ATTRIBUTES[k] : undefined }

/** Something a model has, not the type of a value or a relation: IfcWall, IfcSpace, IfcProject… */
const things = new Map<string, boolean>()
function isThing(name: string): boolean {
  let y = things.get(name)
  if (y === undefined) {
    y = (['IFC4X3', 'IFC4', 'IFC2X3'] as IfcSchemaKey[]).some((v) => ['IFCOBJECT', 'IFCTYPEOBJECT', 'IFCPROJECT', 'IFCCONTEXT'].some((a) => isSubtypeOf(name.toUpperCase(), a, v)))
    things.set(name, y)
  }
  return y
}

/** 'IfcWall', 'IFCWALL.PARTITIONING' and lists of them. A cell with other text is not a class. */
export function classesIn(cell: string): Array<{ entity: string; predefinedType?: string }> {
  const parts = cell.split(/[\n,;/|+]| or | o | y | and /i).map((x) => x.trim()).filter(Boolean)
  const out = parts.flatMap((p) => {
    const m = /^(ifc[a-z0-9]+)(?:[. ]+([A-Z][A-Z0-9_]+))?$/i.exec(p), name = m && ifcClassNameFromUpper(m[1])
    return name && isThing(name) ? [{ entity: name, ...(m![2] && m![2] === m![2].toUpperCase() ? { predefinedType: m![2] } : {}) }] : []
  })
  return out.length && out.length === parts.length ? out : []
}
/** 'Air Terminal' in a column of element names. */
function plainClass(cell: string): string | undefined {
  const name = /^[A-Za-z][A-Za-z ]{2,40}$/.test(cell) ? ifcClassNameFromUpper(`IFC${cell.replace(/\s+/g, '')}`) : undefined
  return name && isThing(name) ? name : undefined
}

const isSet = (s: string): boolean => /^[A-Za-z]{0,6}_?(Pset|Qto|ePset)_[\w-]+$/i.test(s)
/** A property name: one word, or a few when the set is known. Not a sentence. */
const isName = (s: string): boolean => /^[\p{L}_][\p{L}\p{N}_ ()./%-]{1,60}$/u.test(s) && s.split(' ').length <= 5
const isMark = (s: string): boolean => /^(x|✓|✔|\(✓\)|●|•|yes|si|sí|oui|ja|sim|r|o)$/i.test(s)
const isNoMark = (s: string): boolean => /^(-|–|—|no|nein|non|nao|não|n\/?a)$/i.test(s)

function listOf(cell: string): string[] | undefined {
  const by = /[\n;|]/.test(cell) ? /[\n;|]+/ : /,/
  const l = [...new Set(cell.split(by).map((x) => x.trim().replace(/^[-•·*]\s*/, '').replace(/^["“'](.*)["”']$/, '$1')).filter(Boolean))]
  return l.length >= 2 && l.length <= 60 && l.every((x) => x.length <= 40 && x.split(' ').length <= 4 && !/[a-z]{3}\.$/.test(x)) ? l : undefined
}

/** The heading itself, met again further down, is not a property. */
const HEADINGS = new Set(['entity', 'property', 'properties', 'attribute', 'propiedad', 'propriedade', 'propriete', 'proprieta', 'parametro', 'parameter', 'item', 'name of property', 'eigenschaft', 'merkmal'])
/** 'ETS_GEN* All models' → 'ETS_GEN'. */
const setOf = (s: string): string => { const t = s.split(/\n/)[0].trim(), first = t.split(' ')[0].replace(/[*:]+$/, ''); return /^\w+_\w+$/u.test(first) ? first : t }

interface Columns { property: number; pset: number; element: number; type: number; attribute: number; values: number; plainElement: number }

/** The columns a heading row may mean, by what they are about. A table can have "Property type" and "Property unit" next to the name. */
type Heading = Record<'property' | 'pset' | 'attribute' | 'type' | 'values' | 'element', number[]>
function headingAt(row: string[]): Heading | null {
  const c: Heading = { property: [], pset: [], attribute: [], type: [], values: [], element: [] }
  row.forEach((cell, i) => {
    if (!cell || cell.length > 90) return
    const t = plain(cell)
    for (const k of ['type', 'pset', 'values', 'element', 'property', 'attribute'] as const) if (HEAD[k].test(t)) { c[k].push(i); return }
  })
  const n = (k: keyof Heading): boolean => c[k].length > 0
  return (n('property') && (n('pset') || n('element'))) || (n('pset') && n('element')) || (n('attribute') && n('element')) ? c : null
}
/** Of the columns that could be the name of the property, the one with most different single words. */
function nameColumn(cols: number[], body: string[][]): number {
  let best = -1, top = 0, long = 0
  for (const c of cols) {
    const cells = body.map((r) => r[c] ?? '').filter(Boolean), words = cells.filter((x) => /^[\p{L}_][\p{L}\p{N}_-]*$/u.test(x)), named = cells.filter(isName)
    const different = new Set(named).size
    // The same few words again and again are a kind of property, not its name.
    if (cells.length >= 20 && different < cells.length * 0.05) continue
    const score = different * (0.5 + words.length / Math.max(1, cells.length)), length = named.join('').length / Math.max(1, named.length)
    // Two columns alike ("EsExterior" and "LOC_EsExterior"): the long one is the name in the model.
    if (score > top * 1.05 || (score > top * 0.95 && length > long)) { top = Math.max(top, score); best = c; long = length }
  }
  return best
}

const JOINED = /^((?:[A-Za-z]{0,6}_)?(?:Pset|Qto|ePset)_[\w-]+)\s*[.:/]\s*([\p{L}_][\p{L}\p{N}_ ]*)$/iu
const ROOTED = /^Ifc(?:Root|Object|Element|Product|Context|SpatialElement|[A-Z][A-Za-z]+)\.([A-Z][A-Za-z]+)$/

/** The column, in the rows given, most of whose cells say `is`. */
function columnWhere(rows: string[][], is: (s: string) => boolean, share = 0.6, least = 3): number {
  const yes: number[] = [], all: number[] = []
  for (const r of rows) r.forEach((c, i) => { if (c) { all[i] = (all[i] ?? 0) + 1; if (is(c)) yes[i] = (yes[i] ?? 0) + 1 } })
  let best = -1
  yes.forEach((n, i) => { if (n >= least && n / all[i] >= share && (best < 0 || n > yes[best])) best = i })
  return best
}

/** Reads one sheet. `rows[0]` is the first row of the sheet. */
export function readTable(sheet: string, rows: string[][]): TableReading {
  const out: TableReading = { rules: [], marks: [], noElement: [] }
  const seen = new Map<string, FoundRule>()
  const heads = rows.flatMap((r, i) => { const h = headingAt(r); return h ? [{ i, h }] : [] })
  // Without headings, a column that says "Pset_WallCommon.FireRating" is enough.
  const startAt = heads[0]?.i ?? -1

  const joined = columnWhere(rows, (s) => JOINED.test(s) || ROOTED.test(s), 0.3, 5)
  const titled = rows.some((r) => { const w = r.filter(Boolean); return w.length === 1 && w[0].length < 40 && HEAD.attribute.test(plain(w[0])) })
  if (startAt < 0 && joined < 0 && !titled) return out
  const body = rows.slice(startAt + 1)
  const setsAt = columnWhere(body, isSet), classAt = columnWhere(body, (s) => classesIn(s).length > 0, 0.5)
  const plainAt = classAt < 0 ? columnWhere(body, (s) => !!plainClass(s), 0.6, 5) : -1

  // Columns with marks: more than one cell, and nearly all of them are a yes or a no.
  const width = Math.max(0, ...rows.map((r) => r.length))
  let markCols: number[] = []
  const worded = new Set<number>()
  for (let c = 0; c < width; c++) {
    let yes = 0, no = 0, other = 0, words = 0
    for (const r of rows.slice(Math.max(0, rows.findIndex((x) => isMark(x[c] ?? ''))))) { const s = r[c] ?? ''; if (!s) continue; if (isMark(s)) { yes++; if (s.length > 1 && s !== '(✓)') words++ } else if (isNoMark(s)) no++; else other++ }
    if (yes >= 2 && other <= (yes + no) * 0.6) { markCols.push(c); if (words > yes / 2) worded.add(c) }
  }
  // "Has a list of values: yes / no" next to columns of dots is a fact of the property, not a phase.
  if (worded.size && worded.size < markCols.length) markCols = markCols.filter((c) => !worded.has(c))
  // One alone is a note, not a choice between phases.
  if (markCols.length < 2) markCols = []
  // Their heading: the first row that gives each of them a name of its own; if there is none, the nearest text above.
  const lastHead = rows.findIndex((r) => markCols.some((c) => isMark(r[c] ?? '')))
  const named = rows.slice(0, Math.max(0, lastHead)).filter((r) => { const l = markCols.map((c) => r[c] ?? ''); return l.every((x) => x && x.length <= 80) && new Set(l).size === l.length })[0]
  const labelOf = (c: number): string => {
    if (named) return named[c].replace(/\s+/g, ' ')
    for (let i = lastHead - 1; i >= 0; i--) { const s = rows[i][c] ?? ''; if (s && !isMark(s) && !isNoMark(s) && !classesIn(s).length) return s.replace(/\s+/g, ' ').slice(0, 80) }
    return ''
  }

  let entities: ReturnType<typeof classesIn> = [], cols: Columns | null = null, lastSet = '', attributes = false
  // Most tables write their sets with an underscore (Pset_…, FI_…): then a word without one is a note.
  const under = (c: number): boolean => { const l = body.map((r) => r[c] ?? '').filter(Boolean); return l.filter((x) => setOf(x).includes('_')).length >= l.length / 3 }
  let strict = false, oneWord = false, apart = false
  const push = (r: Omit<FoundRule, 'from'>, row: number, cells: string[]): void => {
    const marks = markCols.filter((c) => isMark(cells[c] ?? ''))
    // The table has marks and this row has none: the client lists it and does not ask for it.
    const key = [r.entity, r.predefinedType, r.pset, r.property, r.attribute].join('|').toLowerCase()
    const was = seen.get(key)
    if (was) {
      if (markCols.length) was.marks = [...new Set([...(was.marks ?? []), ...marks])].sort((a, b) => a - b)
      if (!was.values && r.values) was.values = r.values
      return
    }
    const rule: FoundRule = { ...r, ...(markCols.length ? { marks } : {}), from: { sheet, row: row + 1 } }
    seen.set(key, rule); out.rules.push(rule)
  }

  rows.forEach((cells, i) => {
    const h = heads.find((x) => x.i === i)?.h
    if (h) {
      const element = h.element.find((c) => body.some((r) => classesIn(r[c] ?? '').length)) ?? classAt
      const pset = h.pset.find((c) => c !== element && body.some((r) => (r[c] ?? '') !== '')) ?? setsAt
      const property = nameColumn(h.property.filter((c) => c !== element && c !== pset), rows.slice(i + 1, heads.find((x) => x.i > i)?.i))
      const values = h.values.find((c) => body.some((r) => listOf(r[c] ?? ''))) ?? -1
      // A second table to the right of the first, with a heading in the same row: its sets are not of these elements.
      apart = pset >= 0 && Math.abs(pset - (element >= 0 ? element : Math.max(plainAt, 0))) > 25
      cols = { property, pset, element, values, type: h.type[0] ?? -1, attribute: h.attribute[0] ?? -1, plainElement: element < 0 ? plainAt : -1 }
      strict = pset >= 0 && under(pset)
      const names = body.map((r) => r[property] ?? '').filter(Boolean)
      oneWord = names.filter((x) => !x.trim().includes(' ')).length >= names.length * 0.6
      lastSet = ''; attributes = false
      return
    }
    const at = (c: number | undefined): string => (c !== undefined && c >= 0 ? (cells[c] ?? '') : '')
    // A sheet about one object says its class once, sometimes repeated under each phase.
    const words = cells.filter(Boolean)
    const only = words.map(classesIn).filter((x) => x.length)
    if (only.length && words.length - only.length <= 1 && (!cols || cols.element < 0)) { entities = only[0]; if (only.length === words.length || words.length === 2 || only.length > 1) return }
    // "Attributes" alone in its row: what follows are attributes, until the next title.
    if (words.length === 1 && !attributeOf(words[0])) attributes = HEAD.attribute.test(plain(words[0]))
    if (attributes && entities.length && (!cols || cols.property < 0 || !at(cols.pset))) {
      const a = attributeOf(words[0] ?? '')
      if (a) for (const w of entities) push({ ...w, attribute: a }, i, cells)
      if (a || !cols) return
    }
    if (!cols && joined < 0) return
    let who = classesIn(at(cols?.element))
    if (!who.length && cols && cols.plainElement >= 0) { const p = plainClass(at(cols.plainElement)); who = p ? [{ entity: p }] : [] }
    if (!who.length && !cols && plainAt >= 0) { const p = plainClass(at(plainAt)); who = p ? [{ entity: p }] : [] }
    // An empty cell under a merged one belongs to the element above.
    const said = at(cols?.element) || at(cols?.plainElement)
    if (who.length) entities = who
    else if (said && cols && cols.element >= 0) who = []
    else who = entities

    const t = at(cols?.type).replace(/^\*/, ''), type = /^[A-Z][A-Z0-9_]{2,}$/.test(t) ? t : undefined
    const values = listOf(at(cols?.values))
    const j = joined >= 0 ? JOINED.exec(at(joined)) : null, root = joined >= 0 ? ROOTED.exec(at(joined)) : null

    let what: Pick<FoundRule, 'pset' | 'property' | 'attribute'> | null = null
    if (j) what = { pset: j[1], property: j[2].trim() }
    else if (root && attributeOf(root[1])) what = { attribute: attributeOf(root[1]) }
    else if (cols && joined < 0) {
      const raw = setOf(at(cols.pset)), set = !strict || raw.includes('_') ? raw : '', prop = at(cols.property).split(/\n/)[0].trim()
      if (raw && !set) return
      if (set && isName(set.replace(/[[\]]/g, ''))) lastSet = set
      const mine = set || (cols.pset >= 0 && prop && isName(prop) && !attributeOf(prop) ? lastSet : '')
      const attr = attributeOf(at(cols.attribute)) ?? (!set ? attributeOf(prop) : undefined)
      if (HEADINGS.has(plain(prop)) || (oneWord && prop.includes(' '))) return
      if (prop && isName(prop) && (mine || !attr) && !classesIn(prop).length && (mine ? isName(mine) : cols.pset < 0)) what = { ...(mine ? { pset: mine } : {}), property: prop }
      else if (attr) what = { attribute: attr }
    }
    if (!what) return
    if (!who.length || apart) { if (out.noElement.length < 500) out.noElement.push({ sheet, row: i + 1, text: [what.pset, what.property ?? what.attribute].filter(Boolean).join('.'), ...(what.pset && what.property ? { pset: what.pset, property: what.property } : {}) }); return }
    for (const w of who) push({ ...w, ...(w.predefinedType || !type ? {} : { predefinedType: type }), ...what, ...(values && what.property ? { values } : {}) }, i, cells)
  })
  if (out.rules.length) out.marks = markCols.filter((c) => out.rules.some((r) => r.marks?.includes(c))).map((c) => ({ sheet, col: c, label: labelOf(c) }))
  return out
}

/** Reads every sheet of a workbook. The same requirement in two sheets is kept once per sheet: they may be for different phases. */
export const readBook = (sheets: Array<{ name: string; rows: string[][] }>): TableReading => {
  const all = sheets.map((s) => readTable(s.name, s.rows))
  return { rules: all.flatMap((x) => x.rules), marks: all.flatMap((x) => x.marks), noElement: all.flatMap((x) => x.noElement) }
}
