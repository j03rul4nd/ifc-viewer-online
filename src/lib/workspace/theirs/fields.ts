// ─── Their own fields ───────────────────────────────────────────────────────
// What a company writes of its things and we have no place for. A field says what
// it is; its value is a row beside the thing (`own`, one for each), so nothing
// that was saved is written again, and two people who fill two fields of one
// thing both count. Taking a field away hides it: what was written stays.
//
// The graphs read it with `countable` and `ownValue` (docs/YOURS.md).

import { valueOf, type Row } from '../../evidence/rows'
import { cell, idsOf, oneLine, type Cells, type Changes } from './store'

export type FieldKind = 'text' | 'number' | 'list' | 'yes' | 'day' | 'person' | 'company'
export const FIELD_KINDS: readonly FieldKind[] = ['text', 'number', 'list', 'yes', 'day', 'person', 'company']
export type On = 'problem' | 'task' | 'document' | 'project'
export const ONS: readonly On[] = ['problem', 'task', 'document', 'project']
/** Seen at once on each kind of thing. The rest are under "More". */
export const SEEN = 8
export const MAX_FIELDS = 40
export interface Option { id: string; name: string }
export interface Field { id: string; name: string; kind: FieldKind; unit?: string; /** Of a list. `off`: not offered any more, still said where it was written. */ options?: Array<Option & { off?: boolean }>; on: On[]; /** Only of this project. */ projectId?: string }
export type OwnValue = string | number | boolean
/** One row for each thing: its fields by id. `null`: it was emptied. */
export type OwnSaid = Record<string, OwnValue | null>

const base = (projectId?: string): string => (projectId ? `p/${projectId}/field/` : 'field/')
function read(c: Cells, projectId?: string, all = false): Field[] {
  const b = base(projectId)
  return idsOf(c, b).flatMap((id): Array<Field & { n: number }> => {
    const name = oneLine(cell(c, `${b}${id}/name`)), kind = cell<FieldKind>(c, `${b}${id}/kind`), on = cell<On[]>(c, `${b}${id}/on`)
    if (!name || !kind || !FIELD_KINDS.includes(kind) || (!all && cell(c, `${b}${id}/off`))) return []
    const unit = kind === 'number' ? oneLine(cell(c, `${b}${id}/unit`), 12) : ''
    const options = kind === 'list' ? idsOf(c, `${b}${id}/opt/`).flatMap((o) => { const v = cell<{ name?: string; n?: number; off?: boolean }>(c, `${b}${id}/opt/${o}`), nm = oneLine(v?.name); return nm ? [{ id: o, name: nm, n: v?.n ?? 0, ...(v?.off ? { off: true } : {}) }] : [] }).sort((x, y) => x.n - y.n).map(({ n: _, ...o }) => o) : undefined
    return [{ id, name, kind, ...(unit ? { unit } : {}), ...(options ? { options } : {}), on: Array.isArray(on) ? ONS.filter((x) => on.includes(x)) : ['problem'], n: Number(cell(c, `${b}${id}/n`) ?? 0), ...(projectId ? { projectId } : {}) }]
  }).sort((x, y) => x.n - y.n || (x.id < y.id ? -1 : 1)).map(({ n: _, ...f }) => f).slice(0, MAX_FIELDS)
}
/** The fields of a project: the ones of the company it did not put away, and its own. Without a project, the company's. */
export const fieldsOf = (c: Cells, projectId?: string): Field[] => (projectId ? [...read(c).filter((f) => !cell(c, `p/${projectId}/hide/${f.id}`)), ...read(c, projectId)] : read(c))
/** Also the ones put away: to bring them back, and to read an old value. */
export const everyField = (c: Cells, projectId?: string): Field[] => [...read(c, undefined, true), ...(projectId ? read(c, projectId, true) : [])]
/** Of the company and of every project: what a list of all of them can be asked. */
export const allFields = (c: Cells): Field[] => [...read(c), ...[...new Set(Object.keys(c).flatMap((k) => /^p\/([^/]+)\/field\//.exec(k)?.[1] ?? []))].flatMap((p) => read(c, p))]
export const isAway = (c: Cells, f: Field): boolean => !!cell(c, `${base(f.projectId)}${f.id}/off`)

export function sayField(c: Cells, f: Field, n?: number): Changes {
  const b = `${base(f.projectId)}${f.id}/`, out: Changes = {}
  const set = (k: string, v: unknown): void => { if (JSON.stringify(cell(c, b + k) ?? null) !== JSON.stringify(v ?? null)) out[b + k] = v ?? null }
  set('name', oneLine(f.name)); set('kind', f.kind); set('on', f.on); set('unit', f.unit ? oneLine(f.unit, 12) : null); if (n !== undefined) set('n', n); set('off', null)
  if (f.kind === 'list') {
    const keep = new Set(f.options?.map((o) => o.id))
    f.options?.forEach((o, k) => set(`opt/${o.id}`, { name: oneLine(o.name), n: k, ...(o.off ? { off: true } : {}) }))
    for (const id of idsOf(c, `${b}opt/`)) if (!keep.has(id)) { const had = cell<object>(c, `${b}opt/${id}`); if (had) set(`opt/${id}`, { ...had, off: true }) }
  }
  return out
}
export const putAway = (f: Field, off = true): Changes => ({ [`${base(f.projectId)}${f.id}/off`]: off || null })

// ── What is written in them ─────────────────────────────────────────────────
export const ownRow = (thing: string): string => `m:${thing.replace(/\|/g, ' ')}`
export const paperThing = (id: string): string => `a-${id}`, projectThing = (id: string): string => `p-${id}`
export type Owned = ReadonlyMap<string, OwnSaid>
export const NONE_OWN: Owned = new Map()
export function ownedIn(rows: readonly Row[]): Map<string, OwnSaid> {
  const out = new Map<string, OwnSaid>()
  for (const r of rows) if (r.kind === 'own') { const v = valueOf(r as Row<'own'>); if (v) out.set(r.id.replace(/^m:/, ''), v as OwnSaid) }
  return out
}
const DAY = /^\d{4}-\d{2}-\d{2}$/
/** What was typed, as it is kept. `undefined`: it is not one of those. '' empties it. */
export function typed(f: Field, text: string, lang = 'en'): OwnValue | null | undefined {
  const s = text.trim(); if (!s) return null
  if (f.kind === 'number') {
    // 1.234,5 and 1,234.5 are both read. 1.234 is what it is where it is written: more than a thousand in Spanish, one and a bit in English.
    const flat = s.replace(/[\s\u00a0'’]/g, ''), comma = (1.5).toLocaleString(lang).includes(','), n = Number(comma && /^-?\d{1,3}(\.\d{3})+$/.test(flat) ? flat.replace(/\./g, '') : !comma && /^-?\d{1,3}(,\d{3})+$/.test(flat) ? flat.replace(/,/g, '') : /,\d*$/.test(flat) && !/,.*,/.test(flat) ? flat.replace(/\./g, '').replace(',', '.') : flat.replace(/,/g, ''))
    return Number.isFinite(n) ? n : undefined
  }
  if (f.kind === 'day') return DAY.test(s) && !Number.isNaN(Date.parse(s)) ? s : undefined
  if (f.kind === 'yes') return s === 'yes' ? true : s === 'no' ? false : undefined
  if (f.kind === 'list') return f.options?.some((o) => o.id === s) ? s : undefined
  return oneLine(s, 200)
}
/** What it says, or null when it is empty or was written when the field was another kind. */
export function ownValue(owned: Owned, f: Field, thing: string): OwnValue | null {
  const v = owned.get(thing)?.[f.id]
  if (v === undefined || v === null || v === '') return null
  if (f.kind === 'number') return typeof v === 'number' && Number.isFinite(v) ? v : null
  if (f.kind === 'yes') return typeof v === 'boolean' ? v : null
  if (f.kind === 'list') return typeof v === 'string' && f.options?.some((o) => o.id === v) ? v : null
  if (f.kind === 'day') return typeof v === 'string' && DAY.test(v) ? v : null
  return typeof v === 'string' ? v : null
}
/** As it is read. `yes`: the two words, in the language of the screen. */
export function ownText(f: Field, v: OwnValue | null, lang: string, yes: readonly [string, string]): string {
  if (v === null) return ''
  if (f.kind === 'number') return `${(v as number).toLocaleString(lang, { maximumFractionDigits: 6 })}${f.unit ? ` ${f.unit}` : ''}`
  if (f.kind === 'yes') return v ? yes[0] : yes[1]
  if (f.kind === 'list') return f.options?.find((o) => o.id === v)?.name ?? ''
  if (f.kind === 'day') return new Date(`${v as string}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' })
  return v as string
}

// ── For the graphs ──────────────────────────────────────────────────────────
/** A field as something to count, to add or to split by. `group`: each value is a part of the whole. `sum`: it adds up. */
export interface Countable { key: string; name: string; kind: FieldKind; use: 'group' | 'sum' | 'day'; unit?: string; on: On[]; options?: Option[] }
export const countable = (c: Cells, projectId?: string): Countable[] => fieldsOf(c, projectId).map((f) => ({ key: `field:${f.id}`, name: f.name, kind: f.kind, use: f.kind === 'number' ? 'sum' : f.kind === 'day' ? 'day' : 'group', ...(f.unit ? { unit: f.unit } : {}), on: f.on, ...(f.options ? { options: f.options.map(({ id, name }) => ({ id, name })) } : {}) }))

/** What nobody has filled for a while, to be said and not taken away. */
export function idle(fields: readonly Field[], rows: readonly Row[], now: number, days = 60): Field[] {
  const last = new Map<string, number>()
  for (const r of rows) if (r.kind === 'own') for (const l of r.said) if (!l.undone) for (const k of Object.keys(l.set)) last.set(k, Math.max(last.get(k) ?? 0, Date.parse(l.at)))
  return fields.filter((f) => now - (last.get(f.id) ?? 0) > days * 86_400_000)
}
