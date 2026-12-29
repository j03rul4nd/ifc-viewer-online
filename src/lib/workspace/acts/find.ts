// Which thing somebody means: its key, its number or its title. A task and an
// issue may have the same number, and two tasks the same title: then it is asked,
// and never guessed. Pure.

import { flat } from '../suggest/when'
import { almost } from './near'
import { isBare, isOpen, ME, type Entry, type Kind } from '../work/work-all'
import type { World } from './types'

export type Which = { is: 'one'; e: Entry } | { is: 'several'; list: Entry[] } | { is: 'none'; near: Entry[] }
const found = (list: Entry[], near: Entry[] = []): Which => (list.length === 1 ? { is: 'one', e: list[0] } : list.length ? { is: 'several', list } : { is: 'none', near })
export const wordsOf = (s: string): string[] => flat(s).split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean)
/** What is written, without what does not change it. */
export const plain = (s: string): string => wordsOf(s).join(' ')

/** What each thing is called, cut once: a line is read again at each letter. */
const cutAt = new WeakMap<Entry, { flat: string; plain: string; words: string[] }>()
export function called(e: Entry): { flat: string; plain: string; words: string[] } { let x = cutAt.get(e); if (!x) { const words = wordsOf(e.title); cutAt.set(e, x = { flat: flat(e.title), plain: words.join(' '), words }) } return x }

export interface Looking { kind?: readonly Kind[]; /** Only what is open, or only what is finished. A number is looked for in all. */ open?: boolean }
/** A task before an issue, as their numbers are read. */
export const byNumber = (l: readonly Entry[], n: number, { kind }: Looking = {}): Which => found(l.filter((e) => e.n === n && !isBare(e) && (!kind || kind.includes(e.kind))).sort((a, b) => Number(a.kind === 'problem') - Number(b.kind === 'problem')))
export function byTitle(l: readonly Entry[], title: string, { kind, open }: Looking = {}): Which {
  const q = plain(title), words = q.split(' ').filter(Boolean); if (!q) return found([])
  const fits = (e: Entry): boolean => !isBare(e) && (!kind || kind.includes(e.kind)) && (open === undefined || isOpen(e) === open), exact = l.filter((e) => called(e).plain === q && fits(e)); if (exact.length) return found(exact)
  // Without spaces between the words, what is inside is what is inside.
  const inside = l.filter((e) => { const t = called(e); return words.every((w) => t.words.includes(w) || (/[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff]/.test(w) && t.flat.includes(w))) && fits(e) }); if (inside.length) return found(inside)
  // One word alone, a little like one of a long title, says nothing of it.
  return found([], l.filter((e) => { const t = called(e).words; return words.length * 2 >= t.length && words.every((w) => t.some((x) => almost(w, x))) && fits(e) }).slice(0, 4))
}
/** What an agent writes in a field: `t-2026-…`, `#12`, `task 12`, `issue 3` or a title. */
export function thingOf(w: World, said: string): Which {
  const s = said.trim(), key = w.by.get(s); if (key) return found([key])
  const m = /^(?:(task|question|issue|problem|delivery)\s*)?#?\s*(\d{1,6})$/i.exec(s), kinds: Record<string, readonly Kind[]> = { task: ['task', 'question'], question: ['question', 'task'], issue: ['problem'], problem: ['problem'], delivery: ['delivery'] }
  return m ? byNumber(w.entries, Number(m[2]), { kind: m[1] ? kinds[m[1].toLowerCase()] : undefined }) : byTitle(w.entries, s)
}
export type Who = { is: 'one'; id: string } | { is: 'several'; list: string[] } | { is: 'none'; near: string[] }
/** A name is a person only when it is one person alone: of two called Ana, it is neither. */
export function personIn(w: World, said: string): Who {
  const s = plain(said); if (!s) return { is: 'none', near: [] }
  if (said === ME || ['me', 'myself'].includes(s)) return { is: 'one', id: ME }
  const whole = w.people.filter((p) => plain(p.name) === s), first = w.people.filter((p) => wordsOf(p.name).slice(0, s.split(' ').length).join(' ') === s), l = !s.includes(' ') && first.length > 1 ? first : whole.length ? whole : first
  if (l.length === 1) return { is: 'one', id: l[0].id }
  return l.length ? { is: 'several', list: l.map((p) => p.id) } : { is: 'none', near: w.people.filter((p) => almost(s, plain(p.name)) || wordsOf(p.name).some((x) => almost(s, x))).map((p) => p.id) }
}
export function projectIn(w: World, said: string): Who {
  const s = plain(said), by = w.projects.filter((p) => p.id === said.trim()), whole = by.length ? by : w.projects.filter((p) => plain(p.name) === s), l = whole.length || !s ? whole : w.projects.filter((p) => ` ${plain(p.name)} `.includes(` ${s} `))
  return l.length === 1 ? { is: 'one', id: l[0].id } : l.length ? { is: 'several', list: l.map((p) => p.id) } : { is: 'none', near: w.projects.filter((p) => wordsOf(p.name).some((x) => almost(s, x))).map((p) => p.id) }
}
