// What somebody decided and counts in this version, one by one: what, to whom or
// why, when, in which version, and how to take it back. Pure.

import { inCompany } from '../../../../../lib/workspace/share/number'
import type { Held, ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { Decision, ReviewItem } from '../../../../../lib/workspace/decide/types'
import { isNow, printsOf } from '../../../../../lib/workspace/decide/print'
import { localDay, type Issue } from '../../../../../lib/workspace/issues/model'
import { streamOf } from '../../../../../lib/workspace/projects/model'
import type { RoundElement } from '../../../../../lib/workspace/round/types'
import { isLater } from './list'
import { dayText, sentenceOf, wordsOf, type Words } from './say'

const issueOf = (line: Decision | undefined, input: ReviewInput): Issue | undefined => (line?.issue ? input.issues.find((x) => x.guid === line.issue) : undefined)
const lineOf = (i: ReviewItem, input: ReviewInput): Decision | undefined => input.decisions.find((d) => d.id === i.done?.decision)
/** To whom, when it is known: beside "assigned", the name of who decided it reads as who has it. */
export const givenTo = (i: ReviewItem, input: ReviewInput): string => issueOf(lineOf(i, input), input)?.assignee || ''
/** Who signed it. An action without a name is kept with a dash, which is nobody. */
const signed = (by = ''): string => (/[\p{L}\p{N}]/u.test(by) ? by : '')
/** A name written from right to left, kept apart, or the number that follows it goes before it. */
const apart = (who: string): string => (/[\u0590-\u08ff]/.test(who) ? `\u2068${who}\u2069` : who)
export const byText = (i: ReviewItem, input: ReviewInput): string => (i.done?.what === 'assign' && givenTo(i, input) ? '' : signed(i.done?.by))
export const whatText = (what: ReviewItem['actions'][number], who: string, w: Words): string => ({ assign: who ? w.t('Assigned to {{who}}', { who: apart(who) }) : w.t('Assigned'), accept: w.t('Accepted'), later: w.t('Left for later'), close: w.t('Closed'), reopen: w.t('Opened again'), keep: w.t('Left as it was') })[what]
export const doneText = (i: ReviewItem, input: ReviewInput, w: Words): string => (!i.done ? '' : i.done.what === 'close' && i.about !== 'issue' ? w.t('Marked as done: the next version confirms it') : whatText(i.done.what, givenTo(i, input), w))
/** Until when it waits. '' of what is not for later. */
export const untilText = (line: Pick<Decision, 'what' | 'day'> | undefined, w: Words): string => (line?.what !== 'later' ? '' : line.day ? w.t('until {{day}}', { day: dayText(line.day, w.lang) }) : w.t('until the next version'))
/** The hour of what was decided today, and the day of the rest. */
const whenText = (at: string, today: string, lang: string): string => (at ? localDay(new Date(at)) === today ? new Date(at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) : dayText(at, lang) : '')

export interface Row {
  key: string; text: string
  /** What, to whom or until when, and why. */
  what: string; why: string
  /** Who, when and in which version, when it is not this one. */
  by: string
  later: boolean
  /** To take it back, one of the two. Neither: it was made in another screen, and is changed there. */
  line?: Decision; item?: ReviewItem
}
/** `here`: in this version. `before`: said in another one, and still counts. `elsewhere`: an issue made in another screen, without a decision of the review. `itself`: what the comparison settled, that nobody decided. */
export interface Decided { here: Row[]; /** In this version too, of something that has no line of its own there now: it is not one of the ones of the count. */ part: Row[]; before: Row[]; elsewhere: Row[]; itself: Row[] }

export function decidedIn(o: { input: ReviewInput; items: readonly ReviewItem[]; held: readonly Held[]; /** "FAC v1", of the version of a line. */ version: (d: Decision) => string }, lang: string): Decided {
  const { input } = o, w = wordsOf(lang), d = input.delivery, stream = streamOf(d), foot = (l: Array<string | false | undefined>): string => l.filter(Boolean).join(' · ')
  const row = (x: ReviewItem): Row => {
    const line = lineOf(x, input)
    return { key: x.id, text: sentenceOf(x, input, lang), what: [doneText(x, input, w), untilText(line, w)].filter(Boolean).join(', '), why: line?.why ?? '', by: foot([x.done!.by === d.label ? '' : apart(signed(x.done!.by)), whenText(x.done!.at, input.today, lang)]), later: isLater(x), ...(line ? { line } : {}), item: x }
  }, done = o.items.filter((x) => x.done), own = (x: ReviewItem): boolean => x.done!.by === d.label
  const known = new Set(o.items.flatMap((x) => x.done?.decision ?? [])), rest = o.held.filter((h) => !h.line || !known.has(h.line.id)), text = textOf(input, lang)
  const at = (h: Held): string => h.line?.at ?? h.issue?.created ?? ''
  const rows = [...rest].sort((a, b) => at(b).localeCompare(at(a))).map((h): Row & { mine: boolean } => {
    const issue = h.issue && input.issues.find((x) => x.guid === h.issue!.guid), who = issue?.assignee ?? ''
    return {
      key: h.line?.id ?? h.issue!.guid, text: text(h), mine: h.line?.deliveryId === d.id && streamOf(h.line) === stream,
      what: h.what === 'assign' && issue ? `${who ? w.t('Assigned to {{who}}', { who: apart(who) }) : w.t('In an issue, with nobody')}${inCompany(issue.projectId) ? '' : ` · #${issue.n}`}` : [whatText(h.what, '', w), untilText(h.line, w)].filter(Boolean).join(', '),
      why: h.line?.why ?? '', by: foot([apart(signed(h.line?.by ?? h.issue?.author)), whenText(at(h), input.today, lang), h.line && o.version(h.line)]), later: h.what === 'later', ...(h.line ? { line: h.line } : {}),
    }
  })
  const pick = (f: (x: (typeof rows)[number]) => boolean): Row[] => rows.filter(f).map(({ mine: _, ...x }) => x)
  return { here: done.filter((x) => !own(x)).map(row), part: pick((x) => x.mine), itself: done.filter(own).map(row), before: pick((x) => !x.mine && !!x.line), elsewhere: pick((x) => !x.line) }
}

/** What it is about, with what is left of it in this version. */
function textOf(input: ReviewInput, lang: string): (h: Held) => string {
  const { round, clashes: run } = input, w = wordsOf(lang), items = round.items.filter(isNow), prints = printsOf(items), storeys = (l: ReadonlyArray<string | undefined>): string[] => [...new Set(l.flatMap((x) => x || []))]
  return (h) => {
    const said: string[] = [], byRule = new Map<string, number[]>()
    for (const k of h.problems) byRule.set(items[k].rule, [...(byRule.get(items[k].rule) ?? []), k])
    for (const [rule, l] of byRule) {
      const els = l.flatMap((k): RoundElement[] => (items[k].el ? [items[k].el!] : []))
      said.push(sentenceOf({ id: '', group: 'new', about: 'problems', severity: 'info', size: l.length, rule, prints: l.map((k) => prints[k]), els, storeys: storeys(els.map((e) => e.storey)), proof: { kind: 'views', now: [], before: [] }, actions: [], propose: 'assign' }, input, lang))
    }
    if (run && h.clashes.length) {
      const mine = new Set(h.clashes), n = run.causes.findIndex((c) => c.clashes.length === mine.size && c.clashes.every((k) => mine.has(k))), at = storeys(h.clashes.map((k) => run.clashes[k].a.s || run.clashes[k].b.s)), x = w.n('{{n}} clash/{{n}} clashes', mine.size)
      // Its cause may have more crossings now, that nobody decided about: then only these are counted.
      said.push(n >= 0 ? sentenceOf({ about: 'cause', cause: n, group: 'new' } as ReviewItem, input, lang) : at.length === 1 ? w.t('{{x}} on {{storey}}', { x, storey: at[0] }) : at.length ? w.t('{{x}} on {{s}} levels', { x, s: at.length }) : x)
    }
    return said.join('. ')
  }
}
