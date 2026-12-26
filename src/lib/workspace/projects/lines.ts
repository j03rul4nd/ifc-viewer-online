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
import { latestIn, streamOf, type Delivery, type Project } from './model'

export interface Line {
  /** Its stream. */
  id: string
  /** What it tries, or which part it is, in the person's words. */
  name?: string
  /** Option: the version it was made from. */
  from?: string
  who?: string
  at: string
  /** Option: how it ended. Absent while it is being studied. */
  end?: { what: 'chosen' | 'kept'; at: string; by: string; why?: string; /** The version it became. */ as?: string }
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
/** The current version of each discipline and part, never an option: what counts today. */
export const newest = (p: Project): Delivery[] => officialStreams(p).flatMap((s) => latestIn(p, s) ?? [])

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
export function startLine(list: readonly Project[], id: string, stream: string, o: { who?: string; name?: string; at: string }): Project[] {
  const p = list.find((x) => x.id === id), l = lineParts(stream)
  if (!p || !l || lineOf(p, stream) || latestIn(p, stream)) return [...list]
  const from = l.kind === 'option' ? latestIn(p, l.base)?.id : undefined
  return putLine(list, id, { id: stream, at: o.at, ...(from ? { from } : {}), ...(o.who ? { who: o.who } : {}), ...(o.name ? { name: o.name } : {}) })
}

/** Versions the current line got after the option was started: what it may be missing. Null when where it came from is not known. */
export function movedOn(p: Project, option: string): Delivery[] | null {
  const from = lineOf(p, option)?.from, chain = p.deliveries.filter((d) => streamOf(d) === officialOf(option)), i = chain.findIndex((d) => d.id === from)
  return i < 0 ? null : chain.slice(i + 1)
}

/** Ends an option, or opens it again (`end` null). */
export const endLine = (list: readonly Project[], id: string, option: string, end: Line['end'] | null): Project[] => list.map((p) => {
  if (p.id !== id || !isOption(option)) return p
  const l: Line = lineOf(p, option) ?? { id: option, at: p.created }
  const { end: _, ...open } = l
  return { ...p, lines: [...(p.lines ?? []).filter((x) => x.id !== option), end ? { ...open, end: { ...end, by: clean(end.by, 120) ?? '', ...(end.why ? { why: clean(end.why, 300) } : {}) } } : open] }
})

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

/** Storage can be old, edited or cut short. */
export function readLines(v: unknown): Line[] | undefined {
  if (!Array.isArray(v)) return undefined
  const s = (x: unknown): x is string => typeof x === 'string'
  const out = v.flatMap((x): Line[] => {
    const l = x as Line
    if (!l || typeof l !== 'object' || !s(l.id) || !lineParts(l.id) || !s(l.at)) return []
    const e = l.end, end = e && typeof e === 'object' && (e.what === 'chosen' || e.what === 'kept') && s(e.at) ? { ...e, by: s(e.by) ? e.by : '' } : undefined
    const { end: _, ...rest } = l
    return [{ ...rest, ...(end ? { end } : {}) }]
  })
  return out.length ? out : undefined
}
/** Two copies of the same project: every line of both; of the same one, the copy where it ended. */
export function mergeLines(a: readonly Line[] | undefined, b: readonly Line[] | undefined): Line[] | undefined {
  const out = new Map<string, Line>()
  for (const l of [...(a ?? []), ...(b ?? [])]) { const h = out.get(l.id); if (!h || (l.end && (!h.end || l.end.at > h.end.at))) out.set(l.id, l) }
  return out.size ? [...out.values()] : undefined
}
