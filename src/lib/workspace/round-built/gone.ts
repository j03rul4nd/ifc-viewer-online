// ─── What was said on a version that is deleted ──────────────────────────────
// "Built, says Marta" is of a wall of v1. Without v1 nobody knows which wall of v2
// it is when v2 drew it again, and what somebody saw became "nobody has said".
// Before a version goes, what is needed to go on is written beside what was said:
// what each piece is called in the version next to it and, if that one changes it,
// how it was. Only of the pieces that somebody spoke of. Nothing said is rewritten.

import type { GeoFingerprint, ModelSnapshot, SnapElement } from '../../compare/types'
import { placesOf, tellRows, valueOf, type Row, type Telling } from '../../evidence/rows'
import { previous, streamOf, type Delivery, type Project } from '../projects/model'
import { matchElements } from '../round/elements'
import { modelOf } from '../round/prepare'
import { builtLines } from './said'

/** A piece as it was in the deleted version, where `to` would have it. `x`: what it is called there; null, it is not there. */
export interface Old { g: string; x: string | null; n: string; c: string; pt?: string | null; t?: string | null; floor?: string | null; geo?: GeoFingerprint | null; /** The whole that it is part of. */ up?: string }
export interface GoneSaid {
  d: string; s: string; label: string
  /** The version next to it in its line. Null: there was none, or one of the two could not be read. */
  to: string | null
  /** `to` is the one before it, and not the one after. */
  back?: true
  /** Metres that the whole model moved from this one to `to`, IFC axes: only to be told, it is already put into `old`. */
  shift?: [number, number, number]
  /** `to` has all of it turned: which piece is which is known, and not how each one was. */
  turned?: true
  /** With the same identifier, and as it was. */
  same: string[]
  /** As it was, with another identifier: this one, and the one of `to`. */
  as: Array<[string, string]>
  /** The ones that `to` changes or does not have. */
  old: Old[]
  /** Nobody could recognise them in `to`: what they were called. */
  lost: Array<{ g: string; n: string; c: string }>
}

export function goneIn(rows: readonly Row[]): Map<string, GoneSaid> {
  const out = new Map<string, GoneSaid>()
  for (const r of rows) {
    if (r.kind !== 'gone') continue
    const v = valueOf(r as Row<'gone'>)
    if (v && typeof v.d === 'string' && typeof v.s === 'string' && [v.same, v.as, v.old, v.lost].every(Array.isArray)) out.set(v.d, { label: '', to: null, ...v } as GoneSaid)
  }
  return out
}

type Three = [number, number, number]
const WHOLE = 'IFCRELAGGREGATES', CHANGED = new Set(['moved', 'reshaped', 'type_changed'])
const upOf = (e: SnapElement, by: ReadonlyMap<number, SnapElement>): string | undefined => by.get(e.partOf?.find((p) => p.relation === WHOLE)?.parentExpressId ?? NaN)?.globalId ?? undefined

/** What these pieces of `before` are in `after`. Null: they are not two versions of one model. */
export function carry(before: ModelSnapshot, after: ModelSnapshot, ids: readonly string[]): Pick<GoneSaid, 'shift' | 'turned' | 'same' | 'as' | 'old' | 'lost'> | null {
  const els = matchElements({ before, after, failedBefore: new Set(), failsNow: new Set(), failure: null }); if (els.model.failure) return null
  const by = new Map(before.elements.flatMap((e) => (e.globalId ? [[e.globalId, e] as const] : []))), step = new Map(before.elements.map((e) => [e.expressId, e])), turned = !!els.model.turn
  // Said in the axes of the file, and kept in the ones of the 3D.
  const [dx, dy, dz] = els.model.originShift ?? [0, 0, 0], by3 = ([a, b, c]: Three): Three => [a + dx, b + dz, c - dy], moved = (o: GeoFingerprint): GeoFingerprint => ({ ...o, c: by3(o.c), ...(o.m ? { m: by3(o.m) } : {}) })
  const same: string[] = [], as: GoneSaid['as'] = [], old: Old[] = [], lost: GoneSaid['lost'] = []
  for (const g of new Set(ids)) {
    const e = by.get(g); if (!e) { lost.push({ g, n: '', c: '' }); continue }
    const at = els.now(g), x = at.at === 'here' ? at.ids[0] : null
    if (at.at === 'unknown') lost.push({ g, n: e.name ?? '', c: e.ifcClass })
    // With all of it turned, how each one was cannot be put beside how it is now.
    else if (x === null || (!turned && CHANGED.has(els.kindOf(x) ?? ''))) { const up = upOf(e, step); old.push({ g, x, n: e.name ?? '', c: e.ifcClass, ...(e.predefinedType ? { pt: e.predefinedType } : {}), ...(e.typeName ? { t: e.typeName } : {}), ...(e.storey ? { floor: e.storey } : {}), ...(e.geo ? { geo: moved(e.geo) } : {}), ...(up ? { up } : {}) }) }
    else if (x === g) same.push(g)
    else as.push([g, x])
  }
  return { ...(els.model.originShift ? { shift: els.model.originShift } : {}), ...(turned ? { turned: true as const } : {}), same, as, old, lost }
}

/**
 * The deleted version, as far as it matters: the one next to it, with the pieces
 * that were spoken of as they were. `twins`: two that became one there.
 */
export function asItWas(to: ModelSnapshot, v: GoneSaid): { s: ModelSnapshot; known: Map<string, string>; twins: Map<string, string> } {
  const by = new Map(to.elements.flatMap((e) => (e.globalId ? [[e.globalId, e] as const] : []))), put = new Map<string, SnapElement>(), more: SnapElement[] = [], known = new Map<string, string>(), twins = new Map<string, string>()
  /** False: another one is already in its place. */
  const place = (g: string, x: string, how: Partial<SnapElement>): void => {
    const e = by.get(x), had = put.get(x); if (!e) return
    if (had) { twins.set(g, had.globalId!); return }
    put.set(x, { ...e, ...how, globalId: g }); if (g !== x) known.set(g, x)
  }
  for (const [g, x] of v.as) place(g, x, {})
  // Not -1: that is "part of nothing" for who puts the parts with their whole.
  let next = to.elements.reduce((n, e) => Math.min(n, e.expressId), -1) - 1; const made = new Map<string, SnapElement>()
  for (const o of v.old) {
    const how: Partial<SnapElement> = { name: o.n || null, ifcClass: o.c, predefinedType: o.pt ?? null, typeName: o.t ?? null, geo: o.geo ?? null }
    if (o.x !== null) { place(o.g, o.x, how); continue }
    const e: SnapElement = { attributes: {}, psets: {}, ...how, ifcClass: o.c, expressId: next--, globalId: o.g, storey: o.floor ?? null }; made.set(o.g, e); more.push(e)
  }
  const elements = [...to.elements.map((e) => put.get(e.globalId ?? '') ?? e), ...more], whole = new Map(elements.map((e) => [e.globalId, e]))
  for (const o of v.old) { const e = made.get(o.g), up = o.up && whole.get(o.up); if (e && up) e.partOf = [{ relation: WHOLE, parentClass: up.ifcClass, parentExpressId: up.expressId }] }
  return { s: { ...to, elements }, known, twins }
}

const plus = (a: GoneSaid['shift'], b: GoneSaid['shift']): GoneSaid['shift'] => (a && b ? [a[0] + b[0], a[1] + b[1], a[2] + b[2]] : a ?? b)
/** What is said of the version that goes away, and of the ones that had it as their neighbour. Pure. */
export function leaving(p: Project, d: Delivery, rows: readonly Row[], is: ModelSnapshot | null, to: Delivery | null, there: ModelSnapshot | null): GoneSaid[] {
  const lines = builtLines(rows), back = to && previous(p, to.id)?.id !== d.id ? { back: true as const } : {}, none = { same: [], as: [], old: [], lost: [] }
  const own = [...new Set(lines.flatMap((l) => (l.d === d.id ? l.ids : [])))], out: GoneSaid[] = []
  const say = (v: Pick<GoneSaid, 'd' | 's' | 'label'>, before: ModelSnapshot | null, ids: readonly string[], had?: GoneSaid): void => {
    const c = before && there && to ? carry(before, there, ids) : null
    if (c) { const shift = plus(had?.shift, c.shift), lost = [...(had?.lost ?? []), ...c.lost]; out.push({ ...v, to: to!.id, ...back, ...c, lost, ...(shift ? { shift } : {}), ...(had?.turned || c.turned ? { turned: true } : {}) }); return }
    const by = new Map(before?.elements.map((e) => [e.globalId, e])), names = ids.map((g) => ({ g, n: by.get(g)?.name ?? '', c: by.get(g)?.ifcClass ?? '' }))
    out.push({ ...v, to: null, ...none, lost: [...(had?.lost ?? []), ...names] })
  }
  if (own.length) say({ d: d.id, s: streamOf(d), label: d.label }, is, own)
  for (const v of goneIn(rows).values()) if (v.to === d.id) {
    const w = is && asItWas(is, v), ids = [...v.same, ...v.as.map(([g]) => g), ...v.old.map((o) => o.g)].filter((g) => !w?.twins.has(g))
    say(v, w?.s ?? null, ids, { ...v, lost: [...v.lost, ...[...(w?.twins.keys() ?? [])].map((g) => ({ g, n: '', c: '' }))] })
  }
  return out
}

/** To be called before a version is deleted. False: it could not be written, and deleting it would lose what was said. */
export async function keepBuilt(p: Project, d: Delivery): Promise<boolean> {
  const { rows, ok } = await placesOf(p.id); if (!ok) return false
  if (!builtLines(rows).some((l) => l.d === d.id) && ![...goneIn(rows).values()].some((v) => v.to === d.id)) return true
  const to = p.deliveries.find((x) => streamOf(x) === streamOf(d) && previous(p, x.id)?.id === d.id) ?? previous(p, d.id) ?? null, read = (x: Delivery | null): Promise<ModelSnapshot | null> => (x ? modelOf(x, undefined).then((r) => r.snapshot, () => null) : Promise.resolve(null))
  const is = await read(d), there = await read(to)
  return (await tellRows(p.id, '', 'deduced', leaving(p, d, rows, is, to, there).map((v): Telling<'gone'> => ({ id: `gv:${v.d}`, kind: 'gone', set: v })))) !== null
}
