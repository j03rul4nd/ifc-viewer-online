// ─── The document a client sends, as rules ───────────────────────────────────
// An IDS, an Excel, a CSV, a Word or a PDF: whatever comes with the tender. The file is
// read here, in the browser. What comes out is always a list of specifications
// that say where they come from, for a person to tick; nothing is taken as an
// order by itself.

import { drawn } from './drawn'
import { elsewhere, FEW, lettersOf, pictures, type Elsewhere } from './elsewhere'
import type { IdsFacet, IdsRequirement, IdsSpecification, IdsValue } from '../../ids/ids-types'
import { fileLinks, readBlocks, unreadTables, type Block } from './blocks'
import { deadlines, type Deadline } from './deadlines'
import { mentions, runningText, type Mention } from './mentions'
import { readBook, type FoundRule, type MarkColumn, type TableReading } from './read-table'

export interface Found { spec: IdsSpecification; /** Sheet and row, or page. */ from?: { sheet: string; row: number }; marks?: number[]; /** Only then: "Solo en fase de obra". */ when?: string; /** All the data of one set for one kind of element: its name is the set. */ set?: string }
export interface Annex {
  kind: 'ids' | 'table' | 'pdf'
  title: string
  found: Found[]
  /** Columns that say for which phase or discipline each thing is asked. */
  marks: MarkColumn[]
  /** Rows with a property and no element: for which elements, only a person knows. */
  loose: TableReading['noElement']
  /** What it asks in its sentences, with the page. */
  said: Mention[]
  /** Property sets of the client named in it, with the properties that go with each. */
  sets: OwnSet[]
  /** Sets of the client whose data have no name yet ("CAMPO 01"): nobody can fill them in, and it is said. */
  unnamed?: Array<{ name: string; n: number; page: number }>
  /** Specifications with a part we cannot read. */
  unread: number
  /** Annexes with data it sends to and that are not in this file. */
  elsewhere?: Elsewhere[]
  /** Its sentences with a time and a delivery. */
  dates?: Deadline[]
  /** Pages with a table of IFC classes that was not understood. */
  tables?: number[]
  /** Pages that are pictures: nobody has read them. */
  pictures?: number[]
  /** Fields for links to files, that are not in the list: how many each element has is not said. */
  links?: Array<{ name: string; page: number }>
  /** How many pages it has, when only the first ones were read. */
  cutAt?: { read: number; of: number }
  /** The running text of each page, to read it next to the list. */
  pages?: string[]
}
export type AnnexProblem = 'type' | 'big' | 'nothing' | 'broken' | 'scan'
export class AnnexError extends Error { constructor(readonly code: AnnexProblem) { super(code) } }

export const MAX_ANNEX_BYTES = 40 * 1024 * 1024

const is = (s: string): IdsValue => ({ simpleValue: s })

function facetOf(r: FoundRule): IdsFacet {
  const value: IdsValue | undefined = r.values?.length ? (r.values.length === 1 ? is(r.values[0]) : { restriction: { base: 'xs:string', enumeration: r.values } }) : undefined
  if (r.attribute) return { kind: 'attribute', name: is(r.attribute), value: value ?? { restriction: { base: 'xs:string', pattern: '.+' } } }
  return {
    kind: 'property', propertySet: r.pset ? is(r.pset) : { restriction: { base: 'xs:string', pattern: '.+' } },
    baseName: r.property ? is(r.property) : { restriction: { base: 'xs:string', pattern: '.+' } }, ...(value ? { value } : {}),
  }
}

/** A row of a table as a specification. Optional: a model without that element does not fail for it. */
export function specOfFound(r: FoundRule): IdsSpecification {
  const what = r.attribute ?? [r.pset, r.property].filter(Boolean).join('.')
  const requirement: IdsRequirement = { facet: facetOf(r), cardinality: 'required' }
  return {
    name: `${r.entity}${r.predefinedType ? ` ${r.predefinedType}` : ''} · ${what}`, cardinality: 'optional',
    applicability: [{ kind: 'entity', name: is(r.entity.toUpperCase()), ...(r.predefinedType ? { predefinedType: is(r.predefinedType) } : {}) }],
    requirements: [requirement],
  }
}

/** The set of one object, as it is written: all its data in one check. */
export function specOfBlock(b: Block): IdsSpecification {
  return {
    name: `${b.entity} · ${b.set}`, cardinality: 'optional', applicability: [{ kind: 'entity', name: is(b.entity.toUpperCase()) }],
    requirements: [...b.attributes.map((a): IdsFacet => ({ kind: 'attribute', name: is(a), value: { restriction: { base: 'xs:string', pattern: '.+' } } })), ...b.properties.map((q): IdsFacet => ({ kind: 'property', propertySet: is(b.set), baseName: is(q) }))].map((facet) => ({ facet, cardinality: 'required' as const })),
  }
}

type Rows = Array<{ name: string; rows: string[][] }>
const textOf = (sheets: Rows): string[] => sheets.map((s) => runningText(s.rows.map((r) => r.filter(Boolean).join(' '))))

/**
 * A page to be read by a person: its paragraphs whole, one per line, and each row
 * of a table on a line of its own, its cells apart (an em space). The words are
 * the same as in the running text, so what was found there is found here.
 */
export function readable(rows: string[][]): string {
  const out: string[] = []
  const title = (l: string): boolean => l === l.toUpperCase() && /\p{Lu}{4}/u.test(l)
  let open = false
  for (const row of rows) {
    const cells = row.map((c) => c.trim()).filter(Boolean), line = cells.join(' ')
    if (!line) { open = false; continue }
    const table = cells.length >= 3 || (cells.length === 2 && /^[\d.,%xX✓–-]{1,8}$/.test(cells[1])), last = out[out.length - 1] ?? ''
    // A title, a point of a list or a numbered part begins another paragraph.
    const begins = /^([•‣▪●·–-]\s|\d{1,2}(\.\d{1,2})*\.?\s+\p{Lu}|\p{L}\)\s)/u.test(line) || title(line) !== title(last)
    if (table) { out.push(cells.join('\u2003')); open = false } else if (!open || begins || /[.:;]$/.test(last)) { out.push(line); open = true } else out[out.length - 1] = /\p{Ll}[-\u2010\u2011\u00ad]$/u.test(last) && /^\p{Ll}/u.test(line) ? last.slice(0, -1) + line : `${last} ${line}`
  }
  return out.join('\n')
}

export interface OwnSet { name: string; properties: string[]; page: number; /** Only then: "Solo en fase de obra". */ when?: string }

/**
 * The property sets a client invents have a form of their own, and so have their
 * properties: 01_JAND_IDENTIFICACION holds 01_01_JAND_PROYECTO, 01_02_…; IFC_OBRA
 * holds OBR_Certificado, MED_CodigoPartida. The numbered ones are taken from the
 * cells of their table and never from running text, where "02_05_UNIDAD OBRA" has
 * no end: a name cut short would fail every element of a model that has it well.
 */
export const ownSets = (sheets: Rows): OwnSet[] => namedSets(sheets).sets
const SET = /^(\d{2})_\p{Lu}{2,5}_\p{Lu}[\p{Lu}\d_]{2,}$/u, PROP = /^(\d{2})_(?:\p{Lu}{2,5}_)?(?:\d{2}|0?N)_\p{L}[\p{L}\d._ -]{2,60}$/u
const firstCell = (row: string[]): string => (row.find((x) => x.trim()) ?? '').trim().replace(/_\s+/g, '_')
/**
 * The pages without the table of those sets. Its names and what they mean are
 * already a rule each: read again as sentences, "02_UV_MEDICIONES" was the
 * client asking for quantities.
 */
function withoutSets(sheets: Rows): Rows {
  return sheets.map((sh) => {
    const at = (row: string[]): number => row.findIndex((x) => x.trim())
    // Where the description of the last one begins: what goes on under it begins there too, and a paragraph after the table does not.
    let under = -1
    return { ...sh, rows: sh.rows.filter((row) => {
      const c = firstCell(row)
      if (PROP.test(c)) { const n = row.reduce((k, x, i) => (x.trim() ? i : k), 0); under = n > at(row) ? n : -1; return false }
      if (SET.test(c)) { under = -1; return false }
      if (under >= 0 && at(row) >= under) return false
      under = -1
      return true
    }) }
  })
}
function namedSets(sheets: Rows): { sets: OwnSet[]; unnamed: NonNullable<Annex['unnamed']> } {
  const out: OwnSet[] = [], blank = new Map<string, number>()
  const free = /X{4,}|^\d{2}_0?N_|CAMPO\s*\d*$/ // left open to be agreed: nobody can fill them in
  sheets.forEach((sh, i) => {
    const page = Number(sh.name) || i + 1
    for (const row of sh.rows) {
      const c = firstCell(row), set = SET.exec(c), prop = PROP.exec(c)
      if (prop) { const s = out.filter((x) => x.name.startsWith(prop[1])).pop(); if (s && free.test(c)) blank.set(s.name, (blank.get(s.name) ?? 0) + 1); else if (s && !s.properties.includes(c)) s.properties.push(c) }
      else if (set && !out.some((x) => x.name === c)) out.push({ name: c, properties: [], page })
    }
    const t = sh.rows.map((r) => r.join(' ')).join(' ')
    if (/\bIFC_OBRA\b/.test(t) && !out.some((s) => s.name === 'IFC_OBRA')) out.push({ name: 'IFC_OBRA', properties: [], page })
  })
  const obra = out.find((s) => s.name === 'IFC_OBRA')
  if (obra) {
    const all = sheets.flatMap((s) => s.rows.map((r) => r.join(' '))).join(' ')
    // As many data sheets as an element has (OBR_Ficha_1, _2, _N): how many is not said, so it cannot be asked for.
    obra.properties = [...new Set([...all.matchAll(/\b(?:OBR|MED|CER)_[A-Z]\p{L}{3,}\b/gu)].map((m) => m[0]))].filter((p) => !/ficha/i.test(p))
  }
  // Two sets with the same data are one, written twice.
  return { sets: out.filter((s, i) => s.properties.length > 0 && out.findIndex((x) => x.properties.join() === s.properties.join()) === i).slice(0, 12), unnamed: out.flatMap((s) => (!s.properties.length && blank.get(s.name) ? [{ name: s.name, n: blank.get(s.name)!, page: s.page }] : [])) }
}
const fromTables = (kind: 'table' | 'pdf', title: string, sheets: Rows, pages: string[], read = sheets.map((s) => readable(s.rows))): Annex => {
  const t = readBook(sheets), own = namedSets(sheets), said = mentions(own.sets.length ? textOf(withoutSets(sheets)) : pages), blocks = readBlocks(sheets), all = blocks.filter((b) => !b.entity), dates = kind === 'pdf' ? deadlines(read) : []
  const sets: OwnSet[] = [...all.map((b) => ({ name: b.set, properties: b.properties, page: Number(b.from.sheet) || 1, ...(b.when ? { when: b.when } : {}) })), ...own.sets.filter((x) => !blocks.some((b) => b.set === x.name))]
  const found: Found[] = [...blocks.filter((b) => b.entity).map((b) => ({ spec: specOfBlock(b), from: b.from, set: b.set, ...(b.when ? { when: b.when } : {}) })), ...t.rules.map((r) => ({ spec: specOfFound(r), from: r.from, ...(r.marks ? { marks: r.marks } : {}) }))]
  const tables = kind === 'pdf' ? unreadTables(sheets, new Set([...blocks, ...t.rules].map((r) => r.from.sheet).concat(sets.map((x) => String(x.page))))) : []
  const links = kind === 'pdf' ? fileLinks(sheets) : []
  return { kind, title, found, marks: t.marks, loose: t.noElement, said, sets, unread: 0, ...(dates.length ? { dates } : {}), ...(tables.length ? { tables } : {}), ...(links.length ? { links } : {}), ...(own.unnamed.length ? { unnamed: own.unnamed } : {}), ...(read.some((p) => p.trim()) ? { pages: read } : {}) }
}

/** Comma, semicolon or tab, whichever the first lines have most; quotes as Excel writes them. */
export function csvRows(text: string): string[][] {
  const head = text.slice(0, 4000), count = (c: string): number => head.split(c).length
  const sep = [';', '\t', ','].reduce((a, b) => (count(b) > count(a) ? b : a))
  const rows: string[][] = [[]]
  let cell = '', quoted = false
  const push = (): void => { rows[rows.length - 1].push(cell.trim()); cell = '' }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = '' }
    else if (c === sep) push()
    else if (c === '\n') { push(); rows.push([]) }
    else if (c !== '\r') cell += c
  }
  push()
  return rows
}

export interface PdfPiece { text: string; x: number; y: number; w: number; h: number }

const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/, LETTER = /\p{L}/u

/**
 * The pieces of a page as rows of cells. Pieces on one line belong to one row; a
 * gap wider than a couple of spaces starts another cell, and cells are put under
 * the ones above by where they begin, so a column keeps its number down the page.
 * A page in Hebrew or Arabic is read from its right side: seen in a mirror, it is
 * the same work. What it quotes in Latin letters still goes from left to right.
 */
export function pageRows(given: PdfPiece[]): string[][] {
  const lines: PdfPiece[][] = [], wrote = given.filter((q) => LETTER.test(q.text)), size = (l: PdfPiece[]): number => l.reduce((n, q) => n + q.text.length, 0)
  const rtl = size(wrote.filter((q) => RTL.test(q.text))) * 2 > size(wrote)
  const pieces = rtl ? given.map((q) => ({ ...q, x: -q.x - q.w })) : given
  for (const p of [...pieces].filter((q) => q.text.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
    const l = lines[lines.length - 1]
    if (l && Math.abs(l[0].y - p.y) <= Math.max(2, p.h * 0.45)) l.push(p); else lines.push([p])
  }
  const cells = lines.map((l) => {
    const out: Array<{ x: number; text: string; end: number }> = []
    for (const p of rtl ? latinRuns(l.sort((a, b) => a.x - b.x)) : l.sort((a, b) => a.x - b.x)) {
      const last = out[out.length - 1]
      if (last && p.x - last.end < p.h * 0.75) { last.text += (p.x - last.end > p.h * 0.12 && !/\s$/.test(last.text) ? ' ' : '') + p.text; last.end = p.x + p.w }
      else out.push({ x: p.x, text: p.text, end: p.x + p.w })
    }
    return out
  })
  const starts: number[] = []
  for (const c of cells.flat().map((q) => q.x).sort((a, b) => a - b)) if (!starts.length || c - starts[starts.length - 1] > 8) starts.push(c)
  return cells.map((l) => { const row: string[] = []; for (const c of l) { let i = starts.length - 1; while (i > 0 && starts[i] > c.x + 0.5) i--; row[i] = row[i] ? `${row[i]} ${c.text.trim()}` : c.text.trim() } return Array.from(row, (x) => (rtl ? turned(x ?? '') : x ?? '')) })
}

/** Some programs turn the brackets with the line: ")LOG(" is "(LOG)", and "\u05d0(" the point "\u05d0)" of a list. */
function turned(t: string): string {
  const wrong = (t.match(/\S\((?=\s|$)|(?:^|\s)\)(?=\S)/g) ?? []).length, right = (t.match(/\S\)(?=[\s.,:;]|$)|(?:^|\s)\((?=\S)/g) ?? []).length
  return wrong > right ? t.replace(/[()[\]]/g, (c) => ({ '(': ')', ')': '(', '[': ']', ']': '[' })[c]!) : t
}

/** Neighbours in Latin letters, in a line that goes the other way: back to their own order, in the same room. */
function latinRuns(line: PdfPiece[]): PdfPiece[] {
  const out: PdfPiece[] = []
  for (let i = 0; i < line.length; i++) {
    let j = i
    while (j + 1 < line.length && !RTL.test(line[j].text) && !RTL.test(line[j + 1].text) && line[j + 1].x - line[j].x - line[j].w < line[j].h * 0.75) j++
    let x = line[i].x
    const end = line[j].x + line[j].w, run = line.slice(i, j + 1).reverse()
    run.forEach((p, k) => { const next = run[k + 1]; out.push({ ...p, x }); if (next) x += p.w + Math.max(0, p.x - next.x - next.w) })
    if (run.length > 1) out[out.length - 1].w = Math.max(0, end - out[out.length - 1].x)
    i = j
  }
  return out
}

/** The first pages of a very long one. It is said when there are more. */
const MAX_PAGES = 400
/** After so many pages that were all pictures, the ones like them are not painted to find out: each takes a while. */
const ENOUGH = 12

async function pdfRows(bytes: Uint8Array, onProgress?: (done: number) => void): Promise<{ rows: Rows; drawn: Set<number>; of: number }> {
  const { loadPdfJs } = await import('../../drawing/pdfjs')
  const pdfjs = await loadPdfJs()
  const doc = await pdfjs.getDocument({ data: bytes }).promise
  const out: Rows = [], painted = new Set<number>(), of = doc.numPages
  let blank = 0
  try {
    const n = Math.min(of, MAX_PAGES)
    for (let i = 1; i <= n; i++) {
      const page = await doc.getPage(i), { items } = await page.getTextContent()
      const pieces = items.flatMap((it): PdfPiece[] => ('str' in it ? [{ text: it.str.replace(/[\uf0b7\uf0a7\uf0d8]/g, '•'), x: it.transform[4], y: it.transform[5], w: it.width, h: it.height || Math.abs(it.transform[3]) || 10 }] : []))
      const rows = pageRows(pieces)
      out.push({ name: String(i), rows })
      if (lettersOf(rows) < FEW) {
        const [x0, y0, x1, y1] = page.view
        // A page that cannot be painted is one that was not read.
        if ((painted.size >= ENOUGH && !blank) || await page.getOperatorList().then((l) => drawn(l, Math.abs((x1 - x0) * (y1 - y0)), pdfjs.OPS), () => true)) painted.add(i); else blank++
      }
      page.cleanup()
      onProgress?.(i / n)
    }
  } finally { void doc.destroy() }
  return { rows: out, drawn: painted, of }
}

/** Reads the file of a client. Throws AnnexError with what is wrong. */
export async function openAnnex(file: File, onProgress?: (done: number) => void): Promise<Annex> {
  if (file.size > MAX_ANNEX_BYTES) throw new AnnexError('big')
  const title = file.name.replace(/\.[^.]+$/, ''), ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  let a: Annex
  try {
    if (ext === 'ids' || ext === 'xml') a = annexOfIds(await file.text(), title, (await import('../../ids/ids-parser')).parseIds)
    else if (ext === 'xlsx' || ext === 'xlsm') { const sheets = (await import('./xlsx-text')).xlsxText(new Uint8Array(await file.arrayBuffer())); a = fromTables('table', title, sheets, textOf(sheets)) }
    else if (ext === 'docx') { const w = (await import('./docx-text')).docxText(new Uint8Array(await file.arrayBuffer())); a = fromTables('pdf', title, w.tables, [runningText(w.lines)], [readable(w.lines.map((l) => [l]))]); a.elsewhere = elsewhere([w.lines.map((l) => [l])], title); /* Word keeps no pages. */ if (a.links) a.links = a.links.map((l) => ({ ...l, page: 1 })) }
    else if (ext === 'csv' || ext === 'txt') { const sheets = [{ name: file.name, rows: csvRows(await file.text()) }]; a = fromTables('table', title, sheets, textOf(sheets)) }
    else if (ext === 'pdf') {
      const { rows, drawn: painted, of } = await pdfRows(new Uint8Array(await file.arrayBuffer()), onProgress)
      // Pages without a letter are pictures: there is nothing to read in them.
      if (rows.every((p) => p.rows.length === 0)) throw new AnnexError('scan')
      a = { ...fromTables('pdf', title, rows, textOf(rows)), elsewhere: elsewhere(rows.map((p) => p.rows), title), pictures: pictures(rows.map((p) => p.rows), painted), ...(of > rows.length ? { cutAt: { read: rows.length, of } } : {}) }
      // Scans with a stamp or a number on each: it is not that they ask for nothing.
      if (!a.found.length && !a.loose.length && !a.said.length && painted.size * 2 > rows.length) throw new AnnexError('scan')
    } else throw new AnnexError('type')
  } catch (e) { throw e instanceof AnnexError ? e : new AnnexError('broken') }
  if (!a.found.length && !a.loose.length && !a.said.length) throw new AnnexError('nothing')
  return a
}

export function annexOfIds(xml: string, title: string, parse: typeof import('../../ids/ids-parser').parseIds): Annex {
  const doc = parse(xml)
  return { kind: 'ids', title: doc.title?.trim() || title, found: doc.specifications.map((spec) => ({ spec })), marks: [], loose: [], said: [], sets: [], unread: doc.specifications.filter((s) => s.unread).length }
}
