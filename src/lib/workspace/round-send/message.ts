// ─── The message to each person ──────────────────────────────────────────────
// Pure. Short, to be read on a phone: what there is, how much of it is new, the
// first ones by name and where the rest is.

import { isOverdue, localDay, originStream } from '../issues/model'
import type { Delivery, Project } from '../projects/model'
import type { Known } from './known'
import { sampleOf, sampleText, type Sample } from './examples'
import { leftText, titleText, toldOf, type Told } from './left'
import { leftNow } from './link'
import { line } from './link-open'
import { day, many, type Tr } from './strings'
import { repliesTo, saidBy } from './talk'
import type { Parcel } from './types'

export interface MessageData { project: string; version: string; who: string; total: number; fresh: number; back: number; late: number; /** Numbers of the ones that are new and of the ones that failed again: only said when they are some of them. */ which: { new: number[]; back: number[] }; items: Array<Told & { n: number; due: string | null; /** What was answered to what they said. */ reply?: string; /** When it names less than there is. */ sample?: Sample }>; more: number; link: string | null }
/** Issues named in the message, and letters of a reply: it is read on a phone. */
const NAMED = 5, REPLY = 280, NUMBERS = 8

export function messageParts(parcel: Parcel, o: { project: Project; delivery: Delivery; /** What the last versions say (./gather): without it, how many are left is not said. */ known?: Known; link?: string | null; today?: string }): MessageData {
  const today = o.today ?? localDay(), which = (s: 'new' | 'back'): number[] => parcel.issues.flatMap((i) => (parcel.news?.get(i.guid) === s ? [i.n] : []))
  const reply = (i: Parcel['issues'][number]): string => { const s = saidBy(i, parcel.who); return s ? line(repliesTo(i, s).map((c) => c.text).join(' '), REPLY) : '' }
  return {
    project: o.project.name, version: o.delivery.label, who: parcel.who, total: parcel.issues.length, fresh: parcel.fresh, back: parcel.back, late: parcel.issues.filter((i) => isOverdue(i, today)).length,
    which: { new: which('new'), back: which('back') },
    items: parcel.issues.slice(0, NAMED).map((i) => { const r = reply(i), left = leftNow(i, o.project, o.known), m = i.origin && o.known?.models.get(originStream(i.origin, o.project)), sample = left?.is === 'none' ? null : sampleOf(i, m?.delivery, m?.findings); return { ...toldOf(i, left), n: i.n, due: i.due, ...(r ? { reply: r } : {}), ...(sample ? { sample } : {}) } }), more: Math.max(0, parcel.issues.length - NAMED), link: o.link ?? null,
  }
}

export function messageText(d: MessageData, tr: Tr, lang: string): string {
  // Of one issue, "1 is new" would count what was just counted.
  const say = (it: string, one: string, several: string, n: number, which: readonly number[] = []): string[] => {
    if (!n) return []
    const said = d.total === 1 ? tr(it) : many(tr, one, several, n, lang), some = n < d.total && which.length > 0
    return [some ? said.replace(/[.。]?$/, (stop) => ` (${which.slice(0, NUMBERS).map((k) => `#${k}`).join(', ')}${which.length > NUMBERS ? '…' : ''})${stop}`) : said]
  }
  const brackets = (l: readonly string[]): string => { const x = l.filter(Boolean).join(', '); return x && ` (${x})` }
  const facts = [...say('It is new.', '1 is new.', '{{n}} are new.', d.fresh, d.which.new), ...say('It failed again.', '1 failed again.', '{{n}} failed again.', d.back, d.which.back), ...say('It is past its date.', '1 is past its date.', '{{n}} are past their date.', d.late)]
  const text = [
    d.who ? tr('Hello, {{who}}:', { who: d.who }) : tr('Hello:'),
    [tr('Version {{version}} of {{project}} is checked.', { version: d.version, project: d.project }), d.who ? many(tr, 'You have 1 open issue.', 'You have {{n}} open issues.', d.total, lang) : many(tr, '1 open issue has nobody.', '{{n}} open issues have nobody.', d.total, lang), ...facts].join(' '),
    [...d.items.map((i) => `· #${i.n} ${titleText(i, tr, lang)}${brackets([leftText(i, tr, lang), i.due ? tr('due {{date}}', { date: day(i.due, lang) }) : ''])}${i.reply ? `\n  ${tr('Reply: {{text}}', { text: i.reply })}` : ''}${sampleText(i.sample, tr, lang, 3).map((x) => `\n  ${x}`).join('')}`), ...(d.more ? [`· ${tr('and {{n}} more', { n: d.more.toLocaleString(lang) })}`] : [])].join('\n'),
  ].filter(Boolean).join('\n\n')
  return d.link ? withLink(text, d.link, tr) : text
}

/** The link goes last and apart: the person may have written the rest. */
export const withLink = (text: string, url: string, tr: Tr): string => `${text.trimEnd()}\n\n${tr('The whole list, without an account:')}\n${url}`
