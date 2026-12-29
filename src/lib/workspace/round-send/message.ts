// ─── The message to each person ──────────────────────────────────────────────
// Pure. Short, to be read on a phone: what there is, how much of it is new, the
// first ones by name and where the rest is.

import { isOverdue, localDay, originStream } from '../issues/model'
import { tagOf } from '../share/number'
import type { Delivery, Project } from '../projects/model'
import type { Known } from './known'
import { sampleOf, sampleText, type Sample } from './examples'
import { askedText, leftText, toldOf, type Told } from './left'
import { modelsOf, modelsText, optionOf } from './about'
import { partText, type ModelRef } from './name'
import { leftNow, stillAfter } from './link'
import { line } from './link-open'
import { day, many, type Tr } from './strings'
import type { Said } from '../decide/types'
import { passedWith, repliesTo, saidBy } from './talk'
import type { Parcel } from './types'

export interface MessageData { project: string; /** The models its issues are of (./about). */ refs: ModelRef[]; who: string; total: number; fresh: number; back: number; late: number; /** Numbers of the ones that are new and of the ones that failed again: only said when they are some of them. */ which: { new: number[]; back: number[] }; /** Clashes of models that may not be in their place: the numbers, also of the ones that are not named. */ loose: { unsure: number[]; out: number[] }; items: Array<Told & { /** The rules of now do not ask for it as it says. */ asked?: { how: 'gone' | 'other'; label: string }; /** It is of an option that does not count. */ option?: ModelRef; n: number; due: string | null; /** What was answered to what they said. */ reply?: string; /** They said it was done in one version, and another still has it. */ still?: { then: string; now: string }; /** What the one who had it before said of it. */ passed?: Pick<Said, 'by' | 'what' | 'note'>; /** When it names less than there is. */ sample?: Sample }>; more: number; link: string | null }
/** Issues named in the message, and letters of a reply: it is read on a phone. */
const NAMED = 5, REPLY = 280, NUMBERS = 8

export function messageParts(parcel: Parcel, o: { project: Project; delivery: Delivery; /** What the last versions say (./gather): without it, how many are left is not said. */ known?: Known; link?: string | null; today?: string }): MessageData {
  const today = o.today ?? localDay(), which = (s: 'new' | 'back'): number[] => parcel.issues.flatMap((i) => (parcel.news?.get(i.guid) === s ? [i.n] : []))
  const loose = (how: 'unsure' | 'out'): number[] => parcel.issues.flatMap((i) => (o.known?.loose?.get(i.guid) === how ? [i.n] : []))
  const reply = (i: Parcel['issues'][number]): string => { const s = saidBy(i, parcel.who); return s ? line(repliesTo(i, s).map((c) => c.text).join(' '), REPLY) : '' }
  // One more in sight takes no more room than saying that it is not.
  const named = parcel.issues.length > NAMED + 1 ? NAMED : parcel.issues.length
  return {
    project: o.project.name, refs: modelsOf(o.project, parcel.issues), who: parcel.who, total: parcel.issues.length, fresh: parcel.fresh, back: parcel.back, late: parcel.issues.filter((i) => isOverdue(i, today)).length,
    which: { new: which('new'), back: which('back') }, loose: { unsure: loose('unsure'), out: loose('out') },
    items: parcel.issues.slice(0, named).map((i) => { const r = reply(i), passed = passedWith(i, parcel.who), left = leftNow(i, o.project, o.known), m = i.origin && o.known?.models.get(originStream(i.origin, o.project)), sample = left?.is === 'none' || left?.is === 'gone' ? null : sampleOf(i, m?.delivery, m?.findings, m?.round); const still = stillAfter(i, parcel.who, o.project, o.known); const now = o.known?.asked?.get(i.guid); return { ...toldOf(i, left), ...(now ? { asked: now } : {}), n: i.n, due: i.due, ...((x) => (x ? { option: x } : {}))(optionOf(o.project, i)), ...(still ? { still } : {}), ...(r ? { reply: r } : {}), ...(passed ? { passed: { by: passed.by, what: passed.what, ...(passed.note ? { note: line(passed.note, REPLY) } : {}) } } : {}), ...(sample ? { sample } : {}) } }), more: parcel.issues.length - named, link: o.link ?? null,
  }
}

/** "Marta: Not mine. The footings are of the structure": why it comes to somebody who did not have it. */
const passedText = (s: Pick<Said, 'by' | 'what' | 'note'>, tr: Tr): string => `${s.by || tr('Somebody')}: ${[s.what === 'not-mine' ? tr('Not mine') : tr('We need to talk'), s.note].filter(Boolean).join('. ')}`

export function messageText(d: MessageData, tr: Tr, lang: string): string {
  const text = [d.who ? tr('Hello, {{who}}:', { who: d.who }) : tr('Hello:'), messageBody(d, tr, lang)].join('\n\n')
  return d.link ? withLink(text, d.link, tr) : text
}

/** The same without its greeting: what there is of one project, to go with what there is of others. */
export function messageBody(d: MessageData, tr: Tr, lang: string, /** One of several: it opens with its name, and not by saying again why it is written. */ among = false): string {
  // Of one issue, "1 is new" would count what was just counted.
  const say = (it: string, one: string, several: string, n: number, which: readonly number[] = []): string[] => {
    if (!n) return []
    const said = d.total === 1 ? tr(it) : many(tr, one, several, n, lang), some = n < d.total && which.length > 0
    return [some ? said.replace(/[.。]?$/, (stop) => ` (${which.slice(0, NUMBERS).map((k) => `#${k}`).join(', ')}${which.length > NUMBERS ? '…' : ''})${stop}`) : said]
  }
  const brackets = (l: ReadonlyArray<string | false | undefined>): string => { const x = l.filter(Boolean).join(', '); return x && ` (${x})` }
  const facts = [...(d.total > 1 && d.fresh === d.total ? [tr('All of them are new.')] : say('It is new.', '1 is new.', '{{n}} are new.', d.fresh, d.which.new)), ...say('It failed again.', '1 failed again.', '{{n}} failed again.', d.back, d.which.back), ...say('It is past its date.', '1 is past its date.', '{{n}} are past their date.', d.late)]
  const doubt = (l: readonly number[], one: string, several: string): string => (!l.length ? '' : d.total === 1 ? tr(one) : tr(several, { list: `${l.slice(0, NUMBERS).map((k) => `#${k}`).join(', ')}${l.length > NUMBERS ? '…' : ''}` }))
  return [
    [among ? `${d.project}${d.refs.length ? `: ${modelsText(tr, d.refs)}` : ''}.` : d.refs.length ? tr('This is about {{project}}: {{version}}.', { version: modelsText(tr, d.refs), project: d.project }) : tr('This is about {{project}}.', { project: d.project }), d.who ? many(tr, 'You have 1 open issue.', 'You have {{n}} open issues.', d.total, lang) : many(tr, '1 open issue has nobody.', '{{n}} open issues have nobody.', d.total, lang), ...facts].join(' '),
    [...d.items.map((i) => `· ${d.total > 1 ? `${tagOf(i)}` : ''}${i.title}${brackets([i.option && d.refs.length !== 1 && partText(tr, i.option), leftText(i, tr, lang), i.due ? tr('due {{date}}', { date: day(i.due, lang) }) : '', i.still ? tr('you said it was done in {{then}}, and it is still in {{now}}', i.still) : ''])}${i.asked ? `\n  ${askedText(i.asked, tr)}` : ''}${i.passed ? `\n  ${passedText(i.passed, tr)}` : ''}${i.reply ? `\n  ${tr('Reply: {{text}}', { text: i.reply })}` : ''}${sampleText(i.sample, tr, lang, 3).map((x) => `\n  ${x}`).join('')}`), ...(d.more ? [`· ${tr('and {{n}} more', { n: d.more.toLocaleString(lang) })}`] : [])].join('\n'),
    [doubt(d.loose.out, 'One of the models is out of its place: this clash may not be real.', '{{list}}: one of the models is out of its place, so they may not be real.'), doubt(d.loose.unsure, 'It is not known yet if the two models fit together: this clash may not be real.', '{{list}}: it is not known yet if their models fit together, so they may not be real.')].filter(Boolean).join('\n'),
  ].filter(Boolean).join('\n\n')
}

/** The link goes last and apart: the person may have written the rest. */
export const withLink = (text: string, url: string, tr: Tr, /** It goes in a message with their tasks, and it does not have them. */ among = false): string => `${text.trimEnd()}\n\n${among ? tr('These issues, to open without an account:') : tr('The list, to open without an account:')}\n${url}`
