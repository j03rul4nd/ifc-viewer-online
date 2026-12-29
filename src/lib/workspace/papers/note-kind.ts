// Which paper it is: a delivery note, an invoice or a credit note. By its title,
// that is the largest of the lines that say one of those names and nothing else.
// An invoice names the delivery notes that it charges, and it is still an invoice.

import { amountOf, close, dayAt, isNote, NO, NUMBER, priced } from './note-words'
import type { Run } from './phrases'

export type Kind = 'note' | 'invoice' | 'credit'

const NOTE = 'albara(?:n|nes)?(?: de (?:entrega|venta|salida|lliurament|sortida))?(?: (?:valorad[oa]|sin valorar|valorat|original|copia))?|nota de entrega|nota de lliurament|nota di consegna|delivery (?:note|docket|ticket)|docket|lieferschein|bon de livraison|bordereau de livraison|b\\.?l\\.?(?= ?n)|documento di trasporto(?: ?\\(?d\\.?d\\.?t\\.?\\)?)?|d\\.?d\\.?t\\.?|bolla(?: di (?:consegna|accompagnamento))?|guia de (?:remessa|transporte|entrega)'
// A corrected invoice may be more or less than the first one: it is an invoice, as it calls itself.
const CREDIT = 'abono|abonament|factura (?:de abono|abono|d.abonament)|nota de (?:abono|credito|credit)|credit (?:note|memo|invoice)|gutschrift|avoir|facture d.avoir|note de credit|nota di (?:credito|accredito)'
const INVOICE = 'factura(?: (?:rectificativa|simplificada|electronica|ordinaria|completa))?|(?:tax |vat |sales )?invoice|rechnungskorrektur|rechnung|facture|fattura(?: (?:immediata|differita|elettronica|accompagnatoria))?|fatura(?: retificativa| ?-? ?recibo)?'
/** Papers with amounts that nobody owes yet, or that are another thing. */
const OTHER = 'presupuesto|pressupost|oferta|(?:factura |fattura |fatura |facture )?pro ?-?forma(?: invoice|rechnung|-rechnung)?|proformarechnung|pedido|comanda|purchase order|order confirmation|quotation|quote|estimate|angebot|auftragsbestatigung|bestellung|kostenvoranschlag|devis|bon de commande|preventivo|ordine|orcamento|encomenda|contrato|contracte|contract|statement|mahnung|recibo|receipt|ricevuta'
/** After its name: nothing, or its number and its day. */
const TAIL = `(?:\\s*[-–:]?\\s*(?:${NO})?\\s*:?\\s*(?:[a-z]{0,6}[-/. ]?\\d[a-z0-9]*(?:[-/.][a-z0-9]+)*)?)(?:\\s*(?:[-–·|,]|de fecha|fecha:?|data:?|date:?|dated|datum:?|vom|du|del?|of|di)\\s*(.+))?$`
const only = (words: string): RegExp => new RegExp(`^(?:(?:${NO})\\s*(?:de |del |de la |d'|della |da )?)?(${words})${TAIL}`)
const HEADS: ReadonlyArray<readonly [Kind | 'other', RegExp]> = [['credit', only(CREDIT)], ['other', only(OTHER)], ['invoice', only(INVOICE)], ['note', only(NOTE)]]
const HEAD_DE = /^(lieferschein|rechnung|gutschrift)s?\s*-?\s*(?:nr\.?|nummer)\b/

interface Head { is: Kind | 'other'; r: Run; /** Only its name, and nothing after. */ alone: boolean }
function headOf(r: Run): Pick<Head, 'is' | 'alone'> | null {
  const b = close(r.b), de = HEAD_DE.exec(b); if (de) return { is: de[1] === 'lieferschein' ? 'note' : de[1] === 'rechnung' ? 'invoice' : 'credit', alone: false }
  for (const [is, re] of HEADS) { const m = re.exec(b); if (!m) continue; const tail = m[2]?.trim(); return tail && !dayAt(tail) ? null : { is, alone: m[1].length >= b.length - 1 } }
  return null
}
/** Null: it is none of the three. Without `kind`: one of them, and which one is not sure. `weak`: a cell of the paper says only the name, as small as the rest; it is one if it has a number. */
export function kindOf(all: readonly Run[]): { kind?: Kind; weak?: true } | null {
  const heads = all.flatMap((r): Head[] => { const h = headOf(r); return h && !priced(all, r) ? [{ ...h, r }] : [] })
  const usual = all.map((r) => r.h).sort((a, b) => a - b)[Math.floor(all.length / 2)] ?? 0, named = heads.filter((h) => h.is !== 'other'), high = Math.max(0, ...named.map((h) => h.r.h))
  // The name of another paper counts only as its title: "Pedido" is written in the box of any delivery note.
  if (heads.some((h) => h.is === 'other' && h.r.h > usual * 1.15 && h.r.h > high * 1.15)) return null
  if (!named.length) return isNote(all.map((r) => r.t)) ? {} : null
  const top = named.filter((h) => h.r.h > high / 1.15), kinds = new Set(top.map((h) => h.is)), large = high > usual * 1.15
  // Two names of the same size: the title is the one that goes first, if both are larger than what is around.
  if (kinds.size > 1 && !large) return {}
  return { kind: [...top].sort((a, b) => a.r.page - b.r.page || a.r.y - b.r.y)[0].is as Kind, ...(!large && top.every((h) => h.alone) ? { weak: true as const } : {}) }
}

const WORDS: Readonly<Record<Kind, string>> = { note: NOTE, invoice: INVOICE, credit: CREDIT }
const numbered = (k: Kind): RegExp[] => [new RegExp(`^${NO}\\s*(?:de |del |de la |d'|della |da )?(?:${WORDS[k]})\\b\\s*:?\\s*`), new RegExp(`^(?:${WORDS[k]})s?\\s*[-–]?\\s*(?:${NO})?\\s*:?\\s*`)]
/** How the number of each one is called. The one of an invoice is never the one of a delivery note that it names. */
export const NUMBER_OF: Readonly<Record<Kind, readonly RegExp[]>> = { note: [...NUMBER, ...numbered('note')], invoice: numbered('invoice'), credit: numbered('credit') }

const CODE = '[A-Z]{0,6}[-/.]?\\d[A-Z\\d]*(?:[-/.][A-Z\\d]+)*'
const NAMES = new RegExp(`(?:^|[\\s(,;:])(?:albar[aà]n?(?:es|ns|s)?(?: de (?:entrega|lliurament))?|notas? de entrega|not[ae] di consegna|delivery (?:notes?|dockets?|tickets?)|lieferscheine?(?: ?-? ?nr\\.?)?|b(?:on|ons) de livraison|d\\.?d\\.?t\\.?|guias? de (?:remessa|transporte|entrega))\\s*(?:(?:${NO})\\s*:?\\s*)?:?\\s*(${CODE}(?:(?: ?, ?| ?; ?| y | i | e | et | und | and )${CODE})*)(?=$|[\\s,;.)·|-])`, 'gi')
/** The delivery notes that an invoice names, each one once and as it writes them. A day, an amount or a quantity is not one. */
export function namesIn(all: readonly Run[], own: string | undefined): string[] {
  const out = new Map<string, string>()
  for (const r of all) for (const m of r.t.normalize('NFD').replace(/\p{M}/gu, '').matchAll(NAMES)) for (const c of m[1].split(/ ?[,;] ?| y | i | e | et | und | and /i)) { const v = c.replace(/[.\-/]+$/, ''); if ((v.match(/\d/g) ?? []).length >= 3 && !dayAt(v) && !amountOf(v) && v !== own && !out.has(v.toUpperCase())) out.set(v.toUpperCase(), v) }
  return [...out.values()]
}
