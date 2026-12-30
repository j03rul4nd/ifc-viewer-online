// Several graphs read at once: how each one is called, the same place in all of
// them, and all of them in one drawing where their unit is the same.

import { sameIn } from '../../../lib/workspace/figures/link'
import { isTime, type Answer, type Ask, type Dim, type Gap, type Series } from '../../../lib/workspace/figures/types'
import type { Asked } from './facts'
import { scaleOf, type Scale } from './draw'
import type { Fig } from './strings'
import { titleOf, type NameOf, type Say } from './words'

const TOLD: readonly Dim[] = ['project', 'discipline', 'stream', 'person', 'company', 'label', 'fate', 'state']
/** "Open issues · Hospital · Structure". A chain says already which project it is of only when there are several. */
export const askName = (f: Fig, name: NameOf, q: Ask): string => [titleOf(f, `${q.of}.${q.what}`), ...TOLD.flatMap((d) => (q.where[d] ?? []).map((k) => name(d, k)))].filter(Boolean).join(' · ')

/** Side by side, only what tells one from the other. */
export function askNames(f: Fig, name: NameOf, l: readonly Ask[]): string[] {
  const what = new Set(l.map((q) => `${q.of}.${q.what}`)).size > 1, differ = TOLD.filter((d) => new Set(l.map((q) => (q.where[d] ?? []).join())).size > 1)
  return l.map((q) => [what && titleOf(f, `${q.of}.${q.what}`), ...differ.flatMap((d) => (q.where[d] ?? []).map((k) => name(d, k)))].filter(Boolean).join(' · ') || askName(f, name, q))
}
/** One that is of the stretch before goes by its place, and so do all when they are lined up by their beginning. */
export type Line = (k: number) => boolean
export const placeIn = (l: readonly Asked[], line: Line, from: number, i: number, to: number): number | null => (from === to ? i : sameIn(l[from].a, i, l[to].a, line(from) || line(to)))

/** Only to be drawn: what is pressed in it is opened in its own answer. */
export function together(l: readonly Asked[], line: Line, names: readonly string[]): { a: Answer; say: Say; /** Whose are its steps. */ base: number } {
  const first = l[0].a.steps.length >= Math.max(...l.map((x) => x.a.steps.length)) || !l.some((_, k) => line(k)) ? 0 : l.reduce((m, x, k) => (x.a.steps.length > l[m].a.steps.length ? k : m), 0), base = l[first]
  const series = l.map((x, k): Series => {
    const at = base.a.steps.map((_, i) => placeIn(l, line, first, i, k)), s = x.a.all, gaps: Partial<Record<number, Gap>> = {}
    at.forEach((n, i) => { const g = n === null ? 'none' : s.gaps[n]; if (g) gaps[i] = g }); return { key: `${k}`, values: at.map((n) => (n === null ? null : s.values[n])), gaps, into: [] }
  })
  // Of two sorts of things, their name says it: the number goes alone.
  const alike = l.every((x) => x.q.of === l[0].q.of && x.q.what === l[0].q.what)
  return { base: first, a: { ...base.a, ask: { ...base.a.ask, split: undefined }, series, all: series[0] }, say: { ...base.say, series: (s) => names[Number(s.key)], ...(alike ? {} : { value: base.say.tick }) } }
}
export const mayJoin = (l: readonly Asked[]): boolean => l.length > 1 && l.every((x) => x.a.unit === l[0].a.unit && (isTime(x.q.by) || x.q.by === 'version') && (x.q.by === l[0].q.by) && x.a.steps.length > 2)
/** The same unit has the same scale, together or apart. */
export function scaleFor(l: readonly Asked[], height: number): Scale | undefined {
  return l.length > 1 && l.every((x) => x.a.unit === l[0].a.unit) ? scaleOf(l.flatMap((x) => (x.q.split ? x.a.series : [x.a.all])), l[0].a.unit, height) : undefined
}
