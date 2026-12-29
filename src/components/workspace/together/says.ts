import type { ApiNotice } from '../../../lib/cloud/together-api'
import { hoursOf } from '../../../lib/workspace/live/tell'
import type { Gt } from './strings'

/** How many things were passed at once: a line that names only the first would hide the others. */
export const manyOf = (n: ApiNotice): number => (n.passed ? n.passed.files.length + n.passed.things.filter((t) => t.title).length : 0)
/** One line for each thing: who, and what. */
export function sayOf(g: Gt, n: ApiNotice, who: string): string {
  const v = { who, what: n.title }
  switch (n.kind) {
    case 'passed': return manyOf(n) > 1 ? g('{{who}} passed you {{n}} things', { who, n: manyOf(n) }) : n.title ? g('{{who}} passed you “{{what}}”', v) : g('{{who}} writes to you', v)
    case 'given': return g('{{who}} gave you “{{what}}”', v)
    case 'named': return g('{{who}} named you in “{{what}}”', v)
    case 'answer': return g('{{who}} wrote in “{{what}}”', v)
    case 'look': return g('{{who}} asks you to look at “{{what}}”', v)
    case 'done': return g('{{who}} finished “{{what}}”', v)
    case 'version': return g('{{who}} has brought {{what}}', v)
    case 'rules': return g('{{who}} sent the rules “{{what}}” to review: they wait for your yes', v)
    case 'taken': return g('{{who}} has taken back “{{what}}”. The copy that you kept is not deleted.', v)
    case 'kept': return g('{{who}} and you wrote in “{{what}}” at once and their text stayed. Yours is in What has happened:', v)
    case 'role': return n.body === 'viewer' ? g('{{who}} changed what you can do: now you only look', v) : n.body === 'guest' || n.body === 'reviewer' ? g('{{who}} changed what you can do: now you look and comment', v) : g('{{who}} changed what you can do: now you can edit', v)
    case 'hours': return g('{{who}} changed your hours in “{{what}}”', v)
    case 'changed': return n.times > 1 ? g('{{who}} changed “{{what}}” {{n}} times', { ...v, n: n.times }) : g('{{who}} changed “{{what}}”', v)
  }
}
/** What goes under it, in the words of who reads. */
export function bodyOf(g: Gt, n: ApiNotice, day: (d: string) => string, num: (n: number) => string): string {
  const h = n.kind === 'hours' ? hoursOf(n.body) : null, [ver, many] = n.kind === 'rules' ? n.body.split('|') : []
  if (ver && many) return g('v{{v}}, with {{n}} rules', { v: ver, n: many })
  return h ? g('{{day}}: it was {{was}} h and now it is {{now}} h.', { day: day(h.day), was: num(h.was), now: num(h.now) }) : n.kind === 'hours' || n.kind === 'role' ? '' : n.body
}
/**
 * As few lines as say it: what one person did in one thing is a line (the words
 * they wrote first), and three or more of a kind in one project are another.
 * `same`: what goes away with the first of each.
 */
export function groupsOf(l: readonly ApiNotice[]): Array<{ l: ApiNotice[]; same: ApiNotice[] }> {
  const things = new Map<string, ApiNotice[]>(), by = new Map<string, ApiNotice[][]>()
  for (const n of l) { const k = n.kind === 'passed' || n.kind === 'hours' || !n.thing?.id ? n.id : `${n.from}|${n.thing.id}${n.kind === 'done' ? '|done' : ''}`; things.set(k, [...(things.get(k) ?? []), n]) }
  for (const x of things.values()) { const n = x.find((y) => y.body) ?? x[0], k = n.kind === 'passed' || !n.project ? n.id : `${n.from}|${n.kind}|${n.project}`; by.set(k, [...(by.get(k) ?? []), [n, ...x.filter((y) => y !== n)]]) }
  return [...by.values()].flatMap((x) => (x.length > (x[0][0].kind === 'version' ? 1 : 2) ? [{ l: x.map((y) => y[0]), same: x.flat() }] : x.map((y) => ({ l: [y[0]], same: y })))).sort((a, b) => (a.l[0].at < b.l[0].at ? 1 : a.l[0].at > b.l[0].at ? -1 : 0))
}
