// ─── What a version costs ────────────────────────────────────────────────────
// Pure. Quantities of the two versions by the prices the person wrote. An
// amount is an estimate, and there is one only when the two quantities measure
// the same thing: a wall whose volume was read in one version and not in the
// other is not a wall somebody saved.

import type { QuantityRow } from '../../compare/quantity-deltas'
import type { Cost, CostLine, NoCost, Price, PriceList } from './cost-types'
import type { Round } from './types'

/** Over this it is a slip of the keyboard, not a price. */
export const MAX_PRICE = 1e8
const MAX_CLASSES = 300

/** IfcWallStandardCase and IfcWall are one thing for who pays: exporters change one for the other between versions. */
export const priceKey = (ifcClass: string): string => ifcClass.toUpperCase().replace(/(?:STANDARD|ELEMENTED)CASE$/, '')

// ── Prices ────────────────────────────────────────────────────────────────────

export const isCurrency = (c: unknown): c is string => {
  if (typeof c !== 'string' || !/^[A-Z]{3}$/.test(c)) return false
  const all = (Intl as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('currency')
  return !all?.length || all.includes(c)
}
const isPrice = (v: unknown): v is Price => { const p = v as Price; return !!p && typeof p === 'object' && (p.unit === 'unit' || p.unit === 'm3') && typeof p.price === 'number' && Number.isFinite(p.price) && p.price >= 0 && p.price <= MAX_PRICE }

/** What can be read of a price list. Null when there is no currency or no price in it. */
export function readPrices(v: unknown): PriceList | null {
  const l = v as PriceList
  if (!l || typeof l !== 'object' || !isCurrency(l.currency) || !l.prices || typeof l.prices !== 'object') return null
  const ok = Object.entries(l.prices).filter(([k, p]) => /^IFC[A-Z0-9_]{2,60}$/i.test(k) && isPrice(p)).slice(0, MAX_CLASSES)
  return ok.length ? { currency: l.currency, prices: Object.fromEntries(ok.map(([k, p]) => [priceKey(k), { unit: p.unit, price: p.price }])), updated: typeof l.updated === 'string' ? l.updated : '' } : null
}

export type ParsedPrice = { ok: true; value: number } | { ok: false; why: 'empty' | 'ambiguous' | 'not-a-price' | 'too-big' }

/**
 * A price as people write it: "1.234,56", "1,234.56", "12,5", "1 234 €".
 * "1.234" is one thing in Madrid and another in London: it is refused, never guessed.
 */
export function parsePrice(text: string): ParsedPrice {
  const t = text.normalize('NFKC').trim().replace(/^(?:[A-Z]{3}|\p{Sc})\s*|\s*(?:[A-Z]{3}|\p{Sc})$/gu, '').replace(/[’`´]/g, "'")
  if (!t) return { ok: false, why: 'empty' }
  const no: ParsedPrice = { ok: false, why: 'not-a-price' }
  // Spaces and apostrophes only ever part thousands.
  const spaced = /[\s']/.test(t)
  if (spaced && !/^\d{1,3}(?:[\s']\d{3})+(?:[.,]\d+)?$/.test(t)) return no
  const s = t.replace(/[\s']/g, '')
  if (!/^\d[\d.,]*$/.test(s) || /[.,]$/.test(s)) return no
  const dots = s.split('.').length - 1, commas = s.split(',').length - 1
  const thousands = (sep: string, x: string): boolean => new RegExp(`^\\d{1,3}(?:\\${sep}\\d{3})+$`).test(x)
  let plain: string
  if (dots && commas) {
    const dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',', sep = dec === '.' ? ',' : '.', [whole, part, ...more] = s.split(dec)
    if (more.length || !thousands(sep, whole)) return no
    plain = `${whole.split(sep).join('')}.${part}`
  } else if (dots + commas > 1) {
    const sep = dots ? '.' : ','
    if (!thousands(sep, s)) return no
    plain = s.split(sep).join('')
  } else if (dots + commas === 1) {
    const [whole, part] = s.split(/[.,]/)
    // Three digits after one separator, and before it what could be thousands.
    if (part.length === 3 && !spaced && /^[1-9]\d{0,2}$/.test(whole)) return { ok: false, why: 'ambiguous' }
    plain = `${whole}.${part}`
  } else plain = s
  const value = Number(plain)
  return !Number.isFinite(value) ? no : value > MAX_PRICE ? { ok: false, why: 'too-big' } : { ok: true, value }
}

// ── Money ─────────────────────────────────────────────────────────────────────

/** Cents, or whole yens. */
const decimals = (currency: string): number => { try { return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2 } catch { return 2 } }
/** Half away from zero, and never "-0". */
const money = (n: number, digits: number): number => { const k = 10 ** digits; return (Math.sign(n) * Math.round(Math.abs(n) * k * (1 + Number.EPSILON))) / k || 0 }

/** An estimate as it is said: three figures and no cents, so it does not look measured to the euro. The data keeps the number. */
export function roughly(n: number): number {
  const a = Math.abs(n), k = 10 ** Math.max(0, Math.floor(Math.log10(a || 1)) - 2)
  return a < 1 ? money(n, 2) : (Math.sign(n) * Math.round(a / k) * k) || 0
}
/** "−1640 €", "+250 €". */
export function moneyText(n: number, currency: string, lang: string): string {
  const x = roughly(n), sign = x > 0 ? '+' : ''
  try { return `${sign}${x.toLocaleString(lang, { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: Math.abs(x) < 1 ? 2 : 0 })}`.replace(/^-/, '−') } catch { return `${sign}${x.toLocaleString(lang)} ${currency}`.replace(/^-/, '−') }
}

// ── The cost ──────────────────────────────────────────────────────────────────

/** Standard cases join their class before anything is added up. */
function joined(rows: readonly QuantityRow[]): QuantityRow[] {
  const by = new Map<string, QuantityRow>()
  for (const r of rows) {
    const k = priceKey(r.ifcClass), a = by.get(k)
    // The plain class gives the name: "IfcWall", whichever came first.
    if (!a) { by.set(k, { ...r, ifcClass: r.ifcClass.slice(0, k.length) }); continue }
    const sum = (x: number | undefined, y: number | undefined): number | undefined => (x === undefined || y === undefined ? undefined : x + y)
    by.set(k, {
      ...a, countBefore: a.countBefore + r.countBefore, countAfter: a.countAfter + r.countAfter, volumeBefore: a.volumeBefore + r.volumeBefore, volumeAfter: a.volumeAfter + r.volumeAfter,
      volumeMeasured: a.volumeMeasured + r.volumeMeasured, volumeTotal: a.volumeTotal + r.volumeTotal, measuredBefore: sum(a.measuredBefore, r.measuredBefore), measuredAfter: sum(a.measuredAfter, r.measuredAfter), sameUnmeasured: !!a.sameUnmeasured && !!r.sameUnmeasured,
      ...(a.twiceBefore || r.twiceBefore || a.twiceAfter || r.twiceAfter ? { twiceBefore: (a.twiceBefore ?? 0) + (r.twiceBefore ?? 0), twiceAfter: (a.twiceAfter ?? 0) + (r.twiceAfter ?? 0) } : {}),
    })
  }
  return [...by.values()]
}

function lineOf(r: QuantityRow, price: Price | null, digits: number): CostLine {
  const lost = r.volumeTotal - r.volumeMeasured
  // A row from before the count per version: at most these, and never enough to give an amount.
  const missing = { before: r.measuredBefore === undefined ? Math.min(lost, r.countBefore) : r.countBefore - r.measuredBefore, after: r.measuredAfter === undefined ? Math.min(lost, r.countAfter) : r.countAfter - r.measuredAfter }
  const line: CostLine = { ifcClass: r.ifcClass, countBefore: r.countBefore, countAfter: r.countAfter, volumeBefore: r.volumeBefore, volumeAfter: r.volumeAfter, price, amount: null, missing, ...(r.twiceBefore || r.twiceAfter ? { twice: { before: r.twiceBefore ?? 0, after: r.twiceAfter ?? 0 } } : {}) }
  if (!price) return { ...line, why: 'no-price' }
  if (price.unit === 'unit') return { ...line, amount: money((r.countAfter - r.countBefore) * price.price, digits) }
  if (r.volumeTotal > 0 && !r.volumeMeasured) return { ...line, why: 'not-measured' }
  const amount = money((r.volumeAfter - r.volumeBefore) * price.price, digits)
  if (!lost) return { ...line, amount }
  return { ...line, amount: r.sameUnmeasured && missing.before === missing.after ? amount : null, why: 'partly' }
}

/** Something is different, or may be and was not seen. */
export const lineChanged = (l: CostLine): boolean => l.countBefore !== l.countAfter || Math.abs(l.volumeAfter - l.volumeBefore) >= 0.001 || l.missing.before !== l.missing.after || (l.why === 'partly' && l.amount === null)

/** `total` adds the amounts to the cent; on screen both go through `moneyText`. */
export function costOf(rows: readonly QuantityRow[], prices: PriceList | undefined): Cost {
  const list = readPrices(prices), digits = list ? decimals(list.currency) : 2
  const lines = joined(rows).map((r) => { const k = priceKey(r.ifcClass); return lineOf(r, list && Object.prototype.hasOwnProperty.call(list.prices, k) ? list.prices[k] : null, digits) })
    .sort((a, b) => Math.abs(b.amount ?? 0) - Math.abs(a.amount ?? 0) || Number(lineChanged(b)) - Number(lineChanged(a)))
  const said = lines.flatMap((l) => l.amount ?? [])
  return { currency: list?.currency ?? '', lines, total: said.length ? money(said.reduce((n, x) => n + x, 0), digits) : null, left: lines.filter((l) => l.amount === null && lineChanged(l)).length }
}

/** The cost of a round, or why there is none. `retyped`: elements that changed class, which look like one less here and one more there. */
export function roundCost(r: Pick<Round, 'model' | 'quantities'>, prices: PriceList | undefined): { cost: Cost; why: null; retyped: number } | { cost: null; why: NoCost; retyped: number } {
  const retyped = r.model.byKind.type_changed ?? 0
  if (r.model.failure || !r.quantities) return { cost: null, why: 'no-model', retyped }
  return r.model.notCompared.unreadable > 0 ? { cost: null, why: 'unreadable', retyped } : { cost: costOf(r.quantities, prices), why: null, retyped }
}
