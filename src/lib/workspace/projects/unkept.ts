// Two people wrote the same text apart and only one can stay: there is no history
// of a text, so the one of the copy that did not stay is said, to be put if it is
// the good one. And the numbers that a thing of the copy got here, because its own
// was taken: "look at #3" is what they said on the phone.

import type { Issue } from '../issues/model'
import type { WorkItem } from '../work/model'
import { issueKeyOf, workKeys } from '../work/work-all'
import type { Apart } from './decided'

export interface Unkept { key: string; n: number; title: string; what: 'title' | 'text'; text: string }
export interface Renumbered { title: string; was: number; now: number }
export interface Aside { unkept: Unkept[]; renumbered: Renumbered[]; /** Decided about one discipline here and in the copy: one of the two stands. */ apart?: Apart[] }
export const NOTHING: Aside = { unkept: [], renumbered: [] }

const differ = (a: string, b: string): boolean => !!a.trim() && a.trim() !== b.trim()

export function issuesAside(here: readonly Issue[], there: readonly Issue[], out: readonly Issue[]): Aside {
  const had = new Set(here.map((i) => i.guid)), now = new Map(out.map((i) => [i.guid, i])), unkept: Unkept[] = [], renumbered: Renumbered[] = []
  for (const i of there) {
    const o = now.get(i.guid); if (!o) continue
    if (!had.has(i.guid)) { if (o.n !== i.n) renumbered.push({ title: o.title, was: i.n, now: o.n }); continue }
    // Never written again since it was made: it is only older, and nobody loses anything.
    if (i.wrote?.title && differ(i.title, o.title)) unkept.push({ key: issueKeyOf(i), n: o.n, title: o.title, what: 'title', text: i.title })
    if (i.wrote?.description && differ(i.description, o.description)) unkept.push({ key: issueKeyOf(i), n: o.n, title: o.title, what: 'text', text: i.description })
  }
  return { unkept, renumbered }
}

export function workAside(here: readonly WorkItem[], there: readonly WorkItem[], out: readonly WorkItem[]): Aside {
  const one = (l: readonly WorkItem[]): Map<string, WorkItem | null> => { const m = new Map<string, WorkItem | null>(); for (const i of l) m.set(i.created, m.has(i.created) ? null : i); return m }
  const had = one(here), now = one(out), keys = workKeys(out), unkept: Unkept[] = [], renumbered: Renumbered[] = []
  for (const i of there) {
    const o = now.get(i.created); if (!o) continue
    if (!had.has(i.created)) { if (o.n !== i.n) renumbered.push({ title: o.title, was: i.n, now: o.n }); continue }
    const key = keys.get(o.n); if (!key || i.updated <= i.created) continue
    if (differ(i.title, o.title)) unkept.push({ key, n: o.n, title: o.title, what: 'title', text: i.title })
    if (differ(i.body ?? '', o.body ?? '')) unkept.push({ key, n: o.n, title: o.title, what: 'text', text: i.body ?? '' })
  }
  return { unkept, renumbered }
}
export const both = (a: Aside, b: Aside): Aside => ({ unkept: [...a.unkept, ...b.unkept], renumbered: [...a.renumbered, ...b.renumbered], ...(a.apart || b.apart ? { apart: [...(a.apart ?? []), ...(b.apart ?? [])] } : {}) })
