// ─── The message to each person ──────────────────────────────────────────────
// Pure. Short, to be read on a phone: what there is, how much of it is new, the
// first ones by name and where the rest is.

import { isOverdue, localDay } from '../issues/model'
import type { Delivery, Project } from '../projects/model'
import { day, many, type Tr } from './strings'
import type { Parcel } from './types'

export interface MessageData { project: string; version: string; who: string; total: number; fresh: number; back: number; late: number; items: Array<{ title: string; n: number; due: string | null }>; more: number; link: string | null }
/** Issues named in the message: it is read on a phone. */
const NAMED = 5

export function messageParts(parcel: Parcel, o: { project: Project; delivery: Delivery; link?: string | null; today?: string }): MessageData {
  const today = o.today ?? localDay()
  return {
    project: o.project.name, version: o.delivery.label, who: parcel.who, total: parcel.issues.length, fresh: parcel.fresh, back: parcel.back, late: parcel.issues.filter((i) => isOverdue(i, today)).length,
    items: parcel.issues.slice(0, NAMED).map((i) => ({ title: i.title, n: i.n, due: i.due })), more: Math.max(0, parcel.issues.length - NAMED), link: o.link ?? null,
  }
}

export function messageText(d: MessageData, tr: Tr, lang: string): string {
  // Of one issue, "1 is new" would count what was just counted.
  const say = (it: string, one: string, several: string, n: number): string[] => (!n ? [] : [d.total === 1 ? tr(it) : many(tr, one, several, n, lang)])
  const facts = [...say('It is new.', '1 is new.', '{{n}} are new.', d.fresh), ...say('It failed again.', '1 failed again.', '{{n}} failed again.', d.back), ...say('It is past its date.', '1 is past its date.', '{{n}} are past their date.', d.late)]
  const text = [
    d.who ? tr('Hello, {{who}}:', { who: d.who }) : tr('Hello:'),
    [tr('Version {{version}} of {{project}} is checked.', { version: d.version, project: d.project }), d.who ? many(tr, 'You have 1 open issue.', 'You have {{n}} open issues.', d.total, lang) : many(tr, '1 open issue has nobody.', '{{n}} open issues have nobody.', d.total, lang), ...facts].join(' '),
    [...d.items.map((i) => `· #${i.n} ${i.title}${i.due ? ` (${tr('due {{date}}', { date: day(i.due, lang) })})` : ''}`), ...(d.more ? [`· ${tr('and {{n}} more', { n: d.more.toLocaleString(lang) })}`] : [])].join('\n'),
  ].filter(Boolean).join('\n\n')
  return d.link ? withLink(text, d.link, tr) : text
}

/** The link goes last and apart: the person may have written the rest. */
export const withLink = (text: string, url: string, tr: Tr): string => `${text.trimEnd()}\n\n${tr('The whole list, without an account:')}\n${url}`
