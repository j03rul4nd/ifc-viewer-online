// ─── What each cover is made of ───────────────────────────────────────────────
// From "the changes of this version" to files, elements and colours. It only
// takes what is kept here: with nothing worked out there is no recipe, and the
// screen shows a tile instead. Nothing is made up (docs/COVERS.md, rule 2).

import type { V3 } from './camera'
import type { Source } from './client'
import { hourOf } from './keys'
import { together, MOST_MB } from './plan'
import type { Job, Mark, Painted, Placing } from './shoot'
import { printOf } from './store'
import { GROUP_COLOUR, KIND_GROUP } from '../compare/revision-view'
import type { Issue } from '../workspace/issues/model'
import type { CdeFile } from '../workspace/cde/model'
import type { CdeStore } from '../workspace/cde/store'
import { newest } from '../workspace/projects/lines'
import { plainOf } from '../workspace/round-clash/basics'
import { previous, streamOf, type Delivery, type Project } from '../workspace/projects/model'
import type { ReviewScene, ScenePart } from '../../components/workspace/sections/round/viewer/ReviewViewer'
import type { ClashRun } from '../workspace/round-clash/types'

export type CoverOf =
  | { kind: 'project'; project: Project }
  | { kind: 'version' | 'changes' | 'rules'; project: Project; delivery: Delivery }
  /** One of the clashes that a search found, with its two colours. */
  | { kind: 'clash'; project: Project }
  | { kind: 'issue'; project: Project; issue: Issue }
  /** One decision, as the review paints it: its elements, in the versions it is about, where they were when it was measured (`signs`, by version). `pair`: the two that cross. `was`: where they were in another version, seen through. */
  | { kind: 'moment'; project: Project; says: string; scene: Pick<ReviewScene, 'key' | 'parts' | 'show' | 'at'>; signs: ReadonlyMap<string, string>; pair?: readonly [Two, Two]; was?: { delivery: Delivery; ids: readonly string[] } }
  /** One model seen inside another, each one where it is now: to say whether they fit. */
  | { kind: 'fit'; project: Project; delivery: Delivery; with: Delivery }
  /** One of several versions of the same thing, looked at from the very place from which all of them are: to put side by side. `all` is the same list, in the same order, for each. With `marks`, what each one has that the first of the list does not stands out, and the rest goes quiet. */
  | { kind: 'side'; project: Project; delivery: Delivery; all: Delivery[]; marks?: Marked }
  /** With `before`, the version where it was: if it moved, both places; if it is gone, where it was. */
  | { kind: 'element'; project: Project; delivery: Delivery; guid: string; before?: Delivery }
  /** Cut from above. With `photos`, a pin where each photo that has a place was taken. */
  | { kind: 'storey'; project: Project; delivery: Delivery; name?: string; photos?: boolean }
  | { kind: 'file'; store: CdeStore; file: CdeFile }

/** What each version has different from the first of the list, by the GlobalId of each side. `sign`: two that are the same say the same. */
export interface Marked { sign: string; of: ReadonlyArray<{ d: string; of: Readonly<Record<Mark, readonly string[]>>; /** All of it is this far from the first, metres, axes of the file. */ shift?: readonly [number, number, number] | null }> }

interface Two { c: string; g: string }
export type Why = /** Its file is not in this browser. */ 'no-file' | 'nothing' | 'heavy' | 'failed' | 'cannot'
  /** The file has it, without a shape. */ | 'no-shape' | /** This version does not have it. */ 'gone' | /** From nowhere is it seen. */ 'unseen'
export interface Recipe {
  kind: string
  /** Whose is the view that a person chooses. */
  subject: string
  owners: string[]
  bytes: number
  prints: string[]
  sources: Source[]
  job: Omit<Job, 'id' | 'theme' | 'photo' | 'clip'>
  /** Names of the files that did not fit. */
  left: string[]
  /** Of a project: which version each of its models is, in the order of the job. */
  versions?: string[]
  /** If it is not in this file: where it was in the version before. */
  or?: CoverOf
}

const hex = (c: string): V3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as V3
/** What happened to a thing between two versions: the one code there is, the one of the comparison (docs/COVERS.md). `was`: where a moved thing was. */
export const CHANGED = { added: hex(GROUP_COLOUR.added), removed: hex(GROUP_COLOUR.removed), moved: hex(GROUP_COLOUR.moved), reshaped: hex(GROUP_COLOUR.reshaped), properties: hex(GROUP_COLOUR.properties), was: hex(GROUP_COLOUR.moved).map((x) => x + (1 - x) * 0.45) as V3 } as const
/** theme-allow-color: they go into the picture. What fails, the two sides of a clash, and a photo. */
export const INK = { bad: [0.86, 0.27, 0.18], a: [1, 0.69, 0], b: [0.3, 0.58, 1], pin: [0.93, 0.35, 0.13] } as const satisfies Record<string, V3>
/** What is not there any more. */
export const WAS = 0.55
const MOST_PAINTED = 6000
/** The ones that show a whole building: with the light of its project. */
const WHOLE = new Set(['project', 'model', 'side'])
const MARKS: readonly Mark[] = ['added', 'moved', 'reshaped', 'removed']
const SERVICES = /^(M|E|P|H|F|MEP|ME|PL|FP|EL|HVAC|S?ANI|FON|CLIM)/i
const SAID = /^(elec|elt$|ele$|mech|mec$|mep$|hvac|plumb|plb$|fire|sprink|clim|font|sani|instal|dren)/i

/** What is inside the walls. Its discipline says it; without one, the name of its file. */
export const isService = (d: Delivery): boolean => { const s = streamOf(d).split('~')[0]; return s ? SERVICES.test(s) : d.fileName.split(/[^\p{L}]+/u).some((w) => SAID.test(w)) }

/** Everything in red shows nothing: it is one rule, the one that the fewest fail (two or more, if there is one). In that order, because an element may have no shape. */
export function rulesOf(l: ReadonlyArray<{ r: string; g?: string | null }>): string[][] {
  const by = new Map<string, Set<string>>(); for (const x of l) if (x.g) (by.get(x.r) ?? by.set(x.r, new Set()).get(x.r)!).add(x.g)
  return [...by.values()].map((s) => [...s].slice(0, MOST_PAINTED)).sort((a, b) => Number(a.length < 2) - Number(b.length < 2) || a.length - b.length)
}

/** Only for a screen: two that say the same are the same cover. */
export function nameOf(o: CoverOf): string {
  if (o.kind === 'file') return `file:${o.file.id}`
  if (o.kind === 'project' || o.kind === 'clash') return `${o.kind}:${o.project.id}:${newest(o.project).map((d) => d.id + (d.fileId ?? '')).join()}`
  if (o.kind === 'issue') return `issue:${o.issue.guid}:${o.issue.updated}`
  if (o.kind === 'moment') return `moment:${o.scene.key}:${JSON.stringify([o.scene.at ?? 0, ...partsIn(o.scene).map((x) => [x.d, o.signs.get(x.d) ?? 0, x.color ?? 0, x.ids, x.more ?? 0]), o.was ? [o.was.delivery.id, o.was.ids] : 0])}`
  return `${o.kind}:${o.delivery.id}:${o.delivery.fileId ?? ''}${o.kind === 'element' ? `:${o.guid}:${o.before?.id ?? ''}` : o.kind === 'storey' ? `:${o.name ?? ''}:${o.photos ? 1 : 0}` : o.kind === 'fit' ? `:${o.with.id}` : o.kind === 'side' ? `:${o.all.map((d) => d.id).join()}:${o.marks?.sign ?? ''}` : ''}`
}

const file = async (d: Delivery): Promise<Source | null> => {
  if (!d.fileId || !(await (await import('../workspace/projects/store')).keptFile(d.fileId))) return null
  const id = d.fileId; return { key: d.sha256, blob: async () => (await import('../workspace/cde/store')).localCdeStore.getBlob(id) }
}
/** Where somebody put each model. With the site off nobody could. */
async function placesOf(project: Project, l: readonly Delivery[]): Promise<Map<string, Placing>> {
  const out = new Map<string, Placing>()
  try {
    const { isSiteOn } = await import('../evidence/flag'); if (!isSiteOn()) return out
    const [{ signsNow }, { placingOf }] = await Promise.all([import('../evidence/seats'), import('../evidence/positions')]), signs = await signsNow(project)
    for (const d of l) { const p = placingOf(signs.get(d.id)); if (p) out.set(d.id, p) }
  } catch { /* where their files say */ }
  return out
}
const none = (why: Why): { none: Why } => ({ none: why })

/** Some versions of a project, each one where it goes. */
async function models(project: Project, list: ReadonlyArray<{ d: Delivery; only?: string[] }>, at?: Map<string, Placing>): Promise<Pick<Recipe, 'sources' | 'prints' | 'bytes'> & { models: Job['models'] } | null> {
  const places = at ?? await placesOf(project, list.map((x) => x.d)), out = { sources: [] as Source[], prints: [] as string[], bytes: 0, models: [] as Job['models'] }
  for (const { d, only } of list) {
    const s = await file(d); if (!s) return null
    // Read only in part, it is not the one that others would find by its name.
    const key = only ? `${s.key}~${only.length}~${only[0] ?? ''}` : s.key, place = places.get(d.id)
    out.sources.push({ ...s, key, ...(only ? { only } : {}) }); out.prints.push(d.sha256); out.bytes += d.size; out.models.push({ key, ...(place ? { place } : {}) })
  }
  return out
}

export async function recipeOf(o: CoverOf): Promise<Recipe | { none: Why }> {
  if (o.kind === 'file') {
    const { file: f, store } = o; if (f.type !== 'ifc' || !/\.ifc$/i.test(f.name)) return none('cannot')
    // A version of a project says its own.
    const known = (await import('../workspace/projects/store')).loadProjects().flatMap((p) => p.deliveries).find((d) => d.fileId === f.id)?.sha256
    // Too big to be read for this: it has a picture only if somebody opened it (`keepOpened`).
    const print = known || (f.size <= MOST_MB * 1024 * 1024 ? await printOf(f.id, () => store.getBlob(f.id)) : `id:${f.id}`)
    return print ? { kind: 'model', subject: `file:${f.id}`, owners: [`file:${f.id}`], bytes: f.size, prints: [print], sources: [{ key: print, blob: () => store.getBlob(f.id) }], job: { models: [{ key: print }] }, left: [] } : none('no-file')
  }
  const { project: p } = o, owners = [`project:${p.id}`], of = (kind: string, what: string, m: NonNullable<Awaited<ReturnType<typeof models>>>, job: Omit<Recipe['job'], 'models'> = {}, left: string[] = []): Recipe => ({ kind, subject: `project:${p.id} ${what}`, owners, bytes: m.bytes, prints: m.prints, sources: m.sources, job: { models: m.models, ...(WHOLE.has(kind) ? { hour: hourOf(p.id) } : {}), ...job }, left })

  if (o.kind === 'project') {
    const all: Array<{ d: Delivery; bytes: number; services: boolean }> = []
    for (const d of newest(p)) if (await file(d)) all.push({ d, bytes: d.size, services: isService(d) })
    if (!all.length) return none(p.deliveries.length ? 'no-file' : 'nothing')
    const fit = together(all, MOST_MB * 1024 * 1024); if (!fit.in.length) return none('heavy')
    const m = await models(p, fit.in); return m ? { ...of(fit.in.length > 1 ? 'project' : 'model', '', m, {}, fit.out.map((x) => x.d.fileName)), versions: fit.in.map((x) => x.d.id) } : none('no-file')
  }
  if (o.kind === 'clash') {
    const { loadClashRun } = await import('../workspace/round-clash/store'), l = newest(p)
    let run: ClashRun | null = null
    for (const d of l) { const r = await loadClashRun(d.id); if (r?.clashes.length && (!run || r.at > run.at)) run = r }
    if (!run) return none('nothing')
    const { endsInOrder } = await import('../../components/workspace/sections/round/viewer/ends'), at = run.causes[0]?.show ?? 0, ends = endsInOrder(run, at)
    return scene(p, await seatOf(run), 'clash', { parts: ends.map((e, k) => ({ d: run!.sides[e.d].deliveryId, ids: e.g ? [e.g] : [], color: k ? INK.b : INK.a })), at: run.clashes[at].at }, of, run.clashes[at].kind === 'hard' ? blockedOf(...ends) : undefined)
  }
  if (o.kind === 'issue') {
    const i = o.issue, [{ pictureScene }, { loadClashRun }] = await Promise.all([import('../../components/workspace/sections/round/viewer/picture-scene'), import('../workspace/round-clash/store')])
    let run: ClashRun | null = null
    if (i.clash) for (const d of [i.origin?.deliveryId, ...newest(p).map((x) => x.id)]) if (d && !run?.clashes.length) run = await loadClashRun(d)
    // Said by hand, with no rule and no clash: in the version that its model has today.
    const by = i.model ?? i.elements.find((e) => e.m)?.m, hand = by === undefined ? undefined : newest(p).find((d) => streamOf(d) === by), ids = i.elements.map((e) => e.g).filter(Boolean).slice(0, 200)
    const s = pictureScene(i, run) ?? (hand && ids.length ? { parts: [{ d: hand.id, ids }], at: undefined } as Pick<NonNullable<ReturnType<typeof pictureScene>>, 'parts' | 'at'> : null); if (!s) return none('nothing')
    const [ea, eb] = i.elements
    return pairScene(p, await seatOf(run), `issue ${i.guid}`, s, of, i.clash && ea?.c && eb?.c ? [{ c: ea.c, g: ea.g }, { c: eb.c, g: eb.g }] : undefined)
  }
  // The same drawing as the one of its issue, so the one that is made here is already there for whoever gets it.
  if (o.kind === 'moment' && o.was) {
    const now = partsIn(o.scene)[0], d = now && p.deliveries.find((x) => x.id === now.d), m = d && await models(p, [{ d }, { d: o.was.delivery, only: [...o.was.ids] }], new Map()); if (!d || !m) return none('no-file')
    return of('moment', `${o.scene.key} ${d.id} ${o.was.delivery.id}`, m, { close: true, painted: [{ model: 0, guids: now.ids, color: CHANGED.moved }, { model: 1, guids: [...o.was.ids], color: CHANGED.was, alpha: WAS }] })
  }
  if (o.kind === 'moment') return pairScene(p, (d) => o.signs.get(d), `issue ${o.scene.key}`, { parts: partsIn(o.scene), at: o.scene.at }, of, o.pair)

  const { delivery: d } = o
  if (o.kind === 'fit') { if (d.size + o.with.size > MOST_MB * 1024 * 1024) return none('heavy'); const m = await models(p, [{ d: o.with }, { d }]); return m ? of('fit', `${d.id} ${o.with.id}`, m, { painted: [{ model: 1, guids: [], all: true, color: INK.b }] }) : none('no-file') }
  if (o.kind === 'side') {
    if (o.all.reduce((n, x) => n + x.size, 0) > MOST_MB * 1024 * 1024) return none('heavy')
    // Where their files say: they compete for one place, and a hand that moved the one that counts did not move the others.
    const m = await models(p, o.all.map((x) => ({ d: x })), new Map()); if (!m) return none('no-file')
    const painted = (o.marks?.of ?? []).flatMap((x): Painted[] => {
      const at = o.all.findIndex((y) => y.id === x.d); if (at < 1) return []
      // What it takes away is seen where it was, in its own picture: the pictures of the others say nothing of it.
      const [dx, dy, dz] = x.shift ?? [0, 0, 0]; let was = 0; if (x.of.removed.length && (dx || dy || dz)) { was = m.models.length; m.models.push({ key: m.models[0].key, place: { dx, dy, dz, turnDeg: 0, pivot: [0, 0] } }) }
      return MARKS.flatMap((mark) => (x.of[mark].length ? [{ model: mark === 'removed' ? was : at, guids: [...x.of[mark]], color: CHANGED[mark], of: at, mark, ...(mark === 'removed' ? { alpha: WAS } : {}) }] : []))
    })
    return of('side', `${d.id} ${o.all.map((x) => x.id).join()}`, m, { only: o.all.findIndex((x) => x.id === d.id), ...(painted.length ? { painted } : {}) })
  }
  if (o.kind === 'version') { const m = await models(p, [{ d }], new Map()); return m ? of('model', d.id, m) : none('no-file') }
  if (o.kind === 'element') {
    // Of the version before only the element is read. Where it was is seen through: it is not there any more.
    const m = (o.before ? await models(p, [{ d }, { d: o.before, only: [o.guid] }], new Map()) : null) ?? await models(p, [{ d }], new Map()); if (!m) return none('no-file')
    // What this version did to it is said by its colour, as in the comparison.
    const kind = (await (await import('../workspace/round/store')).getRound(d.id))?.model.changes.find((c) => c.el.g === o.guid)?.kind, color = kind && kind !== 'removed' ? CHANGED[KIND_GROUP[kind]] : INK.bad
    const was = m.models.length > 1, old = was || o.before ? undefined : previous(p, d.id)
    const r = of('element', `${d.id} ${o.guid}`, m, { close: true, painted: was ? [{ model: 0, guids: [o.guid], color: CHANGED.moved }, { model: 1, guids: [o.guid], color: CHANGED.was, alone: CHANGED.removed, alpha: WAS, unlike: 0 }] : [{ model: 0, guids: [o.guid], color }] })
    return old ? { ...r, or: { ...o, before: old } } : r
  }
  if (o.kind === 'storey') {
    const m = await models(p, [{ d }], new Map()); if (!m) return none('no-file')
    let at: Array<[number, number]> = [], name = o.name
    if (o.photos) {
      const [{ evidenceOf }, { whereOf }] = await Promise.all([import('../evidence/store'), import('../evidence/facts')]), floors = new Map<string, Array<[number, number]>>()
      for (const x of (await evidenceOf(p.id)).proofs) { const w = whereOf(x, null), f = x.said.filter((s) => s.what === 'storey' && !s.undone).pop(); if (w && f?.what === 'storey') floors.set(f.value, [...(floors.get(f.value) ?? []), [w.value.x, w.value.y]]) }
      const most = [...floors].sort((a, b) => b[1].length - a[1].length)[0]; if (most) { name = most[0]; at = most[1].slice(0, 24) }
    }
    return of('storey', `${d.id} ${name ?? ''}`, m, { storey: name === undefined ? {} : { name }, ...(at.length || o.photos ? { pins: { at: at.length ? at : 'middle' as const, color: INK.pin } } : {}) })
  }
  if (o.kind === 'rules') {
    const found = await (await import('../workspace/projects/store')).getFindings(d.id), rank = { error: 0, warning: 1, info: 2 }, l = (found ?? []).filter((x) => x.g && x.s !== 'info').sort((a, b) => rank[a.s] - rank[b.s]), worst = l[0]?.s
    const [guids, ...or] = rulesOf(l.filter((x) => x.s === worst)); if (!guids) return none('nothing')
    const m = await models(p, [{ d }], new Map()); return m ? of('rules', d.id, m, { painted: [{ model: 0, guids, color: INK.bad, or: or.slice(0, 12) }] }) : none('no-file')
  }
  // What a version changed: the new and the moved in it, and what is gone from the one before.
  const [{ getRound }, { markOf }] = await Promise.all([import('../workspace/round/store'), import('../workspace/round/marks')]), r = await getRound(d.id), before = r?.fromId ? p.deliveries.find((x) => x.id === r.fromId) ?? previous(p, d.id) : undefined
  if (!r || !r.model.changes.length) return none('nothing')
  // What is only another type or other data is the same on site: painted, it hid the few that are not.
  const by = (f: (k: string) => boolean): string[] => r.model.changes.filter((c) => markOf(c) && f(c.kind)).map((c) => c.el.g).filter(Boolean).slice(0, MOST_PAINTED), fresh = by((k) => k === 'added'), gone = by((k) => k === 'removed'), moved = by((k) => k === 'moved'), other = by((k) => !['added', 'removed', 'moved'].includes(k))
  if (!fresh.length && !gone.length && !moved.length && !other.length) return none('nothing')
  const m = (gone.length && before ? await models(p, [{ d }, { d: before, only: gone }], new Map()) : null) ?? await models(p, [{ d }], new Map()); if (!m) return none('no-file')
  const painted: Painted[] = [{ model: 0, guids: fresh, color: CHANGED.added }, { model: 0, guids: moved, color: CHANGED.moved }, { model: 0, guids: other, color: CHANGED.reshaped }, ...(m.models.length > 1 ? [{ model: 1, guids: gone, color: CHANGED.removed, alpha: WAS }] : [])].filter((x) => x.guids.length)
  return painted.length ? of('changes', d.id, m, { painted }) : none('nothing')
}

/** From this many pieces on, the picture is of all of them. */
const CROWD = 5, VEIL = 0.3
/** What is on show of a decision: the version before is open beside it, and it is not in the picture. */
const partsIn = (s: Pick<ReviewScene, 'parts' | 'show'>): ScenePart[] => s.parts.filter((x) => s.show.includes(x.d) && x.ids.length)
type Seat = (delivery: string) => string | undefined
const seatOf = async (run: ClashRun | null): Promise<Seat | null> => { if (!run) return null; const { signIn } = await import('../workspace/round-clash/place'); return (d) => signIn(run, d) }
type Of = (kind: string, what: string, m: NonNullable<Awaited<ReturnType<typeof models>>>, job?: Omit<Recipe['job'], 'models'>) => Recipe
/** Two that cross, or some that fail. One floor and two hundred pipes: near one of them there is only floor. All of them, and the floor seen through. */
function pairScene(p: Project, seat: Seat | null, what: string, s: { parts: ScenePart[]; at?: readonly [number, number, number] }, of: Of, pair?: readonly [Two, Two]): Promise<Recipe | { none: Why }> {
  const all = s.parts.map((x) => [...x.ids, ...(x.more ?? [])]), many = Math.max(0, ...all.map((l) => l.length)) >= CROWD
  return scene(p, seat, what, { parts: s.parts.map((x, k) => ({ d: x.d, ids: many ? all[k] : x.ids, color: x.color ? hex(x.color) : INK.bad, ...(many && all.length > 1 && all[k].length === 1 ? { alpha: VEIL } : {}) })), ...(s.at && !many ? { at: s.at } : {}) }, of, pair && !many ? blockedOf(...pair) : undefined)
}
interface Scene { parts: Array<{ d: string; ids: string[]; color: V3; alpha?: number }>; at?: readonly [number, number, number] }
/** Of two that anybody understands, the one that cannot be used: the door with a column in front. By its id. */
export const blockedOf = (a: { c: string; g: string }, b: { c: string; g: string }): string | undefined => { const k = plainOf(a.c, b.c); return k ? [a, b].find((x) => new RegExp(`^IFC${k}`, 'i').test(x.c))?.g || undefined : undefined }
async function scene(p: Project, seat: Seat | null, what: string, s: Scene, of: Of, blocked?: string): Promise<Recipe | { none: Why }> {
  const ids = [...new Set(s.parts.map((x) => x.d))], list = ids.flatMap((id) => { const d = p.deliveries.find((x) => x.id === id); return d ? [{ d }] : [] }); if (list.length !== ids.length || s.parts.every((x) => !x.ids.length)) return none('no-file')
  // Where they were when they were crossed: the point was measured there.
  let at: Map<string, Placing> | undefined
  if (seat) { const { placingOf } = await import('../evidence/positions'); at = new Map(ids.flatMap((id) => { const x = placingOf(seat(id)); return x ? [[id, x] as const] : [] })) }
  const m = await models(p, list, at); if (!m) return none('no-file')
  const parts = s.parts.filter((x) => x.ids.length), front = blocked ? parts.findIndex((x) => x.ids.includes(blocked)) : -1
  return of(what.split(' ')[0], what, m, { close: true, painted: parts.map((x) => ({ model: ids.indexOf(x.d), guids: x.ids, color: x.color, ...(x.alpha ? { alpha: x.alpha } : {}) })), ...(s.at ? { at: [s.at[0], s.at[2], -s.at[1]] as V3 } : {}), ...(front >= 0 && parts.length > 1 ? { front } : {}) })
}
