// The amounts of a paper: what it is in all, and what it is without its taxes.
// Each one by the words that are beside it, in one piece with them or not. Two
// that disagree give none, and one without taxes is never said as the total. Pure.

import type { Kind } from './note-kind'
import type { Found, FoundMoney } from './note'
import { AMOUNTS_OF_THINGS, amountAt, amountOf, CARRY, COLUMN, isNone, isWith, LESS, MONEY, moneyIn, NET, NET_SAID, OF_PRICES, PART, priced, TAX, TOTAL, UNIT } from './note-words'
import { partOf, sameLine, type Run } from './phrases'

interface Said { n: number; money: string; r: Run; label: Run; /** What its label is, in small letters. */ b: string; /** Said with its taxes, or without them, beside it. */ with: boolean; none: boolean; /** The other amounts of its line, from left to right. */ row?: number[] }
const place = (r: Run): Pick<Found, 'page' | 'box'> => ({ page: r.page, box: [r.x, r.y, r.w, r.h] })
/** Dots, spaces, lines: what goes between a name and its amount. */
const LEADER = /^(?:[\s.:·_…=]|-{3,}|–{2,})*/
const cents = (a: number): number => Math.round(Math.abs(a) * 100)
const near = (a: number, b: number, by = 2): boolean => Math.abs(Math.round(a * 100) - Math.round(b * 100)) <= by

/** What is written after an amount, in its own line. Null: it is not money, or nobody knows what it is. */
function after(b: string): { with: boolean; none: boolean } | null {
  const s = b.replace(/^[\s.,;()+·-]+|[\s.,;()·*]+$/g, ''); if (!s) return { with: false, none: false }
  if (CARRY.test(b) || UNIT.test(s)) return null
  const none = isNone(b), w = isWith(b); return none !== w ? { with: w, none } : null
}
const headed = (all: readonly Run[], label: Run): boolean => all.some((x) => x !== label && x.page === label.page && sameLine(x, label) && COLUMN.test(x.b.replace(/[\s:.]+$/, '')))

/** The amount of a label: in its own words, to its right, or under it when it is not the head of a table. */
function amountOfLabel(all: readonly Run[], label: Run, long0: number): Said | null {
  // "Subtotal EUR": the money may be a part of the name, unless it is of the amount.
  const cur = /^ ?\(?(?:eur|euros?|gbp|usd|chf|€|£|\$)\)?(?=$|[\s:.])/.exec(label.b.slice(long0)), long = cur && !amountAt(label.t.slice(long0).trim()) ? long0 + cur[0].length : long0
  const raw = label.t.slice(long), lead = LEADER.exec(raw)![0].length, rest = raw.slice(lead), b = label.b.slice(0, long).trim(), base = { label, b, with: isWith(label.b.slice(0, long)), none: isNone(label.b.slice(0, long)) }
  // The sign of the money may stand alone; one of less alone, nobody knows of whom it is.
  const right = all.filter((x) => x !== label && x.page === label.page && sameLine(x, label) && x.x >= label.x + label.w - 0.005 && !/^(?:[€£$.:·_…= ]|eur)+$/.test(x.b)).sort((x, y) => x.x - y.x)
  if (right[0] && /^[-−–(]+$/.test(right[0].t)) return null
  const said = (a: NonNullable<ReturnType<typeof amountAt>>, r: Run, tail: string): Said | null => { const w = after(tail); return w ? { ...base, n: a.n, money: a.money, r, with: base.with || w.with, none: base.none || w.none } : null }
  if (rest) {
    const a = amountAt(rest); if (!a || (a.loose && !/:/.test(raw.slice(0, lead)))) return null
    return said(a, partOf(label, long + lead, a.long), `${label.b.slice(long + lead + a.long)} ${right[0] && !amountOf(right[0].t) ? right[0].b : ''}`)
  }
  if (right.length) {
    const l = right.map((r) => ({ r, a: amountAt(r.t) })), first = l[0]
    if (first.a) {
      const amounts = l.filter((x) => x.a && x.a.long === x.r.t.length), far = first.r.x - label.x - label.w > 0.4
      if (amounts.length > 1) {
        // A line of sums: base, tax and total. The last one is the total only if the others make it.
        const n = amounts.map((x) => x.a!.n), last = n[n.length - 1], others = n.slice(0, -1); if (new Set(n.map(cents)).size > 1 && !near(others.reduce((s, v) => s + v, 0), last)) return null
        const z = amounts[amounts.length - 1]; return { ...base, n: last, money: z.a!.money, r: z.r, row: n }
      }
      if (far && under(all, label)) return null
      const tail = l[1] && l[1].r.x - first.r.x - first.r.w < 0.12 ? l[1].r.b : ''
      return said(first.a, partOf(first.r, 0, first.a.long), `${first.r.b.slice(first.a.long)} ${tail && (UNIT.test(tail) || CARRY.test(tail) || isNone(tail) !== isWith(tail)) ? tail : ''}`)
    }
    // Something else is there, and what is under it may be of another label.
    if (/\d/.test(first.r.t) && !TAX.test(first.r.b) && first.r.x - label.x - label.w < 0.4) return null
  }
  if (headed(all, label)) return null
  const u = under(all, label); return u ? said(u.a, partOf(u.r, 0, u.a.long), u.r.b.slice(u.a.long)) : null
}
function under(all: readonly Run[], label: Run): { r: Run; a: NonNullable<ReturnType<typeof amountAt>> } | null {
  const over = (r: Run, top: Run): boolean => r.page === top.page && r.y > top.y + top.h * 0.4 && r.y - top.y < Math.max(top.h, r.h) * 3.2
  const l = all.filter((r) => over(r, label) && r.x < label.x + label.w + 0.01 && r.x + r.w > label.x - 0.01).sort((a, b) => a.y - b.y), r = l[0], a = r && amountAt(r.t); if (!r || !a) return null
  // Two amounts one over the other are a column of lines.
  return all.some((x) => over(x, r) && x.x < r.x + r.w && x.x + x.w > r.x && amountOf(x.t)) ? null : { r, a }
}

/** "El importe total de este albarán asciende a 2.178,00 €": only said so, never any total that is in a sentence. */
const SENTENCE = new RegExp(`(?:^|[.;] )(?:(?:el|l'|le|la|der|die|the|il|o) ?)?(?:(?:importe|import|montant|valor|importo) total(?:e)?|total(?: (?:amount|value|price))?|gesamtbetrag|gesamtsumme|totale) (?:de este|de esta|del presente|de la presente|del|de la|d'aquest|d'aquesta|de ce|de cette|dieses|dieser|des|der|of this|of the|di questo|di questa|deste|desta|do|da) (?:presente )?(?:albaran?|factura|abono|abonament|nota de entrega|documento?|bon de livraison|facture|avoir|lieferscheins?|rechnung|gutschrift|delivery note|invoice|credit note|documento di trasporto|fattura|nota di credito|guia de (?:remessa|transporte)|guia|fatura|nota de credito) (?:asciende a|es de|es|son|puja a|s'eleve a|est de|betragt|is|comes to|amounts to|ammonta a|e di|ascende a|e de) ?:? ?`)
function sentences(all: readonly Run[]): Said[] {
  return all.flatMap((r) => {
    const m = SENTENCE.exec(r.b); if (!m) return []
    const at = m.index + m[0].length, a = amountAt(r.t.slice(at)); if (!a) return []
    const w = after(r.b.slice(at + a.long).split(/[.;] /)[0]); return w ? [{ n: a.n, money: a.money, r: partOf(r, at, a.long), label: r, b: '', ...w }] : []
  })
}

export function moneyOf(all: readonly Run[], kind: Kind | null | undefined): { total?: FoundMoney; net?: FoundMoney } {
  const by = (re: RegExp): Said[] => all.flatMap((r) => { const m = re.exec(r.b), x = m ? amountOfLabel(all, r, m[0].length) : null; return x ? [x] : [] })
  // A paper of tonnes and pieces, without a price: its total is of them.
  if (all.some((r) => AMOUNTS_OF_THINGS.test(r.b)) && !all.some((r) => MONEY.test(r.b) || NET.test(r.b) || TAX.test(r.b))) return {}
  // What an invoice calls the total of a delivery note is only a part of it.
  const totals = [...by(TOTAL).filter((t) => kind !== 'invoice' || !/albar|lieferschein|livraison|delivery|guia|entrega/.test(t.b)), ...sentences(all)], taxes = by(TAX), nets = by(NET).filter((n) => !TAX.test(n.b)), tax = taxes.reduce((s, t) => s + t.n, 0), parts = nets.filter((n) => !PART.test(n.b))
  // One said without its taxes beside it is of the others.
  const none = totals.filter((t) => t.none && !t.with), full = totals.filter((t) => !t.none)
  const adds = (v: number): boolean => { const sum = (l: readonly Said[]): number => l.reduce((s, x) => s + x.n, 0); return !!taxes.length && (nets.some((a) => near(a.n + tax, v) || taxes.some((t) => near(a.n + t.n, v))) || near(sum(parts) + tax, v, 3)) }
  const signs = new Set(all.map((x) => amountAt(x.t)?.money || moneyIn(x.t)).filter((m) => m && m !== '$'))
  const moneyFor = (s: Said): string => { const m = moneyIn(s.b) || (s.money !== '$' ? s.money : '') || (signs.size === 1 ? [...signs][0] : ''); return s.money === '$' && m !== 'USD' ? '$' : m }
  /** A credit is money that goes back. Written without its sign it is one all the same, and it is marked. */
  const found = (s: Said, sure: boolean, n = s.n): FoundMoney => { const back = kind === 'credit' && n > 0; return { v: back ? -n : n, money: moneyFor(s), sure: sure && !back, ...place(s.r) } }

  let total: Said | undefined, sure = false
  const values = [...new Set(full.map((t) => Math.round(t.n * 100)))].sort((a, b) => Math.abs(a) - Math.abs(b)), pick = (c: number): Said => full.filter((t) => Math.round(t.n * 100) === c).sort((a, b) => Number(b.with) - Number(a.with))[0]
  let plain: Said | undefined
  if (values.length === 1) total = pick(values[0])
  // "Total" and "Total a pagar", and what is between them is the tax: the first one is without it.
  else if (values.length === 2 && taxes.length && near(values[0] / 100 + tax, values[1] / 100) && !full.some((t) => t.with && Math.round(t.n * 100) === values[0])) { total = pick(values[1]); plain = pick(values[0]) }
  if (total) {
    const t = total, sums = !!plain || adds(t.n) || (!!t.row && t.row.length === 3), whole = t.with || full.some((x) => x.with && x.n === t.n)
    const excluded = all.filter((r) => isNone(r.b) && !NET.test(r.b) && !TAX.test(r.b)), prices = all.some((r) => isNone(r.b) && OF_PRICES.test(r.b))
    // Something was taken off after it: what is called total is not what it is in all.
    const less = all.some((d) => LESS.test(d.b) && (d.page > t.label.page || (d.page === t.label.page && d.y > t.label.y + t.label.h * 0.5)) && (/\d[.,]\d\d(?!\d)/.test(d.b) || priced(all, d)))
    if (less) total = undefined
    else if (!sums && nets.some((a) => cents(a.n) > cents(t.n) || (cents(a.n) === cents(t.n) && !whole))) total = undefined
    else if (!sums && !whole && excluded.length) { total = undefined; if (!prices && !nets.length) plain = t }
    sure = sums || whole
  }
  const some = [...none, ...parts, ...nets.filter((n) => PART.test(n.b) && total && near(n.n + tax, total.n) && taxes.length)], of = new Set(some.map((s) => Math.round(s.n * 100)))
  let net = of.size === 1 ? some[0] : total && taxes.length ? some.find((s) => near(s.n + tax, total!.n)) : undefined, clear = !!net && (net.none || NET_SAID.test(net.b))
  if (!net && !of.size && plain) { net = plain; clear = !!total }
  return { ...(total ? { total: found(total, sure) } : {}), ...(net ? { net: found(net, clear) } : {}) }
}
