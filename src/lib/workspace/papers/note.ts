// ─── What a delivery note says (docs/PAPERS.md) ──────────────────────────────
// Supplier, number, day and total, each by the words beside it, and each with
// the place it was read in. Pure. Nothing is guessed: with two answers and no
// reason to take one there is none, and what could be read in two ways is marked.

import type { Word } from './pdf-words'
import { amountOf, bare, DAY, DAY_DONE, dayAt, firmKey, firmsIn, FROM_LABEL, isNote, moneyIn, NET, NUMBER, NUMBER_BARE, OTHER, REGISTER, TAX, TAX_ID, TO_LABEL, TOTAL, WITHOUT_TAX } from './note-words'

export interface Found<T = string> { v: T; /** Read in one way only. */ sure: boolean; page: number; box: [x: number, y: number, w: number, h: number] }
export interface NoteRead { /** `scan`: nothing written in it. `other`: another paper, of which nothing is read. */ is: 'note' | 'scan' | 'other'; supplier?: Found; number?: Found; day?: Found; total?: Found<number> & { money: string } }

interface Run extends Word { page: number; b: string }
const mid = (w: Word): number => w.y + w.h / 2
const place = (r: Run): Pick<Found, 'page' | 'box'> => ({ page: r.page, box: [r.x, r.y, r.w, r.h] })
/** The part of a run that has the value, near enough to be marked. */
const partOf = (r: Run, from: number, long = r.t.length - from): Run => { const n = Math.max(1, r.t.length); return { ...r, x: r.x + (r.w * from) / n, w: (r.w * long) / n, t: r.t.slice(from, from + long), b: bare(r.t.slice(from, from + long)) } }

/** What is beside a label: in its own words, to its right with nothing in between, or under it. Only what `take` understands. */
function beside<T>(all: readonly Run[], label: Run, cut: number, take: (r: Run) => T | null): { r: Run; v: T } | null {
  if (cut < label.t.length) { const rest = partOf(label, cut), v = rest.t.trim() ? take(rest) : null; if (v !== null) return { r: rest, v }; if (rest.t.replace(/[\s:.#]/g, '')) return null }
  const page = all.filter((r) => r.page === label.page && r !== label), right = page.filter((r) => Math.abs(mid(r) - mid(label)) < Math.max(r.h, label.h) * 0.6 && r.x >= label.x + label.w - 0.005).sort((a, b) => a.x - b.x)[0]
  if (right && right.x - label.x - label.w < 0.4) { const v = take(right); if (v !== null) return { r: right, v } }
  const under = page.filter((r) => r.y > label.y + label.h * 0.4 && r.y - label.y < Math.max(label.h, r.h) * 3.2 && r.x < label.x + label.w + 0.01 && r.x + r.w > label.x - 0.01).sort((a, b) => a.y - b.y)[0]
  if (under) { const v = take(under); if (v !== null) return { r: under, v } }
  return null
}
/** How many letters of the text its label takes: accents do not change how many there are once they are joined. */
const labelled = (r: Run, l: readonly RegExp[]): number | null => { const t = r.t.normalize('NFC').replace(/\p{M}/gu, ''), b = t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); for (const re of l) { const m = re.exec(b); if (m?.[0] && b.length === t.length) return m[0].length } return null }

const numberIn = (r: Run): string | null => { const m = /^[:#\s]*([A-Z]{0,6}[-/. ]?\d[A-Z\d]*(?:[-/.][A-Z\d]+)*)$/i.exec(r.t.trim()); return m && (m[1].match(/\d/g) ?? []).length >= 2 && m[1].length <= 26 && !dayAt(m[1]) && !amountOf(m[1]) ? m[1].trim() : null }

function numberOf(all: readonly Run[]): Found | undefined {
  const got: Array<{ r: Run; v: string }> = []
  for (const bareOnes of [false, true]) {
    for (const r of all) { if (OTHER.test(r.b)) continue; const cut = labelled(r, bareOnes ? [NUMBER_BARE] : NUMBER), x = cut === null ? null : beside(all, r, cut, (q) => (OTHER.test(q.b) ? null : numberIn(q))); if (x) got.push(x) }
    if (got.length) break
  }
  const all1 = new Set(got.map((g) => g.v.toUpperCase())); return all1.size === 1 ? { v: got[0].v, sure: true, ...place(got[0].r) } : undefined
}

/** In English with numbers, only where the paper is seen to be of who writes the day first; and it is marked. */
const DAY_FIRST = /\bvat\b|\bltd\b|\bplc\b|£|registered in (?:england|scotland|wales|ireland)/, MONTH_FIRST = /\binc\b|\bllc\b|\bsales tax\b|\bzip\b/
function dayOf(all: readonly Run[]): Found | undefined {
  const english = all.some((r) => /\bdelivery (?:note|docket|ticket)\b/.test(r.b)), first = all.some((r) => DAY_FIRST.test(r.b)), month = all.some((r) => MONTH_FIRST.test(r.b))
  for (const set of [DAY, DAY_DONE]) {
    const got: Array<{ r: Run; v: { day: string; two: string } }> = []
    for (const r of all) { if (OTHER.test(r.b)) continue; const cut = labelled(r, set), x = cut === null ? null : beside(all, r, cut, (q) => dayAt(q.t)); if (x) got.push(x) }
    const days = new Set(got.map((g) => g.v.day)); if (days.size > 1) return undefined
    if (got.length) { const { v, r } = got[0]; if (!v.two || !english) return { v: v.day, sure: true, ...place(r) }; return first && !month ? { v: v.day, sure: false, ...place(r) } : undefined }
  }
  return undefined
}

function totalOf(all: readonly Run[]): NoteRead['total'] {
  const near = (test: (r: Run) => boolean): Array<{ r: Run; v: { n: number; money: string }; label: Run }> => all.flatMap((r) => { if (!test(r)) return []; const x = beside(all, r, r.t.length, (q) => amountOf(q.t)); return x ? [{ ...x, label: r }] : [] })
  // The label is all that its run says: "Total toneladas" is of something else.
  const got = near((r) => TOTAL.exec(r.b)?.[0].length === r.b.length); if (!got.length || new Set(got.map((g) => g.v.n)).size > 1) return undefined
  const { r, v, label } = got[0], net = near((x) => NET.test(x.b)), tax = near((x) => TAX.test(x.b)), sums = net.some((a) => tax.some((b) => Math.abs(a.v.n + b.v.n - v.n) < 0.015))
  // The one that is called total is the one without VAT: how much it is in all is not said.
  if (!sums && (net.some((a) => a.v.n >= v.n) || all.some((x) => WITHOUT_TAX.test(x.b)))) return undefined
  const signs = new Set(all.map((x) => amountOf(x.t)?.money || moneyIn(x.t)).filter((m) => m && m !== '$')), money = moneyIn(label.t) || (v.money !== '$' ? v.money : '') || (signs.size === 1 ? [...signs][0] : '')
  // A sign of dollars is of many countries: which one, only when it is said.
  return { v: v.n, money: v.money === '$' && money !== 'USD' ? '$' : money, sure: sums || /ttc|iva|vat|mwst|brutto/.test(label.b), ...place(r) }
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
  const all = pages.flatMap((l, i) => l.map((w): Run => ({ ...w, page: i + 1, b: bare(w.t) }))); if (!all.length) return { is: 'scan' }
  if (!isNote(all.map((r) => r.t))) return { is: 'other' }
  const supplier = supplierOf(all), number = numberOf(all), day = dayOf(all), total = totalOf(all)
  return { is: 'note', ...(supplier ? { supplier } : {}), ...(number ? { number } : {}), ...(day ? { day } : {}), ...(total ? { total } : {}) }
}
