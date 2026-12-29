// Two solutions of the same thing, and one thing in several parts.
//
// A discipline has one line of versions that counts: its last one is the
// current version. Next to it there can be OPTIONS (another solution being
// tried, which competes with it) and PARTS (another building, zone or storey,
// which lives with it). Each is a chain of its own (Delivery.stream), named
// after the one it belongs to: 'S~oB' is option B of the structure, '~p2' the
// second part of the project's own chain. The name alone says what it is, so an
// option whose details were lost is still never taken for the current version.
//
// Nothing is ever joined or deleted here: choosing an option adds its file as
// the next version, and the ones not chosen are kept.

import { codesOf, related } from '../round/model-name'
import { latestIn, streamOf, withRulesOfNow, type Delivery, type Project } from './model'
import { readModel, readTold, type Told } from './told'

/** One solution as it was compared the day somebody decided: when the models are gone, this is what is left. What is not there was not known: never a zero. */
export interface Figures {
  /** Its version, and what it was called. */
  of: string; label: string
  /** The option it is of; absent in the version that counted, and in what was written before this was. */
  option?: string
  /** Of an option, all the ones it has: what nobody can compare is counted in each one with its own. Absent in what was written before. */
  total?: number
  /** Of the current one, all its problems; of an option, how they stand against the ones of the current one. `unknown`: of the two together. */
  problems?: number; only?: number; both?: number; without?: number; unknown?: number
  clashes?: number; /** There were at least these. */ least?: true; /** Nobody had said if the models are in their place, or one was not. */ loose?: true
  /** Pieces that were different. Without `data`, which is what was written before, the ones where only their data changed are in it. */
  pieces?: number; /** Only their data: they look the same. */ data?: number; /** Openings, storeys and connections, that nobody builds. */ rest?: number; /** There were at least these. */ some?: true; /** Metres that all of it was from the place of the current one. */ moved?: number
  cost?: number; currency?: string
}
/** What somebody thought when it was decided. `label`: the version they meant. */
export interface OpinionThen { who: string; /** Who wrote it down, when it was somebody else. */ by?: string; label: string; why: string; at: string; /** The option they meant; '' is the version that counted. */ pick?: string }
/** An option as it was called the day somebody decided. `label` and `file`: of its last version of that day. */
export interface NameThen { id: string; name?: string; who?: string; label?: string; file?: string }
/** A model as it was called that day, with the codes of round-send/name and not its words. */
export interface ModelThen { t: string; own: string; lines: Array<{ is: 'name' | 'part' | 'option'; tag: string; name: string }> }
/** What there was the day it was decided, by the names it had: deleting a version later does not change what was decided. Absent in what was decided before this was written down. */
export interface There { /** The version that counted. */ current?: { of: string; label: string; file?: string }; /** What the one it became was called. */ as?: string; /** The other options that were being studied. */ options?: string[]; /** Itself and the others, by the names of that day. Absent: they were not kept, and only the ones of now are known. */ names?: NameThen[]; /** The discipline that was decided about. */ model?: ModelThen }
export interface End {
  what: 'chosen' | 'kept'; at: string; by: string; why?: string
  /** The version it became. */
  as?: string
  figures?: Figures[]
  opinions?: OpinionThen[]
  there?: There
  /** Put away: its open issues stay as they are, and somebody said so. */
  left?: true
  /** What the window said before the yes (./told). */
  told?: Told
  /** It is a decision of another day, made to stand again. */
  of?: Moment
  /** In another copy it had been taken back then, and what was decided here came later. */
  stood?: Moment[]
}
export interface Moment { at: string; by: string }
/** A decision that was taken back. `label`: what the version was called, since it is not here any more. */
export interface Undone extends End {
  undone: string; undoneBy?: string; label?: string
  /** Nobody took it back: it was decided in another copy, and what was decided there last stands. `undo`: that was to go back. */
  over?: Moment & { undo?: true }
}

export interface Line {
  /** Its stream. */
  id: string
  /** What it tries, or which part it is, in the person's words. */
  name?: string
  /** Each time that it was called something else, the oldest first: a name that is changed is not a name that was always there. */
  named?: Array<Moment & { name: string; was: string }>
  /** Option: the version it was made from. */
  from?: string
  /** Option: `from` was told by its elements (../round/origin). Without it, it is only the version that was the current one when its file came. */
  told?: true
  who?: string
  at: string
  /** Option: when it was taken up again, so that another copy of the project does not end it with what it knew before. */
  again?: string
  /** Option: how it ended. Absent while it is being studied. */
  end?: End
  /** Option: what was decided before and taken back, the oldest first. */
  was?: Undone[]
}

const ID = /^(.*)~([op])([A-Z]{1,2}|\d{1,3})$/
/** Its kind, the chain it belongs to and its letter or number. Null for an ordinary chain. */
export function lineParts(stream: string): { base: string; kind: 'option' | 'part'; tag: string } | null {
  const m = ID.exec(stream)
  return m ? { base: m[1], kind: m[2] === 'o' ? 'option' : 'part', tag: m[3] } : null
}
export const isOption = (stream: string): boolean => lineParts(stream)?.kind === 'option'
/** The chain whose current version an option competes with; itself for any other. */
export const officialOf = (stream: string): string => { const l = lineParts(stream); return l?.kind === 'option' ? l.base : stream }
/** Its discipline: 'S' for the structure, for its options and for its parts. */
export function tradeOf(stream: string): string {
  let s = stream
  for (let l = lineParts(s); l; l = lineParts(s)) s = l.base
  return s
}

export const lineOf = (p: Pick<Project, 'lines'>, stream: string): Line | undefined => p.lines?.find((l) => l.id === stream)
const streams = (p: Project): string[] => [...new Set([...p.deliveries.map(streamOf), ...(p.lines ?? []).map((l) => l.id)])]
/** Every option there has been of a chain, the first one first. */
export const optionsOf = (p: Project, stream: string): string[] => streams(p).filter((s) => { const l = lineParts(s); return l?.kind === 'option' && l.base === officialOf(stream) }).sort((a, b) => order(lineParts(a)!.tag) - order(lineParts(b)!.tag))
/** Being studied: with a version, and neither chosen nor put away. */
export const openOptions = (p: Project, stream: string): string[] => optionsOf(p, stream).filter((s) => !lineOf(p, s)?.end && !!latestIn(p, s))
/** Chains that count today, each with its current version: disciplines and parts, never options. */
export const officialStreams = (p: Project): string[] => [...new Set(p.deliveries.map(streamOf))].filter((s) => !isOption(s))
/** Every version that counts or counted, in the order they came: all but the options. The very list when there are none. */
export const official = <T extends Pick<Delivery, 'stream'>>(p: { deliveries: readonly T[] }): readonly T[] => (p.deliveries.some((d) => isOption(streamOf(d))) ? p.deliveries.filter((d) => !isOption(streamOf(d))) : p.deliveries)
/** The current version of each discipline and part, never an option: what counts today. */
export const newest = (p: Project): Delivery[] => officialStreams(p).flatMap((s) => latestIn(p, s) ?? [])
/** Chains whose options are here and of which no version counts: all of them were deleted. */
export const withoutCurrent = (p: Project): string[] => { const has = new Set(officialStreams(p)); return [...new Set(p.deliveries.map(streamOf).filter(isOption).map(officialOf))].filter((s) => !has.has(s)) }
/** The ones of these that were checked with other rules than the ones the project has now. */
export const withOtherRules = (p: Project): Delivery[] => newest(p).filter((d) => !withRulesOfNow(p, d))

const order = (tag: string): number => (/^\d/.test(tag) ? Number(tag) : [...tag].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0))
const letters = (n: number): string => (n > 26 ? String.fromCharCode(64 + Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26))

/** The id of a new option: the letter its file asks for if it is free, else the next one never used. */
export function newOption(p: Project, stream: string, wanted?: string): string {
  const base = officialOf(stream), used = new Set(optionsOf(p, base)), ask = wanted?.toUpperCase()
  if (ask && /^[A-Z]$/.test(ask) && !used.has(`${base}~o${ask}`)) return `${base}~o${ask}`
  const top = Math.max(0, ...[...used].map((s) => order(lineParts(s)!.tag)))
  return `${base}~o${letters(top + 1)}`
}
/** The id of a new part. The chain that is there is the first one, so it starts at 2. */
export function newPart(p: Project, stream: string): string {
  const base = tradeOf(stream), nums = streams(p).flatMap((s) => { const l = lineParts(s); return l?.kind === 'part' && l.base === base ? [order(l.tag)] : [] })
  return `${base}~p${Math.max(1, ...nums) + 1}`
}

/** Its own label when its chain is another one: B2 is C2 as option C, and v2 as a version that counts. What a person wrote stays. */
export const relabel = (label: string, was: string, now: string): string => { const head = (s: string): string => (isOption(s) ? lineParts(s)!.tag : 'v'), a = head(was), b = head(now); return label.startsWith(a) && /^\d+$/.test(label.slice(a.length)) ? b + label.slice(a.length) : label }

/** A line with another name, and that it was called something else before. The same line when it is the name it had. */
export function renamed(l: Line, name: string, by: string, at = new Date().toISOString()): Line {
  const now = clean(name, 80) ?? '', was = l.name ?? ''
  return now === was ? l : { ...l, name: now, named: [...(l.named ?? []), { at, by: clean(by, 120) ?? '', name: now, was }] }
}

/** What it was called that day: as it was written with a decision, or by what it was called before each change. '' when it had none. */
export function nameOn(l: Line, at: string): string {
  const said = [...(l.was ?? []), ...(l.end ? [l.end] : [])].find((e) => e.at === at)?.there?.names?.find((n) => n.id === l.id)
  return said ? said.name ?? '' : l.named?.find((n) => n.at > at)?.was ?? l.name ?? ''
}

const clean = (s: string | undefined, max: number): string | undefined => s?.trim().replace(/\s+/g, ' ').slice(0, max) || undefined
export const putLine = (list: readonly Project[], id: string, line: Line): Project[] => list.map((p) => {
  if (p.id !== id || !lineParts(line.id)) return p
  const l: Line = { ...line, name: clean(line.name, 80), who: clean(line.who, 120) }
  return { ...p, lines: [...(p.lines ?? []).filter((x) => x.id !== l.id), l] }
})

/** What a part is called; and the chain that was there first, once another took a name next to it: FAC, beside INT. '' when nothing tells it. */
export function partName(p: Project, stream: string): string {
  const own = lineOf(p, stream)?.name
  const l = lineParts(stream)
  if (own || l?.kind === 'option') return own ?? ''
  // A part that was written down before the one it stands beside: told by their files, as when it came in.
  if (l) { const a = latestIn(p, stream), b = latestIn(p, l.base); return a && b && related(a.fileName, b.fileName) !== 'other' ? codesOf([a.fileName, b.fileName])[0] ?? '' : '' }
  const mine = latestIn(p, stream), beside = (p.lines ?? []).find((y) => { const x = lineParts(y.id); return x?.kind === 'part' && x.base === stream && !!latestIn(p, y.id) && !!partName(p, y.id) }), its = beside && latestIn(p, beside.id)
  if (!mine || !its) return ''
  const [a, b] = codesOf([mine.fileName, its.fileName])
  return b === partName(p, beside!.id) ? a : ''
}

/** The chain a file starts, written down before its first version: an option remembers what it was made from. */
export function startLine(list: readonly Project[], id: string, stream: string, o: { who?: string; name?: string; at: string; /** Told by its elements. */ from?: string }): Project[] {
  const p = list.find((x) => x.id === id), l = lineParts(stream)
  if (!p || !l || lineOf(p, stream) || latestIn(p, stream)) return [...list]
  const told = l.kind === 'option' && p.deliveries.some((d) => d.id === o.from), from = told ? o.from : l.kind === 'option' ? latestIn(p, l.base)?.id : undefined
  return putLine(list, id, { id: stream, at: o.at, ...(from ? { from } : {}), ...(told ? { told: true as const } : {}), ...(o.who ? { who: o.who } : {}), ...(o.name ? { name: o.name } : {}) })
}

/** Versions the current line got after the option was started: what it may be missing. Null when where it came from is not known. */
export function movedOn(p: Project, option: string): Delivery[] | null {
  const from = lineOf(p, option)?.from, chain = p.deliveries.filter((d) => streamOf(d) === officialOf(option)), i = chain.findIndex((d) => d.id === from)
  return i < 0 ? null : chain.slice(i + 1)
}

/** The project with what had been decided about its options by then: one chosen later was still being studied. `day`: of a moment, its day. */
export function decidedBy(p: Project, by: string, day: (iso: string) => string): Project {
  return !p.lines?.some((l) => l.end && day(l.end.at) > by) ? p : { ...p, lines: p.lines.map((l) => { if (!l.end || day(l.end.at) <= by) return l; const { end: _, ...open } = l; return open }) }
}

/** What stands beside an option at the moment in which it ends, by its names: calling something else later, or deleting it, changes nothing here. */
function thereNow(p: Project, option: string, end: End): There {
  const base = officialOf(option), as = p.deliveries.find((d) => d.id === end.as), now = p.deliveries.filter((d) => streamOf(d) === base && d.id !== end.as && d.at !== end.at).pop()
  const others = optionsOf(p, base).filter((s) => { const e = lineOf(p, s)?.end; return s !== option && !!latestIn(p, s) && (!e || e.at === end.at) })
  const names = [option, ...others].map((id): NameThen => { const l = lineOf(p, id), d = latestIn(p, id); return { id, ...(l?.name ? { name: l.name } : {}), ...(l?.who ? { who: l.who } : {}), ...(d ? { label: d.label, file: d.fileName } : {}) } })
  return { ...(now ? { current: { of: now.id, label: now.label, file: now.fileName } } : {}), ...(as ? { as: as.label } : {}), ...(others.length ? { options: others } : {}), names }
}
/** The decisions that speak of a version: it was the one that counted, what was chosen, or one of the ones that were compared. */
export const decidedOn = (p: Project, d: Delivery): Line[] => (p.lines ?? []).filter((l) => !!l.end && (l.end.as === d.id || l.end.there?.current?.of === d.id || !!l.end.figures?.some((f) => f.of === d.id) || l.id === streamOf(d)))

/** So many are remembered of one option: it all lives in the few megabytes of the browser. */
const MOST_UNDONE = 20
/** Ends an option, or opens it again (`end` null, when and who): what had been decided stays written. */
export const endLine = (list: readonly Project[], id: string, option: string, end: End | null, again?: string, by?: string): Project[] => list.map((p) => {
  if (p.id !== id || !isOption(option)) return p
  const l: Line = lineOf(p, option) ?? { id: option, at: p.created }
  const { end: had, again: __, ...open } = l, who = clean(by, 120), label = had?.as && (p.deliveries.find((d) => d.id === had.as)?.label ?? had.there?.as)
  const was = !end && had && again ? { was: [...(l.was ?? []), { ...had, undone: again, ...(who ? { undoneBy: who } : {}), ...(label ? { label } : {}) }].slice(-MOST_UNDONE) } : {}
  return { ...p, lines: [...(p.lines ?? []).filter((x) => x.id !== option), end ? { ...open, end: { ...end, there: { ...thereNow(p, option, end), ...end.there }, by: clean(end.by, 120) ?? '', ...(end.why ? { why: clean(end.why, 300) } : {}) } } : { ...open, ...was, ...(again ? { again } : {}) }] }
})

/** The version that an option became goes, being the last one of its chain: it is not chosen any more, and the ones put away with it are studied again too. */
export function backWith(list: readonly Project[], id: string, deliveryId: string, at = new Date().toISOString(), by?: string): Project[] {
  const p = list.find((x) => x.id === id), d = p?.deliveries.find((x) => x.id === deliveryId)
  if (!p || !d || latestIn(p, streamOf(d))?.id !== d.id || !p.lines?.some((l) => l.end?.as === d.id)) return [...list]
  return p.lines.filter((l) => l.end && (l.end.as === d.id || (l.end.what === 'kept' && l.end.at === d.at && officialOf(l.id) === streamOf(d)))).reduce((l, x) => endLine(l, id, x.id, null, at, by), [...list])
}

/** What a file's name says about it, in the languages of the app. */
export interface NameHint { kind: 'option' | 'part'; tag?: string; /** As written, to name a part. */ text: string }
const OPTION = /(?:^|[\s._\-()])((?:opci[oó]n?|option|opzione|op[cç][aã]o|alternativ[ae]?|alternative|variante?|variant[ea]?|propuesta|proposta|proposal|entwurf)(?:[\s._-]+(?<t>[a-z])|(?<g>[a-rt-z])|[\s._-]*(?<n>\d{1,2}))?)(?=$|[\s._\-()])/i
const PART = /(?:^|[\s._\-()])((?:edificio|edifici|building|b[aâ]timent|geb[aä]ude|bloque|bloc|block|blocco|bloco|zona|zone|torre|tower|tour|turm|portal|sector|secteur|planta|level|nivel)(?:[\s._-]+(?<t>[a-z])|[\s._-]*(?<n>\d{1,3})))(?=$|[\s._\-()])/i
const CJK_OPTION = /((?:案|方案|オプション|代替案|选项|ตัวเลือก)\s*(?:(?<t>[a-z])|(?<n>\d{1,2}))?)/i
const tag = (m: RegExpExecArray): string | undefined => m.groups?.t ?? m.groups?.g ?? m.groups?.n
/** Not "phase": in most offices it is the next delivery. Only a hint: a project whose every file says "Torre A" is not one of parts. Compare it with the hint of the file before. */
export function nameHint(fileName: string): NameHint | null {
  const name = fileName.normalize('NFC').replace(/\.(ifc|ifczip|ifcxml|zip)$/i, '').replace(/([a-zà-ÿ])([A-Z])/g, '$1 $2')
  const o = OPTION.exec(name) ?? CJK_OPTION.exec(name)
  if (o) { const t = tag(o); return { kind: 'option', text: o[1].replace(/[_-]+/g, ' ').trim(), ...(t ? { tag: /^\d+$/.test(t) ? letters(Math.max(1, Math.min(26, Number(t)))) : t.toUpperCase() } : {}) } }
  const m = PART.exec(name)
  return m ? { kind: 'part', text: m[1].replace(/[_-]+/g, ' ').trim(), tag: tag(m)!.toUpperCase() } : null
}

const isText = (x: unknown): x is string => typeof x === 'string'
const COUNTS = ['problems', 'total', 'data', 'rest', 'only', 'both', 'without', 'unknown', 'clashes', 'pieces', 'moved', 'cost'] as const
const readFigures = (v: unknown): Figures[] => (Array.isArray(v) ? v : []).flatMap((x): Figures[] => {
  const f = x as Figures | null
  if (!f || typeof f !== 'object' || !isText(f.of) || !isText(f.label)) return []
  return [{ of: f.of, label: f.label, ...Object.fromEntries(COUNTS.flatMap((k) => (Number.isFinite(f[k]) ? [[k, f[k]]] : []))), ...(f.least === true ? { least: true as const } : {}), ...(f.loose === true ? { loose: true as const } : {}), ...(f.some === true ? { some: true as const } : {}), ...(isText(f.currency) ? { currency: f.currency } : {}), ...(isText(f.option) ? { option: f.option } : {}) }]
})
const readOpinions = (v: unknown): OpinionThen[] => (Array.isArray(v) ? v : []).flatMap((x): OpinionThen[] => { const o = x as OpinionThen | null; return o && isText(o.who) && o.who && isText(o.label) && isText(o.at) ? [{ who: o.who, ...(isText(o.by) && o.by ? { by: o.by } : {}), label: o.label, why: isText(o.why) ? o.why : '', at: o.at, ...(isText(o.pick) ? { pick: o.pick } : {}) }] : [] })
const readName = (v: unknown): NameThen[] => { const n = v as NameThen | null; return n && isText(n.id) && isOption(n.id) ? [{ id: n.id, ...(isText(n.name) ? { name: n.name } : {}), ...(isText(n.who) ? { who: n.who } : {}), ...(isText(n.label) ? { label: n.label } : {}), ...(isText(n.file) ? { file: n.file } : {}) }] : [] }
function readThere(t: There | undefined): There | undefined {
  if (!t || typeof t !== 'object') return undefined
  const c = t.current, o = (Array.isArray(t.options) ? t.options : []).filter((x) => isText(x) && isOption(x)), model = readModel(t.model)
  return { ...(c && isText(c.of) && isText(c.label) ? { current: { of: c.of, label: c.label, ...(isText(c.file) ? { file: c.file } : {}) } } : {}), ...(isText(t.as) ? { as: t.as } : {}), ...(o.length ? { options: o } : {}), ...(Array.isArray(t.names) ? { names: t.names.flatMap(readName) } : {}), ...(model ? { model } : {}) }
}
const readMoment = (v: unknown): Moment | undefined => { const m = v as Moment | null; return m && typeof m === 'object' && isText(m.at) ? { at: m.at, by: isText(m.by) ? m.by : '' } : undefined }
function readEnd<T extends End>(e: T | undefined): T | undefined {
  if (!e || typeof e !== 'object' || (e.what !== 'chosen' && e.what !== 'kept') || !isText(e.at)) return undefined
  const { figures, opinions, there, told, of, stood, over, ...rest } = e as End & Partial<Undone>, f = readFigures(figures), o = readOpinions(opinions), t = readThere(there), w = readTold(told), m = readMoment(of), u = (Array.isArray(stood) ? stood : []).flatMap((x) => readMoment(x) ?? []), v = readMoment(over)
  return { ...rest, by: isText(e.by) ? e.by : '', ...(f.length ? { figures: f } : {}), ...(o.length ? { opinions: o } : {}), ...(t ? { there: t } : {}), ...(w ? { told: w } : {}), ...(m ? { of: m } : {}), ...(u.length ? { stood: u } : {}), ...(v ? { over: { ...v, ...(over?.undo ? { undo: true as const } : {}) } } : {}) } as unknown as T
}
/** Storage can be old, edited or cut short. */
export function readLines(v: unknown): Line[] | undefined {
  if (!Array.isArray(v)) return undefined
  const out = v.flatMap((x): Line[] => {
    const l = x as Line
    if (!l || typeof l !== 'object' || !isText(l.id) || !lineParts(l.id) || !isText(l.at)) return []
    const end = readEnd(l.end), was = (Array.isArray(l.was) ? l.was : []).flatMap((w) => { const r = readEnd(w); return r && isText(r.undone) ? [r] : [] })
    const { end: _, was: __, named: ___, ...rest } = l, named = (Array.isArray(l.named) ? l.named : []).flatMap((n) => { const m = readMoment(n); return m && isText(n.name) ? [{ ...m, name: n.name, was: isText(n.was) ? n.was : '' }] : [] })
    return [{ ...rest, ...(named.length ? { named } : {}), ...(end ? { end } : {}), ...(was.length ? { was } : {}) }]
  })
  return out.length ? out : undefined
}
