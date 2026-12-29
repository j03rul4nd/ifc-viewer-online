// ─── Looking for a paper, and folders that make themselves ───────────────────
// Pure. A filter is a list of words that can be taken off one by one; a way of
// ordering moves nothing: it is only by what the papers are looked at.

import { fold } from '../../../components/workspace/search/fuzzy'
import { firmKey } from './note-words'
import type { Found, Kind, NoteRead } from './note'
import type { NoteSaid, Order, Sign, Tint } from './order'
import { shapeOf, type Shape } from './face'
import { ready, seek, wantsOf, type Field, type Hit, type Texts, type Want } from './seek'

export interface Datum<T> { v: T; /** Said by a person, or read in the paper. */ by: 'person' | 'paper'; /** Read in the paper, and it could be another. */ doubt?: true; /** Where it was read; also of one that a person said over it. */ from?: Found<unknown> }
export interface Data { supplier?: Datum<string>; number?: Datum<string>; day?: Datum<string>; /** With its taxes. */ total?: Datum<number>; /** Without them: another amount, never in the place of the first one. */ net?: Datum<number>; money: string; /** Delivery note, invoice or credit note, when its title says it. */ kind?: Kind; /** The delivery notes that it names. */ names?: readonly string[] }
/** What a person said goes over what was read; emptied by a person, it is empty. */
export function dataOf(said: Partial<NoteSaid>, read: NoteRead | null): Data {
  const one = <T extends string | number>(mine: T | null | undefined, found: Found<T> | undefined): { v?: Datum<T> } => (mine !== undefined ? (mine === '' || mine === null ? {} : { v: { v: mine, by: 'person', ...(found ? { from: found } : {}) } }) : found ? { v: { v: found.v, by: 'paper', from: found, ...(found.sure ? {} : { doubt: true as const }) } } : {})
  const s = one(said.supplier, read?.supplier).v, n = one(said.number, read?.number).v, d = one(said.day, read?.day).v, t = one<number>(said.total, read?.total).v, w = one<number>(said.net, read?.net).v
  return { ...(s ? { supplier: s } : {}), ...(n ? { number: n } : {}), ...(d ? { day: d } : {}), ...(t ? { total: t } : {}), ...(w ? { net: w } : {}), money: said.money ?? (read?.total ?? read?.net)?.money ?? '', ...(read?.kind ? { kind: read.kind } : {}), ...(read?.names ? { names: read.names } : {}) }
}

export interface Item {
  id: string; /** As it is called here. */ name: string; file: string; from?: string; added: string; by: string; bytes: number
  shape: Shape; data: Data; folder: string; labels: readonly string[]; pin: string; tint: Tint | ''; sign: Sign | ''; star: boolean
  /** What it is on, as it is said. */ places: readonly string[]; /** There is a newer one. */ old: boolean; /** The words of its name say it. */ trade: string
  /** A scan or a picture: no word of it can be read. */ mute?: true
}

/** Only whole words: "ventanas" says nothing of the ventilation. */
const TRADES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^(arq|arch|architectur[ea]?|architectural|arquitect\w*|architett\w*|architekt\w*)$/, 'A'], [/^(est|estr|str|estruct\w*|struct\w*|strutt\w*|tragwerk\w*|statik)$/, 'S'], [/^(hvac|mech|mechanical|clima\w*|ventilacio\w*|ventilation|luftung|heizung|mep)$/, 'M'],
  [/^(ele|elec|electri\w*|elektr\w*|elettr\w*|eletri\w*)$/, 'E'], [/^(fon|fontaner\w*|saneamiento|sanejament|plumb\w*|plomberie|sanitar\w*|drainage|idraul\w*)$/, 'P'], [/^(pci|incendi\w*|fire|sprinklers?|brandschutz|antincendio)$/, 'F'], [/^(civil|topogra\w*|urbaniz\w*|vrd)$/, 'C'], [/^(paisaj\w*|landscape|landschaft|jardiner\w*)$/, 'L'],
]
export function tradeIn(name: string): string {
  const raw = name.replace(/\.[a-z0-9]{1,7}$/i, '').split(/[-_.\s]+/).filter(Boolean)
  // Its field in a name of ISO 19650: "HV-ARQ-ZZ-M3-S-001".
  if (raw.length >= 5) for (let i = raw.length - 1; i > 1; i--) if (/^[ASMEPFCL]$/.test(raw[i])) return raw[i]
  for (const w of raw.map(fold)) for (const [re, t] of TRADES) if (re.test(w)) return t
  return ''
}

// ── Filter ───────────────────────────────────────────────────────────────────

/** One word of a filter. Of the same kind, any of them; of different ones, all. */
export type Term = { k: 'kind'; v: Shape } | { k: 'label'; v: string } | { k: 'supplier'; /** '' is without. */ v: string } | { k: 'folder'; v: string } | { k: 'from' | 'to'; v: string } | { k: 'min' | 'max'; v: number } | { k: 'paper'; v: Kind } | { k: 'loose' | 'mine' | 'star' | 'check' | /** Without any amount. */ 'bare' | /** Only without its taxes. */ 'net' | /** Without a day. */ 'dayless' | /** No word of it can be read. */ 'mute' }
export interface Filter { text: string; terms: Term[] }
export const EMPTY: Filter = { text: '', terms: [] }
export const isEmpty = (f: Filter): boolean => !f.text.trim() && !f.terms.length
const same = (a: Term, b: Term): boolean => a.k === b.k && ('v' in a ? a.v : '') === ('v' in b ? b.v : '')
export const hasTerm = (f: Filter, t: Term): boolean => f.terms.some((x) => same(x, t))
/** There is one first day, one last, one least and one most. */
export const withTerm = (f: Filter, t: Term): Filter => (hasTerm(f, t) ? f : { ...f, terms: [...f.terms.filter((x) => !(x.k === t.k && ['from', 'to', 'min', 'max', 'folder'].includes(t.k))), t] })
export const without = (f: Filter, t: Term): Filter => ({ ...f, terms: f.terms.filter((x) => !same(x, t)) })

export const wrote = (f: Filter): string => JSON.stringify(f)
/** What was kept, if it is a filter: of a newer version of the app, what is not known of it is not made up. */
export function readFilter(s: string): Filter | null { try { const f = JSON.parse(s) as Filter; return typeof f?.text === 'string' && Array.isArray(f.terms) && f.terms.every((t) => t && typeof t.k === 'string') ? { text: f.text, terms: f.terms } : null } catch { return null } }

/** An amount as it is printed in each country, so that it is found with its points. */
const amounts = (n: number): string => { const [a, b] = Math.abs(n).toFixed(2).split('.'), g = (sep: string): string => a.replace(/\B(?=(\d{3})+$)/g, sep); return `${n.toFixed(2)} ${n.toFixed(2).replace('.', ',')} ${g('.')},${b} ${g(',')}.${b}` }
const made = new WeakMap<Item, { of: ReadonlyMap<string, string>; l: Field[] }>()
/** Everything that is known of it and is not in its text, in the order it is said where it was found. */
export function fieldsOf(i: Item, names: ReadonlyMap<string, string>): Field[] {
  const had = made.get(i); if (had?.of === names) return had.l
  const d = i.data, all: Array<[Field['in'], string]> = [['name', i.name], ['supplier', d.supplier?.v ?? ''], ['number', d.number?.v ?? ''], ['amount', [d.total, d.net].flatMap((x) => (x ? [amounts(x.v)] : [])).join(' ')], ['day', d.day ? `${d.day.v} ${d.day.v.split('-').reverse().join('/')}` : ''], ['label', i.labels.map((l) => names.get(l) ?? '').join(' ')], ['place', i.places.join(' ')], ['folder', i.from ?? ''], ['came', i.file]]
  const l = all.filter(([, t]) => t.trim()).map(([k, t]): Field => ({ in: k, r: ready(t) })); made.set(i, { of: names, l }); return l
}
let last: { q: string; w: Want[] } = { q: '', w: [] }
const wants = (q: string): Want[] => { if (last.q !== q) last = { q, w: wantsOf(q) }; return last.w }
/** Where it says what is looked for. Null: nowhere. With nothing to look for, anywhere. */
export const hitOf = (i: Item, q: string, names: ReadonlyMap<string, string>, text: Texts | null): Hit | null => seek(fieldsOf(i, names), text, wants(q))
/** Nobody has looked at it yet, or something of it could be read in two ways. */
export const toCheck = (i: Item): boolean => [i.data.supplier, i.data.number, i.data.day, i.data.total, i.data.net].some((d) => d?.doubt)

export function pass(i: Item, f: Filter, me: string, names: ReadonlyMap<string, string>, /** What it says, when it was read. */ text: Texts | null = null): boolean {
  if (f.text.trim() && !hitOf(i, f.text, names, text)) return false
  const by = new Map<string, Term[]>(); for (const t of f.terms) { const l = by.get(t.k); if (l) l.push(t); else by.set(t.k, [t]) }
  for (const l of by.values()) if (!l.some((t): boolean => {
    switch (t.k) {
      case 'kind': return i.shape === t.v
      case 'label': return i.labels.includes(t.v)
      case 'supplier': return firmKey(i.data.supplier?.v ?? '') === firmKey(t.v)
      case 'folder': return i.folder === t.v
      case 'paper': return i.data.kind === t.v
      // One without a day is in no days: it is not there, and the page says how many are.
      case 'from': return !!i.data.day && i.data.day.v >= t.v
      case 'to': return !!i.data.day && i.data.day.v <= t.v
      // By what it is with its taxes. One that only says it without them is not among them, and the page says how many are.
      case 'min': return !!i.data.total && i.data.total.v >= t.v
      case 'max': return !!i.data.total && i.data.total.v <= t.v
      case 'loose': return !i.places.length
      case 'mine': return !!me && i.by.trim() === me.trim()
      case 'star': return i.star
      case 'check': return toCheck(i)
      case 'bare': return !i.data.total && !i.data.net
      case 'net': return !i.data.total && !!i.data.net
      case 'dayless': return !i.data.day
      case 'mute': return !!i.mute
      default: return false
    }
  })) return false
  return true
}

/** What a filter by amount or by day cannot say anything of: with all the rest of the filter, how many have no amount, only one without taxes, or no day. */
export function leftOut(list: readonly Item[], f: Filter, me: string, names: ReadonlyMap<string, string>, textOf: (i: Item) => Texts | null = () => null): { bare: number; net: number; dayless: number } {
  const has = (...k: string[]): boolean => f.terms.some((t) => k.includes(t.k)), but = (...k: string[]): Filter => ({ ...f, terms: f.terms.filter((t) => !k.includes(t.k)) }), count = (g: Filter, test: (i: Item) => boolean): number => list.filter((i) => test(i) && pass(i, g, me, names, textOf(i))).length
  const amount = has('min', 'max'), noAmount = but('min', 'max'), noDay = but('from', 'to')
  return { bare: amount ? count(noAmount, (i) => !i.data.total && !i.data.net) : 0, net: amount ? count(noAmount, (i) => !i.data.total && !!i.data.net) : 0, dayless: has('from', 'to') ? count(noDay, (i) => !i.data.day) : 0 }
}

// ── Folders ──────────────────────────────────────────────────────────────────

export const WAYS = ['hand', 'supplier', 'month', 'kind', 'trade', 'place'] as const
export type Way = (typeof WAYS)[number]
/** `v` '': the ones of which it is not known. `name`: as a paper writes it; the page says the others in its language. */
export interface Group { v: string; name: string; n: number; tint: Tint | ''; sign: Sign | '' }
export function keysOf(i: Item, way: Way): string[] {
  if (way === 'hand') return [i.folder]
  if (way === 'supplier') return [firmKey(i.data.supplier?.v ?? '')]
  if (way === 'month') return [i.data.day?.v.slice(0, 7) ?? '']
  if (way === 'kind') return [i.shape]
  if (way === 'trade') return [i.trade]
  return i.places.length ? [...i.places] : ['']
}
export function groupsOf(list: readonly Item[], way: Way, order: Pick<Order, 'folders'>): Group[] {
  const n = new Map<string, number>(), names = new Map<string, Map<string, number>>()
  for (const i of list) for (const k of keysOf(i, way)) { n.set(k, (n.get(k) ?? 0) + 1); const s = way === 'supplier' ? i.data.supplier?.v : undefined; if (s) { const m = names.get(k) ?? new Map<string, number>(); m.set(s, (m.get(s) ?? 0) + 1); names.set(k, m) } }
  // As most of its papers write it, and not in capitals if one does not.
  const called = (k: string): string => [...names.get(k) ?? []].sort((a, b) => Number(a[0] === a[0].toUpperCase()) - Number(b[0] === b[0].toUpperCase()) || b[1] - a[1])[0]?.[0] ?? k
  if (way === 'hand') return [...order.folders.map((f): Group => ({ v: f.id, name: f.name, n: n.get(f.id) ?? 0, tint: f.tint, sign: f.sign })), ...(n.get('') ? [{ v: '', name: '', n: n.get('')!, tint: '' as const, sign: '' as const }] : [])]
  return [...n].map(([v, k]): Group => ({ v, name: called(v), n: k, tint: '', sign: '' })).sort((a, b) => Number(!a.v) - Number(!b.v) || (way === 'month' ? b.v.localeCompare(a.v) : a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })))
}

export const SORTS = ['came', 'day', 'name', 'supplier', 'total'] as const
export type Sort = (typeof SORTS)[number]
/** By amount: the ones with taxes, then the ones that only say it without them, and last the ones that say none. */
const rank = (i: Item): number => (i.data.total ? 0 : i.data.net ? 1 : 2)
/** What is not known goes last, whatever the order. */
export function sorted(list: readonly Item[], by: Sort): Item[] {
  const low = (a: string | undefined, b: string | undefined): number => Number(!a) - Number(!b) || (a ?? '').localeCompare(b ?? '', undefined, { numeric: true, sensitivity: 'base' }), came = (a: Item, b: Item): number => (a.added < b.added ? 1 : a.added > b.added ? -1 : 0) || low(a.name, b.name)
  return [...list].sort((a, b) => (by === 'name' ? low(a.name, b.name) : by === 'supplier' ? low(a.data.supplier?.v, b.data.supplier?.v) || low(b.data.day?.v, a.data.day?.v) : by === 'day' ? Number(!a.data.day) - Number(!b.data.day) || (b.data.day?.v ?? '').localeCompare(a.data.day?.v ?? '') : by === 'total' ? rank(a) - rank(b) || ((b.data.total ?? b.data.net)?.v ?? 0) - ((a.data.total ?? a.data.net)?.v ?? 0) : 0) || came(a, b))
}

// ── Names in order ───────────────────────────────────────────────────────────

/** "2026-05-04 Áridos Montcau A-26-00180.pdf". Null: its paper does not say enough, and it stays as it is. */
export function properName(i: Item): string | null {
  const { day, supplier, number } = i.data; if (!supplier || !(day || number)) return null
  // Without what makes it a company: it is long, and all of them have it.
  const firm = supplier.v.replace(/,? ?(S\.? ?L\.? ?U?\.?|S\.? ?A\.? ?U?\.?|SARL|SASU?|GmbH(?: & Co\.? KG)?|AG|KG|OHG|Ltd\.?|Limited|LLP|PLC|Inc\.?|LLC|S\.?r\.?l\.?|S\.?p\.?A\.?|Lda\.?|Ltda\.?)$/i, '').trim() || supplier.v, end = /\.[a-z0-9]{1,7}$/i.exec(i.file)?.[0] ?? ''
  return `${[day?.v, firm, number?.v].filter(Boolean).join(' ').replace(/[/\\:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim()}${end}`
}
/** The new names of several, each one once: two that come out the same get their number. */
export function properNames(list: readonly Item[], all: readonly Item[]): Array<{ i: Item; to: string }> {
  const ids = new Set(list.map((i) => i.id)), used = new Set(all.filter((i) => !ids.has(i.id)).map((i) => i.name.toLowerCase())), out: Array<{ i: Item; to: string }> = []
  for (const i of [...list].sort((a, b) => (a.added < b.added ? -1 : 1))) {
    const want = properName(i); if (!want) { used.add(i.name.toLowerCase()); continue }
    const dot = want.lastIndexOf('.'), at = dot > 0 ? dot : want.length; let to = want
    for (let n = 2; used.has(to.toLowerCase()); n++) to = `${want.slice(0, at)} (${n})${want.slice(at)}`
    used.add(to.toLowerCase()); if (to !== i.name) out.push({ i, to })
  }
  return out
}
