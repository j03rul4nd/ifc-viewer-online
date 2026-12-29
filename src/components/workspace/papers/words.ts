// How the folders that make themselves, the filters and the amounts are said.

import type { Data, Group, Sort, Term, Way } from '../../../lib/workspace/papers/items'
import type { Shape } from '../../../lib/workspace/papers/face'
import type { Kind } from '../../../lib/workspace/papers/note'
import type { Hit, Where } from '../../../lib/workspace/papers/seek'
import type { Order } from '../../../lib/workspace/papers/order'
import { shortDay } from '../dates'
import { wsLocale } from '../i18n'
import type { Yt } from './strings'

export const shapeName = (y: Yt, s: Shape): string => ({ pdf: 'PDF', table: y('Table'), text: y('Text'), word: 'Word', picture: y('Picture'), svg: y('Drawing'), plan: y('Drawing'), other: y('Other files') })[s]
const TRADE = (y: Yt, t: string): string => ({ A: y('Architecture'), S: y('Structure'), M: y('Air conditioning and heating'), E: y('Electricity'), P: y('Plumbing'), F: y('Fire protection'), C: y('Civil works'), L: y('Landscape') } as Record<string, string>)[t] ?? t
export const wayName = (y: Yt, w: Way): string => ({ hand: y('My folders'), supplier: y('By supplier'), month: y('By month'), kind: y('By kind of file'), trade: y('By discipline'), place: y('By what they are attached to') })[w]
export const noneName = (y: Yt, w: Way): string => ({ hand: y('Without a folder'), supplier: y('Without supplier'), month: y('Without a date'), kind: '', trade: y('Without a discipline'), place: y('Not attached to anything') })[w]
export const monthName = (v: string): string => { const s = new Intl.DateTimeFormat(wsLocale(), { month: 'long', year: 'numeric' }).format(new Date(`${v}-01T00:00:00`)); return s.charAt(0).toLocaleUpperCase() + s.slice(1) }
export const groupName = (y: Yt, w: Way, g: Pick<Group, 'v' | 'name'>): string => (!g.v ? noneName(y, w) : w === 'month' ? monthName(g.v) : w === 'kind' ? shapeName(y, g.v as Shape) : w === 'trade' ? TRADE(y, g.v) : g.name)
export const sortName = (y: Yt, s: Sort): string => ({ came: y('The last ones that came'), day: y('Their date'), name: y('Their name'), supplier: y('Their supplier'), total: y('Their amount') })[s]

/** With its currency only when it is known: without it, only the number. */
export function money(n: number, cur: string): string {
  if (/^[A-Z]{3}$/.test(cur)) try { return new Intl.NumberFormat(wsLocale(), { style: 'currency', currency: cur, currencyDisplay: cur === 'USD' ? 'code' : 'symbol' }).format(n) } catch { /* it is said as it came */ }
  return `${new Intl.NumberFormat(wsLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)}${cur ? ` ${cur}` : ''}`
}
export const kindOfPaper = (y: Yt, k: Kind): string => ({ note: y('Delivery note'), invoice: y('Invoice'), credit: y('Credit note') })[k]
/** What it is in all; one that only says it without taxes says so, and it is never taken for the other. */
export const amountText = (y: Yt, d: Data): string => (d.total ? money(d.total.v, d.money) : d.net ? y('Without taxes: {{amount}}', { amount: money(d.net.v, d.money) }) : '')
/** Of one that is not a delivery note, which one it is goes first. */
export const kindWord = (y: Yt, d: Data): string => (d.kind && d.kind !== 'note' ? kindOfPaper(y, d.kind) : '')

/** Where it was found, said under it. */
export function whereText(y: Yt, h: Hit): string {
  if (h.line !== undefined) return h.sheet ? y('In the sheet {{name}}: “{{line}}”', { name: h.sheet, line: h.line }) : h.page && h.page > 1 ? y('On page {{n}}: “{{line}}”', { n: h.page, line: h.line }) : y('It says: “{{line}}”', { line: h.line })
  const W: Record<Exclude<Where, 'text'>, string> = { name: y('In its name'), supplier: y('In its supplier'), number: y('In its number'), amount: y('In its amount'), day: y('In its date'), label: y('In its labels'), place: y('In what it is attached to'), folder: y('In the folder it came in'), came: y('In the name it came with') }
  return h.in.flatMap((k) => (k === 'text' ? [] : [W[k]])).join(' · ')
}

export function termName(y: Yt, t: Term, order: Pick<Order, 'labels' | 'folders'>): string {
  const n = (v: number): string => new Intl.NumberFormat(wsLocale()).format(v)
  switch (t.k) {
    case 'kind': return shapeName(y, t.v)
    case 'label': return order.labels.find((l) => l.id === t.v)?.name ?? y('A label that is not here any more')
    case 'supplier': return t.v || y('Without supplier')
    case 'folder': return t.v ? order.folders.find((f) => f.id === t.v)?.name ?? y('A folder that is not here any more') : y('Without a folder')
    case 'from': return y('From {{day}}', { day: shortDay(t.v) })
    case 'to': return y('Until {{day}}', { day: shortDay(t.v) })
    case 'min': return y('From {{n}}', { n: n(t.v) })
    case 'max': return y('Up to {{n}}', { n: n(t.v) })
    case 'loose': return y('Not attached to anything')
    case 'mine': return y('Brought by me')
    case 'star': return y('My starred ones')
    case 'check': return y('With something to check')
    case 'paper': return kindOfPaper(y, t.v)
    case 'bare': return y('Without an amount')
    case 'net': return y('Only without taxes')
    case 'dayless': return y('Without a date')
    case 'mute': return y('Without words to look in')
  }
}
