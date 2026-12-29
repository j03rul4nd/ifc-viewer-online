// ─── Looking for a paper, and folders that make themselves ───────────────────
// Pure. A filter is a list of words that can be taken off one by one; a way of
// ordering moves nothing: it is only by what the papers are looked at.

import { fold } from '../../../components/workspace/search/fuzzy'
import { firmKey } from './note-words'
import type { Found, NoteRead } from './note'
import type { NoteSaid, Order, Sign, Tint } from './order'
import { shapeOf, type Shape } from './face'

export interface Datum<T> { v: T; /** Said by a person, or read in the paper. */ by: 'person' | 'paper'; /** Read in the paper, and it could be another. */ doubt?: true; /** Where it was read; also of one that a person said over it. */ from?: Found<unknown> }
export interface Data { supplier?: Datum<string>; number?: Datum<string>; day?: Datum<string>; total?: Datum<number>; money: string }
/** What a person said goes over what was read; emptied by a person, it is empty. */
export function dataOf(said: Partial<NoteSaid>, read: NoteRead | null): Data {
  const one = <T extends string | number>(mine: T | null | undefined, found: Found<T> | undefined): { v?: Datum<T> } => (mine !== undefined ? (mine === '' || mine === null ? {} : { v: { v: mine, by: 'person', ...(found ? { from: found } : {}) } }) : found ? { v: { v: found.v, by: 'paper', from: found, ...(found.sure ? {} : { doubt: true as const }) } } : {})
  const s = one(said.supplier, read?.supplier).v, n = one(said.number, read?.number).v, d = one(said.day, read?.day).v, t = one<number>(said.total, read?.total).v
  return { ...(s ? { supplier: s } : {}), ...(n ? { number: n } : {}), ...(d ? { day: d } : {}), ...(t ? { total: t } : {}), money: said.money ?? read?.total?.money ?? '' }
}

export interface Item {
  id: string; /** As it is called here. */ name: string; file: string; from?: string; added: string; by: string; bytes: number
  shape: Shape; data: Data; folder: string; labels: readonly string[]; pin: string; tint: Tint | ''; sign: Sign | ''; star: boolean
  /** What it is on, as it is said. */ places: readonly string[]; /** There is a newer one. */ old: boolean; /** The words of its name say it. */ trade: string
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
export type Term = { k: 'kind'; v: Shape } | { k: 'label'; v: string } | { k: 'supplier'; /** '' is without. */ v: string } | { k: 'folder'; v: string } | { k: 'from' | 'to'; v: string } | { k: 'min' | 'max'; v: number } | { k: 'loose' | 'mine' | 'star' | 'check' }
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

/** How an amount can be looked for: as it is written with a comma or with a point. */
const amounts = (n: number): string => `${n.toFixed(2)} ${n.toFixed(2).replace('.', ',')}`
const haystack = (i: Item, names: ReadonlyMap<string, string>): string => fold([i.name, i.file, i.from ?? '', i.data.supplier?.v ?? '', i.data.number?.v ?? '', i.data.day?.v ?? '', i.data.day ? i.data.day.v.split('-').reverse().join('/') : '', i.data.total ? amounts(i.data.total.v) : '', ...i.places, ...i.labels.map((l) => names.get(l) ?? '')].join(' '))
/** Nobody has looked at it yet, or something of it could be read in two ways. */
const toCheck = (i: Item): boolean => [i.data.supplier, i.data.number, i.data.day, i.data.total].some((d) => d?.doubt)

export function pass(i: Item, f: Filter, me: string, names: ReadonlyMap<string, string>): boolean {
  const words = fold(f.text).split(/\s+/).filter(Boolean); if (words.length) { const h = haystack(i, names); if (!words.every((w) => h.includes(w))) return false }
  const by = new Map<string, Term[]>(); for (const t of f.terms) { const l = by.get(t.k); if (l) l.push(t); else by.set(t.k, [t]) }
  for (const l of by.values()) if (!l.some((t): boolean => {
    switch (t.k) {
      case 'kind': return i.shape === t.v
      case 'label': return i.labels.includes(t.v)
      case 'supplier': return firmKey(i.data.supplier?.v ?? '') === firmKey(t.v)
      case 'folder': return i.folder === t.v
      // One without a day is in no days: it is not there, and the page says how many are.
      case 'from': return !!i.data.day && i.data.day.v >= t.v
      case 'to': return !!i.data.day && i.data.day.v <= t.v
      case 'min': return !!i.data.total && i.data.total.v >= t.v
      case 'max': return !!i.data.total && i.data.total.v <= t.v
      case 'loose': return !i.places.length
      case 'mine': return !!me && i.by.trim() === me.trim()
      case 'star': return i.star
      case 'check': return toCheck(i)
      default: return false
    }
  })) return false
  return true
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
/** What is not known goes last, whatever the order. */
export function sorted(list: readonly Item[], by: Sort): Item[] {
  const low = (a: string | undefined, b: string | undefined): number => Number(!a) - Number(!b) || (a ?? '').localeCompare(b ?? '', undefined, { numeric: true, sensitivity: 'base' }), came = (a: Item, b: Item): number => (a.added < b.added ? 1 : a.added > b.added ? -1 : 0) || low(a.name, b.name)
  return [...list].sort((a, b) => (by === 'name' ? low(a.name, b.name) : by === 'supplier' ? low(a.data.supplier?.v, b.data.supplier?.v) || low(b.data.day?.v, a.data.day?.v) : by === 'day' ? Number(!a.data.day) - Number(!b.data.day) || (b.data.day?.v ?? '').localeCompare(a.data.day?.v ?? '') : by === 'total' ? Number(!a.data.total) - Number(!b.data.total) || (b.data.total?.v ?? 0) - (a.data.total?.v ?? 0) : 0) || came(a, b))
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
