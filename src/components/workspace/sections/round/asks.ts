// What a version still asks for. Today and the page of a project get it here and
// nowhere else, and it is the very list that the review goes through: "7
// decisions" outside are 7 inside.

import { lookOver, type Checked, type ReviewInput } from '../../../../lib/workspace/decide/review'
import { inGround } from '../../../../lib/workspace/round-clash/basics'
import type { ReviewAction, ReviewItem } from '../../../../lib/workspace/decide/types'

export type Left = Pick<ReviewItem, 'id' | 'group' | 'about' | 'severity' | 'size' | 'rule'> & { issue?: { guid: string }; /** Settled: by a person, or by the round itself. */ done?: { by: string; person: boolean; /** 'later' is not decided: tallyOf (./review/list) counts it apart. */ what: ReviewAction } }

/** One thing to decide, said and with its place in its model: what a picture needs to point at it. The sentence is the title that the review gives it. */
export interface Told { id: string; text: string; /** Its elements, by the version they are in. */ parts: Array<{ d: string; guids: string[] }>; /** Where two of them cross, metres of the file. */ at?: [number, number, number]; error: boolean; /** Of a clash: the two versions that were crossed. */ of?: string[] }
/** A page points at seven at the most. */
export const TOLD = 7
export function toldOf(i: ReviewInput, items: readonly ReviewItem[], say: (x: ReviewItem) => string): Told[] {
  const some = (l: Array<string | null | undefined>): string[] => [...new Set(l.filter((g): g is string => !!g))].slice(0, 24)
  return items.filter((x) => !x.done).slice(0, TOLD).map((x) => {
    const run = i.clashes, c = x.about === 'cause' && run ? run.clashes[run.causes[x.cause!]?.show ?? -1] : undefined, base = { id: x.id, text: say(x), error: x.severity === 'error' }
    // With a model in another place since, the point is not there any more: its elements are.
    if (c) return { ...base, of: [c.a.d, c.b.d].flatMap((d) => run!.sides[d]?.deliveryId ?? []), parts: [c.a, c.b].flatMap((e) => { const d = run!.sides[e.d]?.deliveryId, g = some([e.g]); return d && g.length ? [{ d, guids: g }] : [] }), ...(!i.elsewhere && c.at ? { at: [...c.at] as [number, number, number] } : {}) }
    const g = some(x.els.map((e) => e.g)); return { ...base, parts: g.length ? [{ d: i.delivery.id, guids: g }] : [] }
  })
}

/** The deepest crossing among what is left to decide: why this version goes before another. */
export interface Deepest { m: number; a: string; b: string; /** What is built goes deeper into the ground, and that is not counted. */ ground?: true }
export function deepestOf(run: ReviewInput['clashes'], items: readonly ReviewItem[]): Deepest | undefined {
  // The ground only when there is nothing else: what is built goes into it.
  let best: Deepest | undefined, dug: Deepest | undefined
  for (const x of items) for (const k of !x.done && x.about === 'cause' ? run?.causes[x.cause!]?.clashes ?? [] : []) { const c = run!.clashes[k]; if (c.kind !== 'hard' || !c.depth) continue; const got = { m: c.depth, a: c.a.c, b: c.b.c }; if (inGround(c)) { if (c.depth > (dug?.m ?? 0)) dug = got } else if (c.depth > (best?.m ?? 0)) best = got }
  return best && dug && dug.m > best.m ? { ...best, ground: true } : best ?? dug
}

export function leftToDecide(i: ReviewInput, say?: (x: ReviewItem) => string): { left: Left[]; checked: Checked; deepest?: Deepest; told?: Told[] } {
  const { items, checked } = lookOver(i), deepest = deepestOf(i.clashes, items)
  return {
    checked, ...(deepest ? { deepest } : {}), ...(say ? { told: toldOf(i, items, say) } : {}),
    left: items.map(({ id, group, about, severity, size, rule, issue, done }) => ({
      id, group, about, severity, size, ...(rule ? { rule } : {}), ...(issue ? { issue: { guid: issue.guid } } : {}), ...(done ? { done: { by: done.by, person: done.by !== i.delivery.label, what: done.what } } : {}),
    })),
  }
}

/**
 * A clash is of two disciplines and is decided once: the ones of `mine` that
 * the lines above it have already counted, and in which. Nobody adds them twice.
 */
export function countedAbove<T extends { left: readonly Left[] }>(mine: T, above: readonly T[]): { n: number; of: T[] } {
  const open = (v: T): Set<string> => new Set(v.left.flatMap((x) => (x.about === 'cause' && !x.done ? [x.id] : []))), its = open(mine), seen = new Set<string>()
  const of = above.filter((v) => { const both = [...open(v)].filter((x) => its.has(x)); both.forEach((x) => seen.add(x)); return both.length > 0 })
  return { n: seen.size, of }
}

/** Where what is left is decided. */
export { reviewPath } from './review/place'
