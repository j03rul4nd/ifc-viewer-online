// ─── What a delivery note says (docs/PAPERS.md) ──────────────────────────────
// Supplier, number, day and total, each by the words beside it, and each with
// the place it was read in. Pure. Nothing is guessed: with two answers and no
// reason to take one there is none, and what could be read in two ways is marked.

import type { Word } from './pdf-words'
import { kindOf, namesIn, NUMBER_OF, type Kind } from './note-kind'
import { moneyOf } from './note-money'
import { amountOf, DAY, DAY_DONE, DAY_INVOICE, dayAt, firmKey, firmsIn, FROM_LABEL, isNote, NUMBER_BARE, OTHER, priced, REGISTER, TAX_ID, TO_LABEL } from './note-words'
import { partOf, phrasesOf, type Run } from './phrases'

export type { Kind } from './note-kind'
export interface Found<T = string> { v: T; /** Read in one way only. */ sure: boolean; page: number; box: [x: number, y: number, w: number, h: number] }
export type FoundMoney = Found<number> & { money: string }
export interface NoteRead {
  /** `scan`: nothing written in it. `other`: another paper, of which nothing is read. */ is: 'note' | 'scan' | 'other'
  /** Of a `note`, which one it is; without it, it is not known. */ kind?: Kind
  supplier?: Found; number?: Found; day?: Found; /** With its taxes. */ total?: FoundMoney; /** Without them. It is never said as the total. */ net?: FoundMoney
  /** The delivery notes that an invoice or a credit note names, as they are written. */ names?: string[]
}

const mid = (w: Word): number => w.y + w.h / 2
const place = (r: Run): Pick<Found, 'page' | 'box'> => ({ page: r.page, box: [r.x, r.y, r.w, r.h] })

/** What is beside a label: in its own words, to its right with nothing in between, or under it. Only what `take` understands. */
function beside<T>(all: readonly Run[], label: Run, cut: number, take: (r: Run) => T | null): { r: Run; v: T } | null {
  if (cut < label.t.length) { const rest = partOf(label, cut), v = rest.t.trim() ? take(rest) : null; if (v !== null) return { r: rest, v }; if (rest.t.replace(/[\s:.#]/g, '')) return null }
  const page = all.filter((r) => r.page === label.page && r !== label), right = page.filter((r) => Math.abs(mid(r) - mid(label)) < Math.max(r.h, label.h) * 0.6 && r.x >= label.x + label.w - 0.005).sort((a, b) => a.x - b.x)[0]
  if (right && right.x - label.x - label.w < 0.4) { const v = take(right); if (v !== null) return { r: right, v } }
  const under = page.filter((r) => r.y > label.y + label.h * 0.4 && r.y - label.y < Math.max(label.h, r.h) * 3.2 && r.x < label.x + label.w + 0.01 && r.x + r.w > label.x - 0.01).sort((a, b) => a.y - b.y)[0]
  if (under) { const v = take(under); if (v !== null) return { r: under, v } }
  return null
}
/** How many letters of the text its label takes. */
const labelled = (r: Run, l: readonly RegExp[]): number | null => { for (const re of l) { const m = re.exec(r.b); if (m?.[0]) return m[0].length } return null }

/** What may go after a number in the same line: its day, or another thing that a sign separates. */
const NUMBER_IN = /^[:#\s]*([A-Z]{0,6}[-/. ]?\d[A-Z\d]*(?:[-/.][A-Z\d]+)*)(?=$|\s*[·|–,;]|\s-\s|\s+(?:de fecha|fecha|data|date|dated|datum|vom|du|del|of|di|de)\b.*\d)/i
const numberIn = (r: Run): string | null => { const m = NUMBER_IN.exec(r.t.trim()); return m && !/^(?:de|del|du|vom|of|di|do|da|no?|nr|pag|page)\b/i.test(m[1]) && (m[1].match(/\d/g) ?? []).length >= 2 && m[1].length <= 26 && !dayAt(m[1]) && !amountOf(m[1]) ? m[1].trim() : null }
/** Under a title there may be the tax number of somebody, or a telephone. */
const NOT_ONE = /^(?:[A-Z]\d{8}|\d{8}[A-Z]|[A-Z]\d{7}[A-Z]|[6-9]\d{8})$/i

function numberOf(all: readonly Run[], kind: Kind | undefined): Found | undefined {
  const read = (l: readonly RegExp[]): Found | null | undefined => {
    // "Albarán 771" with its amount is a line of an invoice, and not the number of this paper.
    const got = all.flatMap((r) => { if (OTHER.test(r.b) || priced(all, r)) return []; const cut = labelled(r, l), x = cut === null ? null : beside(all, r, cut, (q) => (OTHER.test(q.b) ? null : numberIn(q))); return x && (x.r.page !== r.page || x.r.y === r.y || !NOT_ONE.test(x.v)) ? [x] : [] })
    if (!got.length) return undefined
    const { r, v } = got[0]; return new Set(got.map((g) => g.v.toUpperCase())).size === 1 ? { v, sure: true, ...place(partOf(r, Math.max(0, r.t.indexOf(v)), v.length)) } : null
  }
  const own = read(NUMBER_OF[kind ?? 'note']); if (own === null || (!kind && (read(NUMBER_OF.invoice) !== undefined || read(NUMBER_OF.credit) !== undefined))) return undefined
  return own ?? read([NUMBER_BARE]) ?? undefined
}

/** In English with numbers, only where the paper is seen to be of who writes the day first; and it is marked. */
const DAY_FIRST = /\bvat\b|\bltd\b|\bplc\b|£|registered in (?:england|scotland|wales|ireland)/, MONTH_FIRST = /\binc\b|\bllc\b|\bsales tax\b|\bzip\b/
/** "Rechnung Nr. 12 vom 25.11.2026": the day goes after the number of the title. */
const AFTER_NUMBER = /^\s*[-·|–,]?\s*(?:de fecha|fecha:?|data:?|date:?|dated|datum:?|vom|du|del?|of|di)\s+/
function dayOf(all: readonly Run[], kind: Kind | undefined): Found | undefined {
  const english = all.some((r) => /\bdelivery (?:note|docket|ticket)\b|\binvoice\b|\bcredit note\b/.test(r.b)), first = all.some((r) => DAY_FIRST.test(r.b)), month = all.some((r) => MONTH_FIRST.test(r.b))
  for (const set of kind === 'invoice' || kind === 'credit' ? [DAY_INVOICE] : [DAY, DAY_DONE]) {
    const got: Array<{ r: Run; v: { day: string; two: string } }> = []
    for (const r of all) { if (OTHER.test(r.b)) continue; const cut = labelled(r, set), x = cut === null ? null : beside(all, r, cut, (q) => dayAt(q.t)); if (x) got.push(x) }
    if (set !== DAY_DONE) for (const r of all) { const cut = OTHER.test(r.b) ? null : labelled(r, NUMBER_OF[kind ?? 'note']), rest = cut === null ? null : partOf(r, cut), v = rest && numberIn(rest); if (!rest || !v) continue; const at = rest.t.indexOf(v) + v.length, m = AFTER_NUMBER.exec(rest.b.slice(at)), day = m && partOf(rest, at + m[0].length), d = day && dayAt(day.t); if (day && d) got.push({ r: day, v: d }) }
    const days = new Set(got.map((g) => g.v.day)); if (days.size > 1) return undefined
    if (got.length) { const { v, r } = got[0]; if (!v.two || !english) return { v: v.day, sure: true, ...place(r) }; return first && !month ? { v: v.day, sure: false, ...place(r) } : undefined }
  }
  return undefined
}

function supplierOf(all: readonly Run[]): Found | undefined {
  const seen = new Map<string, { r: Run; v: string; score: number; times: number; to: boolean; h: number }>()
  const named = all.flatMap((r) => firmsIn(r.t).map((v) => ({ r, v }))), high = Math.max(0, ...named.map((n) => n.r.h)), usual = all.map((r) => r.h).sort((a, b) => a - b)[Math.floor(all.length / 2)] ?? 0
  for (const { r, v } of named) {
    const k = firmKey(v), from = r.t.indexOf(v), before = r.b.slice(0, Math.max(0, from)), part = partOf(r, Math.max(0, from), v.length)
    // The label that is over it or to its left: who it goes to is never who sends it.
    const over = all.filter((x) => x !== r && x.page === r.page && ((r.y - x.y > r.h * 0.4 && r.y - x.y < r.h * 3.2 && x.x < r.x + r.w && x.x + x.w > r.x - 0.01) || (Math.abs(mid(x) - mid(r)) < r.h * 0.6 && x.x + x.w <= r.x + 0.005 && r.x - x.x - x.w < 0.12)))
    const to = TO_LABEL.test(before) || over.some((x) => { const m = TO_LABEL.exec(x.b); return !!m && m[0].length >= x.b.length - 1 }), own = FROM_LABEL.test(before) || over.some((x) => { const m = FROM_LABEL.exec(x.b); return !!m && m[0].length >= x.b.length - 1 })
    const next = all.some((x) => x.page === r.page && x.y > r.y && x.y - r.y < r.h * 2.6 && Math.abs(x.x - r.x) < 0.02 && TAX_ID.test(x.b))
    const score = (own ? 5 : 0) + (REGISTER.test(r.b) ? 4 : 0) + (r.y > 0.9 ? 2 : 0) + (TAX_ID.test(r.b) ? 2 : next ? 1 : 0) + (r.y < 0.2 && r.h >= high * 0.98 && r.h > usual * 1.2 && named.every((n) => firmKey(n.v) === k || n.r.h < r.h * 0.9) ? 3 : 0)
    const was = seen.get(k), better = !was || (was.v === was.v.toUpperCase() && v !== v.toUpperCase())
    seen.set(k, { r: better ? part : was.r, v: better ? v : was.v, score: (was?.score ?? 0) + score, times: (was?.times ?? 0) + 1, to: (was?.to ?? false) || to, h: Math.max(was?.h ?? 0, r.h) })
  }
  const l = [...seen.values()].filter((x) => !x.to).sort((a, b) => b.score - a.score); if (!l.length || l[0].score < 3 || (l[1] && l[0].score - l[1].score < 2)) return undefined
  return { v: l[0].v, sure: true, ...place(l[0].r) }
}

export function readNote(pages: ReadonlyArray<readonly Word[]>): NoteRead {
  const all = phrasesOf(pages); if (!all.length) return { is: 'scan' }
  const is = kindOf(all); if (!is) return { is: 'other' }
  const its = numberOf(all, is.kind), said = is.weak && !its ? undefined : is.kind; if (!said && !isNote(all.map((r) => r.t))) return { is: 'other' }
  const kind = said, number = said === is.kind ? its : numberOf(all, undefined), supplier = supplierOf(all), day = dayOf(all, kind), names = kind === 'invoice' || kind === 'credit' ? namesIn(all, number?.v) : []
  return { is: 'note', ...(kind ? { kind } : {}), ...(supplier ? { supplier } : {}), ...(number ? { number } : {}), ...(day ? { day } : {}), ...moneyOf(all, kind), ...(names.length ? { names } : {}) }
}
