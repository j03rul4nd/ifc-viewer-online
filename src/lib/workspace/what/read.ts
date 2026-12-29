// ─── What the file says of something ──────────────────────────────────────────
// From the light copy that is kept of every version (../round/store): no model is
// opened, and it works with no network. Nothing is filled in here: what is not
// written comes back as not written.

import type { ModelSnapshot, SnapElement } from '../../compare/types'
import type { CdeFile, CdeFolder, CdeState } from '../cde/model'
import type { Delivery } from '../projects/model'

export type Value = string | number | boolean | null
export interface Row { name: string; value: Value }
export interface ElementRead {
  is: 'here'
  /** Its name and its kind, for a mention that only knew its code. */
  name: string | null; kind: string
  /** Several elements of the file have its identifier: nobody can say which of them it is. */
  twins: number
  type: string | null
  materials: string[]
  classes: string[]
  storey: string | null
  tag: string | null
  /** Metres, of the box around it: on the plan, the long side first, and its height. */
  size: { plan: { long: number; short: number } | null; tall: number } | null
  groups: Array<{ set: string; rows: Row[] }>
  count: number
}
/** `none`: this browser does not keep the copy of that version. `gone`: it does, and the element is not in it. */
export type ReadOf = ElementRead | { is: 'none' } | { is: 'gone' }

let kept: { id: string; got: Promise<ModelSnapshot | null> } | null = null, timer: ReturnType<typeof setTimeout> | undefined
/** One at a time, and a minute after the last question it goes: of a hospital it is many megabytes. */
export function copyOf(id: string): Promise<ModelSnapshot | null> {
  // One that is not there may come: it is not remembered.
  if (kept?.id !== id) kept = { id, got: import('../round/store').then((s) => s.getSnapshot(id)).catch(() => null).then((s) => { if (!s && kept?.id === id) kept = null; return s }) }
  clearTimeout(timer); timer = setTimeout(() => { kept = null }, 60_000)
  return kept.got
}
export const forgetCopies = (): void => { kept = null; clearTimeout(timer) }

const empty = (v: Value | undefined): boolean => v === null || v === undefined || (typeof v === 'string' && !v.trim())
const said = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : null)

export function readFrom(s: ModelSnapshot, g: string): ReadOf {
  const all = s.elements.filter((e) => e.globalId === g), e = all[0]
  if (!e) return { is: 'gone' }
  const groups = Object.entries(e.psets ?? {}).map(([set, o]) => ({ set, rows: Object.entries(o).map(([name, value]) => ({ name, value: empty(value) ? null : value })) })).filter((x) => x.rows.length).sort((a, b) => a.set.localeCompare(b.set))
  // The y of a mesh goes up. Of one that stands at an angle, the box is not what it measures: only its height is said.
  const b = e.geo?.s, x = e.geo?.x, straight = !x || Math.min(Math.abs(x[0]), Math.abs(x[2])) < 0.02 * Math.max(Math.abs(x[0]), Math.abs(x[2]), 1e-9) || Math.abs(x[1]) > 0.98
  const size = b && b.some((v) => v > 0) ? { plan: straight ? { long: Math.max(b[0], b[2]), short: Math.min(b[0], b[2]) } : null, tall: b[1] } : null
  return {
    is: 'here', name: said(e.name), kind: e.ifcClass, twins: all.length - 1, type: said(e.typeName) ?? said(e.attributes?.ObjectType), materials: [...new Set((e.materials ?? []).filter((m) => m?.trim()))], classes: classesOf(e), storey: said(e.storey), tag: said(e.attributes?.Tag), size, groups, count: groups.reduce((n, x) => n + x.rows.length, 0),
  }
}
function classesOf(e: SnapElement): string[] {
  const l = (e.classifications ?? []) as ReadonlyArray<{ system?: string | null; value?: string | null }>
  return [...new Set(l.flatMap((c) => (c.value ? [[c.value, c.system].filter(Boolean).join(' · ')] : [])))]
}
export async function readElement(deliveryId: string, g: string): Promise<ReadOf> { const s = await copyOf(deliveryId); return s ? readFrom(s, g) : { is: 'none' } }

/** The names that are not in a group of properties, and where they are. */
const OWN: Record<string, (e: SnapElement) => Value> = {
  name: (e) => said(e.name), tag: (e) => said(e.attributes?.Tag), description: (e) => said(e.attributes?.Description), longname: (e) => said(e.attributes?.LongName), objecttype: (e) => said(e.attributes?.ObjectType),
  type: (e) => said(e.typeName), typename: (e) => said(e.typeName), predefinedtype: (e) => said(e.predefinedType), globalid: (e) => e.globalId ?? null,
  material: (e) => (e.materials ?? []).filter((m) => m?.trim()).join(', ') || null, storey: (e) => said(e.storey), classification: (e) => classesOf(e).join(', ') || null,
}
export interface DataRead {
  is: 'here'
  /** In this element. `missing`: the file does not have that datum for it; `empty`: it has it, with nothing written. */
  here: { state: 'value'; value: Exclude<Value, null>; set?: string } | { state: 'empty'; set?: string } | { state: 'missing' }
  /** Of the other ones of its class, the most usual values. */
  others: { n: number; top: Array<{ value: Exclude<Value, null>; n: number }>; /** With nothing written, or without it. */ without: number }
}
function valueIn(e: SnapElement, name: string, set?: string): DataRead['here'] {
  const k = name.toLowerCase(), own = !set ? OWN[k] : undefined
  if (own) { const v = own(e); return v === null ? { state: 'empty' } : { state: 'value', value: v } }
  let bare: DataRead['here'] = { state: 'missing' }
  for (const [s, o] of Object.entries(e.psets ?? {})) {
    if (set && s.toLowerCase() !== set.toLowerCase()) continue
    for (const [p, v] of Object.entries(o)) if (p.toLowerCase() === k) { if (!empty(v)) return { state: 'value', value: v as Exclude<Value, null>, set: s }; bare = { state: 'empty', set: s } }
  }
  return bare
}
export function dataFrom(s: ModelSnapshot, g: string, name: string, set?: string): DataRead | { is: 'gone' } {
  const e = s.elements.find((x) => x.globalId === g); if (!e) return { is: 'gone' }
  const by = new Map<string, { value: Exclude<Value, null>; n: number }>(); let n = 0, without = 0
  for (const x of s.elements) {
    if (x === e || x.ifcClass !== e.ifcClass) continue
    n++; const v = valueIn(x, name, set)
    if (v.state !== 'value') { without++; continue }
    const k = `${typeof v.value}|${v.value}`, had = by.get(k); if (had) had.n++; else by.set(k, { value: v.value, n: 1 })
  }
  return { is: 'here', here: valueIn(e, name, set), others: { n, without, top: [...by.values()].sort((a, b) => b.n - a.n) } }
}
export async function readData(deliveryId: string, g: string, name: string, set?: string): Promise<DataRead | { is: 'none' } | { is: 'gone' }> { const s = await copyOf(deliveryId); return s ? dataFrom(s, g, name, set) : { is: 'none' } }

// ── Where it is ───────────────────────────────────────────────────────────────

export interface Place { file: CdeFile | null; /** From the first folder to the one that holds it. */ folders: CdeFolder[] }
export async function whereIs(d: Pick<Delivery, 'fileId'>): Promise<Place> {
  if (!d.fileId) return { file: null, folders: [] }
  const s = await filesNow(), f = s?.nodes[d.fileId]
  return f?.kind === 'file' ? { file: f, folders: await foldersOf(s!, f.parent) } : { file: null, folders: [] }
}
export async function filesNow(): Promise<CdeState | null> { const { localCdeStore } = await import('../cde/store'); return localCdeStore.load().catch(() => null) }
export async function foldersOf(s: CdeState, parent: string | null): Promise<CdeFolder[]> { const { pathTo } = await import('../cde/model'); return pathTo(s, parent) }
