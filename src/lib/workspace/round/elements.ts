// ─── Which element is which, between two versions ────────────────────────────
// The compare engine (lib/compare) pairs the elements; this says what that
// means for somebody who has to judge a problem: the element is here, it is
// gone, or we cannot tell — and never "gone" when it only could not be found.

import { diffRevisions } from '../../compare/revision-diff'
import { CHANGE_KIND_PRIORITY, type ChangeKind, type RevisionChange, type RevisionDiff } from '../../compare/revision-types'
import type { ModelSnapshot, SnapElement } from '../../compare/types'
import { straight, turnSaid } from './turn'
import type { StoredIssue } from '../projects/model'
import { isPiece } from './parts'
import { MAX_CHANGES, type CompareFailure, type ModelComparison, type RoundChange, type RoundElement, type UnknownWhy } from './types'

/** Under this share of the elements before, two files are not versions of one model. */
export const OTHER_MODEL = 0.05
/** Under this share of GlobalIds kept, with elements lost AND won, "not found" is not "deleted". */
const FEW_IDS = 0.5

/** Not counted as elements: the frame of the model, and the holes, whose change is seen in the wall they cut. */
const FRAME = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|SPACE|FACILITY|FACILITYPART|BRIDGE|ROAD|RAILWAY|MARINEFACILITY|ZONE|OPENINGELEMENT|OPENINGSTANDARDCASE)$/i
const OPENING = /^IFCOPENING(ELEMENT|STANDARDCASE)$/i
/** Without a shape of their own: the storey is a frame, and an opening is measured in the wall it cuts. */
// A port is where two pipes meet and not a thing: with them, no model of services was ever compared whole.
const SHAPELESS = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|(FACILITY|BRIDGE|ROAD|RAILWAY|MARINE)(PART)?|MARINEFACILITY|ZONE|EXTERNALSPATIAL\w*|OPENINGELEMENT|OPENINGSTANDARDCASE|VIRTUALELEMENT|PORT|DISTRIBUTIONPORT)$/i

interface Index { by: Map<string, SnapElement>; times: Map<string, number>; byStep: Map<number, SnapElement>; noId: number; repeated: number }
function indexOf(s: ModelSnapshot): Index {
  const by = new Map<string, SnapElement>(), times = new Map<string, number>(), byStep = new Map<number, SnapElement>()
  let noId = 0, repeated = 0
  for (const e of s.elements) {
    byStep.set(e.expressId, e)
    if (!e.globalId) { noId++; continue }
    times.set(e.globalId, (times.get(e.globalId) ?? 0) + 1)
    if (!by.has(e.globalId)) by.set(e.globalId, e)
  }
  for (const n of times.values()) if (n > 1) repeated += n
  return { by, times, byStep, noId, repeated }
}

/** Where an element of the version before is now. */
export type Now = { at: 'here'; ids: string[] } | { at: 'gone' } | { at: 'unknown'; why: UnknownWhy }
/** What an element of this version was before. `either`: it had this same id, or it did not exist. */
export type Was = { at: 'was'; ids: string[] } | { at: 'added' } | { at: 'either' } | { at: 'unknown'; why: UnknownWhy }

export interface Elements {
  model: ModelComparison
  quantities: RevisionDiff['quantities'] | null
  now(g: string): Now
  was(h: string): Was
  /** How many elements have this GlobalId in each version; null without a snapshot. */
  times(g: string): { before: number | null; now: number | null }
  kindOf(id: string): ChangeKind | undefined
  /** The element behind a STEP number: those are only good inside one file. */
  byStep(side: 'before' | 'now', step: number): SnapElement | undefined
  /** Every element of a version, or nothing when it was not read. */
  all(side: 'before' | 'now'): readonly SnapElement[]
  describe(h: string | null, g: string | null, f: Pick<StoredIssue, 'c'>, own: string): RoundElement
}

/** Same box and volume, and yet another mesh. With the whole model moved the hash always changes, so the numbers are compared to their last digit. */
function meshOnly(a: SnapElement, b: SnapElement, shifted: boolean): boolean {
  const x = a.geo!, y = b.geo!
  if (x.h === y.h) return false
  if (!shifted) return true
  return Math.abs(x.v! - y.v!) > 2e-5 * Math.max(x.v!, y.v!) || [0, 1, 2].some((k) => Math.abs(x.s![k] - y.s![k]) > 3e-4)
}

/** Share of the named elements of `a` that have a namesake of the same class in `b`; null when they have no names. */
function namesakes(a: readonly SnapElement[], b: readonly SnapElement[]): number | null {
  const key = (e: SnapElement): string => `${e.ifcClass.toUpperCase()}|${e.name}`, left = new Map<string, number>()
  for (const e of b) if (e.name) left.set(key(e), (left.get(key(e)) ?? 0) + 1)
  let named = 0, hit = 0
  for (const e of a) { if (!e.name) continue; named++; const n = left.get(key(e)) ?? 0; if (n) { hit++; left.set(key(e), n - 1) } }
  return named >= a.length / 2 && named > 0 ? hit / named : null
}

export const emptyModel = (failure: CompareFailure, detail?: string, before?: ModelSnapshot | null, after?: ModelSnapshot | null): ModelComparison => ({
  failure, ...(detail ? { detail } : {}), changes: [], byKind: {}, elements: { before: before ? pieces(before.elements) : 0, after: after ? pieces(after.elements) : 0 },
  overlap: 0, guidRegenerated: false, originShift: null, notCompared: { noIdentity: 0, unreadable: Math.max(before?.unreadable ?? 0, after?.unreadable ?? 0), noGeometry: 0, meshOnly: 0 },
})

/** Stands in for the name of the only site or building when it has none. */
const ONLY = '\u0000only'
/**
 * What the engine needs to know and a round already does: it is one model, so a
 * new file name is not "every element moved to another file", and the only site
 * of each version is the same site even when it has no name and a new id. With
 * new ids an opening cannot be recognised (it has no shape), and every door in
 * one would read as changed: they are left out, and never judged. A storey with
 * another name is one change, and not one more for each thing that is in it.
 */
function asOne(before: ModelSnapshot, after: ModelSnapshot, newIds: boolean): [ModelSnapshot, ModelSnapshot] {
  const only = new Set<SnapElement>()
  for (const c of ['IFCSITE', 'IFCBUILDING']) {
    const [a, b] = [before, after].map((s) => s.elements.filter((e) => e.ifcClass.toUpperCase() === c))
    if (a.length === 1 && b.length === 1 && a[0].globalId !== b[0].globalId && !a[0].name && !b[0].name) { only.add(a[0]); only.add(b[0]) }
  }
  // An element says its storey by name: a name that two of them have does not say which one.
  const floors = (s: ModelSnapshot): SnapElement[] => s.elements.filter((e) => e.ifcClass.toUpperCase() === 'IFCBUILDINGSTOREY'), is = new Map(floors(after).flatMap((e) => (e.globalId ? [[e.globalId, e.name]] : [])))
  const was = floors(before), called = new Map(was.flatMap((e) => { const now = e.globalId ? is.get(e.globalId) : null; return e.name && now && now !== e.name && was.filter((x) => x.name === e.name).length === 1 ? [[e.name, now]] : [] }))
  const same = (s: ModelSnapshot): ModelSnapshot => ({ ...s, fileName: 'model.ifc', elements: s.elements.flatMap((e) => (newIds && OPENING.test(e.ifcClass) ? [] : only.has(e) ? [{ ...e, name: ONLY }] : s === before && called.has(e.storey ?? '') ? [{ ...e, storey: called.get(e.storey!)! }] : [e])) })
  return [same(before), same(after)]
}
const pieces = (l: readonly SnapElement[]): number => l.filter((e) => isPiece(e.ifcClass)).length
const physical = (s: ModelSnapshot): SnapElement[] => s.elements.filter((e) => !FRAME.test(e.ifcClass))

/** Metres of the longest side of the element in the middle of the list: no building is made of pieces of 2 cm, or of 1 km. */
const LIKELY = [0.02, 1000] as const
/**
 * A file in millimetres that says metres is a thousand times bigger, and every
 * check but the clashes passes as if nothing had happened. Half of the elements
 * at least three times bigger or smaller: no building grows like that. When the
 * one before was the wrong one, this one only puts it right.
 */
function scaleOf(sides: Array<[was: number, is: number]>): number | null {
  if (sides.length < 5) return null
  const middle = (l: number[]): number => l.sort((a, b) => a - b)[l.length >> 1], times = middle(sides.map(([a, b]) => b / a)), likely = (n: number): boolean => n >= LIKELY[0] && n <= LIKELY[1]
  if (times < 3 && times > 1 / 3) return null
  return !likely(middle(sides.map(([a]) => a))) && likely(middle(sides.map(([, b]) => b))) ? null : times
}

export function matchElements(o: {
  before: ModelSnapshot | null; after: ModelSnapshot | null
  /** GlobalIds with a problem in each version: proof that the element is there, with or without a snapshot. */
  failedBefore: ReadonlySet<string>; failsNow: ReadonlySet<string>
  failure: CompareFailure; detail?: string
  /** GlobalId in `before` → the one it is known to have in `after`, when versions in between say it: the rest are looked for as always. */
  known?: ReadonlyMap<string, string>
}): Elements {
  const { before, after } = o, b = before && indexOf(before), h = after && indexOf(after)
  const mine = before ? physical(before) : [], theirs = after ? physical(after) : [], kept = h ? mine.filter((e) => e.globalId && h.by.has(e.globalId)).length : 0
  // Most of the ids are not there any more: they were made again, or it is another model.
  const newIds = mine.length > 0 && kept / mine.length < FEW_IDS
  const known = new Map<string, string>(), back = new Map<string, string>()
  // Only one that is lost in one side and won in the other, and once in each: anything else is said by the ids themselves.
  if (b && h) for (const [g, x] of o.known ?? []) if (b.times.get(g) === 1 && h.times.get(x) === 1 && !h.by.has(g) && !b.by.has(x) && !back.has(x)) { known.set(g, x); back.set(x, g) }
  const as = known.size ? { ...before!, elements: before!.elements.map((e) => { const x = known.get(e.globalId ?? ''); return x ? { ...e, globalId: x } : e }) } : before
  const flat = as && after ? straight(as, after) : null, [x, y] = as && flat ? asOne(as, flat.is, newIds) : [], diff = x && y ? diffRevisions([x], [y], { inside: true, units: true, openings: true }) : null
  if (diff && known.size) for (const c of diff.changes) c.match = { ...c.match, baseGlobalIds: c.match.baseGlobalIds.map((g) => back.get(g) ?? g) }
  let model: ModelComparison, renamed = new Map<string, string>(), parts = new Map<string, string[]>()
  const wasRenamed = new Map<string, string>(), wasParts = new Map<string, string[]>(), kinds = new Map<string, ChangeKind>()
  let other = false, again = false, lostDoubt: UnknownWhy | null = null, wonDoubt: UnknownWhy | null = null

  if (diff && b && h && before && after) {
    renamed = new Map([...Object.entries(diff.renamed ?? {}), ...known])
    for (const [g, x] of renamed) wasRenamed.set(x, g)
    for (const c of diff.changes) {
      for (const id of [...c.match.headGlobalIds, ...(c.kind === 'removed' ? c.match.baseGlobalIds : [])]) kinds.set(id, c.kind)
      if (c.match.baseGlobalIds.length < 2 && c.match.headGlobalIds.length < 2) continue
      for (const g of c.match.baseGlobalIds) parts.set(g, c.match.headGlobalIds)
      for (const x of c.match.headGlobalIds) wasParts.set(x, c.match.baseGlobalIds)
    }
    let found = 0
    // One without a GlobalId can still be recognised by its shape, and then it is not lost.
    const lostNoId = diff.changes.filter((c) => c.kind === 'removed' && !c.globalId && !FRAME.test(c.ifcClass)).length
    for (const e of mine) {
      const g = e.globalId
      if (!g) continue
      if (h.by.has(g) || renamed.has(g) || parts.has(g)) found++
    }
    found += mine.filter((e) => !e.globalId).length - lostNoId
    const overlap = mine.length ? found / mine.length : theirs.length ? 0 : 1
    const lone = (k: ChangeKind): number => diff.changes.filter((c) => c.kind === k && !FRAME.test(c.ifcClass)).length, lost = lone('removed'), won = lone('added')
    const alike = overlap < OTHER_MODEL && mine.length ? namesakes(mine, theirs) : null
    // Nothing in common: the same model exported again and moved keeps its names; another model does not.
    const sameProject = !!before.projectGid && before.projectGid === after.projectGid
    other = mine.length > 0 && overlap < OTHER_MODEL && !(alike === null ? sameProject : alike >= 0.5 || (alike >= 0.2 && sameProject))
    again = !other && newIds && (found > kept || alike !== null || sameProject)
    // With new ids, one that was not found may be any of those left over on the other side. When nothing is left
    // over there, every element already is another one: it is not in the file, and that is certain.
    lostDoubt = newIds && won > 0 ? 'not-recognised' : after.unreadable > 0 ? 'no-snapshot' : null
    wonDoubt = newIds && lost > 0 ? 'not-recognised' : before.unreadable > 0 ? 'no-snapshot' : null

    if (other) { model = emptyModel('other-model', undefined, before, after); model.overlap = overlap; kinds.clear() }
    else {
      const says = (c: RevisionChange): boolean => (c.kind === 'removed' ? !lostDoubt : c.kind === 'added' ? !wonDoubt : true)
      if (lostDoubt || wonDoubt) for (const [id, k] of kinds) if ((k === 'removed' && lostDoubt) || (k === 'added' && wonDoubt)) kinds.delete(id)
      const notRecognised = { before: lostDoubt ? lost : 0, after: wonDoubt ? won : 0 }
      const byKind = Object.fromEntries(CHANGE_KIND_PRIORITY.map((k) => [k, (k === 'removed' && lostDoubt) || (k === 'added' && wonDoubt) ? 0 : diff.byKind[k]] as const).filter(([, n]) => n > 0))
      // An assembly has its shape in its parts.
      const wholes = new Set(before.elements.flatMap((e) => (e.partOf ?? []).filter((p) => p.relation === 'IFCRELAGGREGATES').map((p) => p.parentExpressId)))
      let noGeometry = 0, mesh = 0
      const otherUnit = !!before.unit && !!after.unit && Math.abs(before.unit / after.unit - 1) > 1e-6
      const sides: Array<[number, number]> = []
      for (const [g, e] of b.by) {
        const x = h.by.get(g) ?? h.by.get(renamed.get(g) ?? '')
        if (!x || SHAPELESS.test(e.ifcClass)) continue
        const measured = (y: SnapElement): boolean => !!y.geo?.s && y.geo.v != null
        if (!measured(e) || !measured(x)) { if (!(wholes.has(e.expressId) && !e.geo && !x.geo)) noGeometry++; continue }
        const long = Math.max(...e.geo!.s!), is = Math.max(...x.geo!.s!)
        if (long > 0 && is > 0) sides.push([long, is])
        const k = kinds.get(x.globalId!)
        const shaped = diff.changes.length && k && k !== 'properties_changed' && k !== 'relations_changed' && k !== 'type_changed'
        // In another length unit every mesh is written in another way, and that is no doubt.
        if (!shaped && !otherUnit && !flat?.turn && meshOnly(e, x, !!diff.originShift)) mesh++
      }
      const scale = scaleOf(sides)
      model = {
        ...(scale ? { scale } : {}), ...(before.place !== undefined && after.place !== undefined && before.place !== after.place ? { place: true as const } : {}), failure: null, changes: diff.changes.filter(says).slice(0, MAX_CHANGES).map(toChange), byKind, elements: { before: pieces(mine), after: pieces(theirs) },
        overlap, guidRegenerated: again, originShift: diff.originShift, ...(flat?.turn ? { turn: turnSaid(flat.turn) } : {}),
        notCompared: {
          noIdentity: Math.max(b.noId + b.repeated, h.noId + h.repeated), unreadable: Math.max(before.unreadable, after.unreadable), noGeometry, meshOnly: mesh,
          ...(notRecognised.before || notRecognised.after ? { notRecognised } : {}),
        },
      }
    }
  } else model = emptyModel(o.failure ?? 'unreadable', o.detail, before, after)

  // Without the model before, the ids themselves say whether they last from one export to the next.
  const shared = [...o.failedBefore].filter((g) => o.failsNow.has(g) || h?.by.has(g)).length
  const stable = o.failedBefore.size > 0 && shared / o.failedBefore.size >= FEW_IDS

  const now = (g: string): Now => {
    if (other) return { at: 'unknown', why: 'other-model' }
    if ((b?.times.get(g) ?? 0) > 1 || (h?.times.get(g) ?? 0) > 1) return { at: 'unknown', why: 'repeated-id' }
    if (h?.by.has(g) || o.failsNow.has(g)) return { at: 'here', ids: [g] }
    if (!b || !h) return { at: 'unknown', why: 'no-snapshot' }
    const x = renamed.get(g)
    if (x) return (h.times.get(x) ?? 0) > 1 ? { at: 'unknown', why: 'repeated-id' } : { at: 'here', ids: [x] }
    if (parts.has(g)) return { at: 'here', ids: parts.get(g)! }
    // Not an element the snapshot reads (a type, a port): its absence proves nothing.
    if (!b.by.has(g)) return { at: 'unknown', why: lostDoubt ?? 'no-snapshot' }
    if (again && FRAME.test(b.by.get(g)!.ifcClass)) return { at: 'unknown', why: 'not-recognised' }
    return lostDoubt ? { at: 'unknown', why: lostDoubt } : { at: 'gone' }
  }
  const was = (x: string): Was => {
    if (other) return { at: 'unknown', why: 'other-model' }
    if ((b?.times.get(x) ?? 0) > 1 || (h?.times.get(x) ?? 0) > 1) return { at: 'unknown', why: 'repeated-id' }
    if (b?.by.has(x) || o.failedBefore.has(x)) return { at: 'was', ids: [x] }
    if (!b || !h) return stable ? { at: 'either' } : { at: 'unknown', why: 'no-snapshot' }
    const g = wasRenamed.get(x)
    if (g) return { at: 'was', ids: [g] }
    if (wasParts.has(x)) return { at: 'was', ids: wasParts.get(x)! }
    if (!h.by.has(x)) return stable ? { at: 'either' } : { at: 'unknown', why: wonDoubt ?? 'no-snapshot' }
    if (again && FRAME.test(h.by.get(x)!.ifcClass)) return { at: 'unknown', why: 'not-recognised' }
    return wonDoubt ? { at: 'unknown', why: wonDoubt } : { at: 'added' }
  }

  return {
    model, quantities: other ? null : diff?.quantities ?? null, now, was,
    times: (g) => ({ before: b ? b.times.get(g) ?? 0 : null, now: h ? h.times.get(g) ?? 0 : null }),
    kindOf: (id) => kinds.get(id),
    byStep: (side, n) => (side === 'before' ? b : h)?.byStep.get(n),
    all: (side) => (side === 'before' ? before : after)?.elements ?? [],
    describe: (x, g, f, own) => {
      const e = (x ? h?.by.get(x) : undefined) ?? (g ? b?.by.get(g) : undefined)
      return { g: x ?? g ?? '', ...(x && g && x !== g ? { was: g } : {}), n: e?.name || own, c: f.c || e?.ifcClass || '', ...(e?.storey ? { storey: e.storey } : {}), ...(typeof e?.attributes?.Tag === 'string' && e.attributes.Tag ? { tag: e.attributes.Tag } : {}) }
    },
  }
}

function toChange(c: RevisionChange): RoundChange {
  const head = c.match.headGlobalIds[0] ?? '', base = c.match.baseGlobalIds[0] ?? ''
  return {
    kind: c.kind as RoundChange['kind'], kinds: c.kinds,
    el: { g: head || base, ...(head && base && head !== base ? { was: base } : {}), n: c.name === ONLY ? '' : c.name ?? '', c: c.ifcClass, ...(c.storey ? { storey: c.storey } : {}) },
    match: { method: c.match.method, confidence: c.match.confidence }, ...(c.delta ? { delta: c.delta } : {}), summary: c.summary,
  }
}
