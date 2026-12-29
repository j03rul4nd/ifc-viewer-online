// What the 3D shows of each decision. Pure.

import type { CoverOf } from '../../../../../lib/covers/recipes'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { streamOf } from '../../../../../lib/workspace/projects/model'
import { endsOf } from '../../../../../lib/workspace/round-clash/pairs'
import type { BuiltChange } from '../../../../../lib/workspace/round-built/changed'
import { signIn } from '../../../../../lib/workspace/round-clash/place'
import { CLASH_COLORS, FIXED_COLOR } from '../viewer/colors'
import { endsInOrder, inOrder, restOf } from '../viewer/ends'
import type { ReviewScene, ScenePart } from '../viewer/ReviewViewer'

/** More painted at once says nothing: the first ones are the clearest. */
const MOST = 400
/** Painting the building, or a storey, paints everything that is in it, and hides the wall that was the point. */
const HOLDS = new Set(['ifcproject', 'ifcsite', 'ifcbuilding', 'ifcbuildingstorey', 'ifcfacility', 'ifcfacilitypart', 'ifcbridge', 'ifcbridgepart', 'ifcroad', 'ifcroadpart', 'ifcrailway', 'ifcrailwaypart'])
const changedIn = (i: ReviewItem, input: ReviewInput): BuiltChange[] => { const its = new Set(i.els.map((e) => e.g)); return (input.built?.changed ?? []).filter((x) => its.has(x.el.g)) }
/** The version that most of them were built with, when it is here: "before" is that one, and not the last one that arrived. */
function builtFrom(l: readonly BuiltChange[]): string | null {
  const n = new Map<string, number>(); for (const x of l) n.set(x.built.d, (n.get(x.built.d) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}
/** `before`: the person asked for the version before. Null when there is nothing with a place. */
export function sceneOf(i: ReviewItem, input: ReviewInput, before: boolean): ReviewScene | null {
  const now = input.delivery.id, was = input.round.fromId, shift = input.round.model.originShift ?? undefined, run = input.clashes
  if (i.about === 'cause' && run) {
    const cause = run.causes[i.cause!], at = i.proof.kind === 'clash' ? i.proof.clash : cause.show, c = run.clashes[at]
    if (!c) return null
    const more = restOf(run, at), ends = endsInOrder(run, at).map((e, k) => ({ d: run.sides[e.d].deliveryId, ids: e.g ? [e.g] : [], color: CLASH_COLORS[k], ...(more[k].length ? { more: more[k] } : {}) }))
    return { key: `${i.id}@${at}`, parts: ends, show: [...new Set(ends.map((x) => x.d))], at: c.at }
  }
  if (i.about === 'built') {
    const l = changedIn(i, input), from = builtFrom(l), its = l.filter((x) => x.built.d === from).slice(0, MOST), ids = l.filter((x) => x.kind !== 'gone').map((x) => x.el.g).slice(0, MOST), then = from ? input.built!.shift.get(from) : undefined
    return from ? { key: i.id, parts: [...(ids.length ? [{ d: now, ids }] : []), { d: from, ids: its.map((x) => x.built.g), ...(then ? { shift: then } : {}) }], show: [before || !ids.length ? from : now] } : null
  }
  const both = crossed(i, input)
  // Now it is looked at from where it was seen to cross: from anywhere else, a pipe that has moved looks the same.
  if (both) return { key: i.id, parts: both.parts, show: before ? both.was : both.now, ...(both.at ? { at: both.at, ...(!before && both.was.join() !== both.now.join() ? { stand: both.was } : {}) } : {}) }
  const p = i.proof, holds = new Set(i.els.flatMap((e) => (HOLDS.has(e.c.toLowerCase()) ? [e.g, e.was ?? e.g] : []))), few = (l: readonly string[]): string[] => l.filter((g) => g && !holds.has(g)).slice(0, MOST)
  const here = p.kind === 'views' ? few(p.now) : p.kind === 'gone' ? [] : few(i.els.map((e) => e.g)), then = p.kind === 'gone' || hasBefore(i, input) ? few((p as { before: string[] }).before) : []
  if (!here.length && !(was && then.length)) return null
  // Without the version before there is nothing to go back to; without this one, there is only that one.
  const back = !!was && then.length > 0 && (before || !here.length)
  // Solved and still in red, the picture would say the opposite of the sentence.
  return { key: i.id, parts: [...(here.length ? [{ d: now, ids: here, ...(i.group === 'close' ? { color: FIXED_COLOR } : {}) }] : []), ...(was && then.length ? [{ d: was, ids: then, ...(shift ? { shift } : {}) }] : [])], show: [back ? was! : now] }
}
/**
 * An issue made from clashes is about two elements, and one of them is in
 * another model: both, as they were when it was made and as they are now. With
 * one alone nobody can see whether they still cross.
 */
function crossed(i: ReviewItem, input: ReviewInput): { parts: ScenePart[]; was: string[]; now: string[]; /** The version of this discipline it was made in. */ label: string | null; at?: [number, number, number] } | null {
  const issue = i.about === 'issue' ? input.issues.find((x) => x.guid === i.issue?.guid) : undefined, of = issue?.clash, own = streamOf(input.delivery)
  const all = (of?.pairs ?? []).slice(0, MOST).flatMap((p) => { const e = endsOf(p); return e && e[0].g && e[1].g ? [e] : [] })
  if (!issue || !of?.versions || !all.length) return null
  all[0] = inOrder(all[0], input.clashes, issue.elements)
  const parts: ScenePart[] = [], was: string[] = [], now: string[] = []
  for (const k of [0, 1] as const) {
    const stream = all[0][k].stream, ids = [all[0][k].g], more = [...new Set(all.slice(1).flatMap((e) => e.filter((x) => x.stream === stream && !all[0].some((y) => y.g === x.g)).map((x) => x.g)))]
    const then = of.versions[stream], today = stream === own ? input.delivery.id : input.clashes?.sides.find((x) => x.stream === stream)?.deliveryId ?? then
    if (!then || !today) return null
    for (const d of new Set([then, today])) parts.push({ d, ids, color: CLASH_COLORS[k], ...(more.length ? { more } : {}), ...(d !== today && d === input.round.fromId && input.round.model.originShift ? { shift: input.round.model.originShift } : {}) })
    was.push(then); now.push(today)
  }
  // Metres of the files it was found in. This version can be written around another zero, and from an older one nobody knows how far.
  const shift = input.round.model.originShift, made = of.versions[own], moved = shift && made !== input.delivery.id, at = of.at && (!moved || made === input.round.fromId) ? of.at.map((x, k) => x + (moved ? shift[k] : 0)) as [number, number, number] : undefined
  return { parts, was: [...new Set(was)], now: [...new Set(now)], ...(at ? { at } : {}), label: input.project.deliveries.find((d) => d.id === of.versions![own])?.label ?? null }
}
/** The same, as a picture: of this version, and of what was already built, also where it was. The version before is seen in the 3D, from the same place. */
export function momentOf(i: ReviewItem, input: ReviewInput, scene: ReviewScene, says: string, signs: ReadonlyMap<string, string>): CoverOf | null {
  if (scene.show.join() !== sceneOf(i, input, false)?.show.join()) return null
  if (i.about === 'built') {
    const [now, was] = scene.parts, d = was && input.project.deliveries.find((x) => x.id === was.d)
    // Written around another zero, the one of before would be drawn where it never was.
    return d && now.d === input.delivery.id && !was.shift ? { kind: 'moment', project: input.project, says, scene, signs, was: { delivery: d, ids: was.ids } } : null
  }
  const run = input.clashes, seen = scene.parts.filter((x) => scene.show.includes(x.d)), c = i.about === 'cause' && run ? run.clashes[i.proof.kind === 'clash' ? i.proof.clash : run.causes[i.cause!].show] : undefined
  const of = (g: string | undefined): { c: string; g: string } | undefined => i.els.find((e) => e.g === g), pair = c ? (c.kind === 'hard' ? [c.a, c.b] as const : undefined) : seen.length > 1 ? [of(seen[0].ids[0]), of(seen[1].ids[0])] as const : undefined
  // The place where they crossed is of the version before: the picture of this one is of the two pieces.
  return { kind: 'moment', project: input.project, says, scene: i.about === 'issue' ? { ...scene, at: undefined } : scene, signs, ...(pair?.[0] && pair[1] ? { pair: [pair[0], pair[1]] } : {}) }
}
/** Where each model was when it was crossed: the picture is of there. The version before goes with this one, when both are written around the same zero. */
export function signsOf(input: ReviewInput): ReadonlyMap<string, string> {
  const run = input.clashes, out = new Map((run?.sides ?? []).flatMap((s) => { const at = signIn(run!, s.deliveryId); return at ? [[s.deliveryId, at] as const] : [] })), own = out.get(input.delivery.id), was = input.round.fromId
  if (own && was && !input.round.model.originShift && !input.round.model.turn) out.set(was, own)
  return out
}
/** The version that "before" shows. */
export const beforeLabel = (i: ReviewItem, input: ReviewInput): string | undefined => i.about === 'built' ? input.project.deliveries.find((x) => x.id === builtFrom(changedIn(i, input)))?.label : crossed(i, input)?.label ?? input.project.deliveries.find((x) => x.id === input.round.fromId)?.label

/** All of it was taken out: this version has nothing to show, and the picture is of the one it was built with. Its label, to be said. */
export const onlyBefore = (i: ReviewItem, input: ReviewInput): string | undefined => (i.about === 'built' && i.proof.kind === 'views' && !i.proof.now.length ? beforeLabel(i, input) : undefined)
/** Seen in the version before it says something: a place or a shape that changed, or something that is not there. */
export const hasBefore = (i: ReviewItem, input: ReviewInput): boolean => { if (i.about === 'built') return !onlyBefore(i, input) && !!builtFrom(changedIn(i, input)); const x = crossed(i, input); return x ? x.was.join() !== x.now.join() : seenBefore(i, input) }
const seenBefore = (i: ReviewItem, input: ReviewInput): boolean => !!input.round.fromId && i.proof.kind === 'views' && i.proof.before.length > 0
