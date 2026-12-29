// The words that a delivery note uses to say what each thing of it is, in seven
// languages, and how days and amounts are written. Everything is compared
// without accents and in small letters.

import { flat, sameLine, type Run } from './phrases'

export const bare = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Without one of these it is another paper, and nothing is read of it. "L I E F E R S C H E I N" too. */
const IS_NOTE = /\balbara(?:n|nes|)\b|\bdelivery (?:note|docket|ticket)\b|\blieferschein|\bbon de livraison\b|\bdocumento di trasporto\b|\bbolla (?:di (?:consegna|accompagnamento)|n)|\bd\.?d\.?t\.?\s*n|\bguia de (?:remessa|transporte|entrega)\b|\bnota de entrega\b|\bnota di consegna\b/
/** "l i e f e r": each letter by itself is one word. */
export const close = (s: string): string => (/^(?:\w ){3,}\w$/.test(s) ? s.replace(/ /g, '') : s)
export const isNote = (texts: readonly string[]): boolean => texts.some((t) => IS_NOTE.test(close(bare(t))))

export const NO = '(?:(?:nummer|numer[oe]?|number|num\\.?|nr\\.?|no\\.?|n\\.?[º°]\\.?|n\\.|n(?= )|#)(?![a-z]))'
/** Something else has a number and a day too: an order, a client, a lorry. */
export const OTHER = /pedido|order|bestell|commande|auftrag|kunden|customer|cliente?\b|client\b|ordine|encomenda|comanda|kommission|referenc|\bpo\b|matricula|vencimiento|due date|echeance|scadenza|vat|\biva\b|nif|cif|telefon|\btel|telf|hora|seite|page|pagina|impres|printed|gedruckt/
export const NUMBER: RegExp[] = [
  new RegExp(`^${NO}\\s*(?:de |del |d')?(?:albara|albaran|bon|bl|guia|ddt|bolla|documento)\\b\\s*:?\\s*`), new RegExp(`^albara(?:n)?(?: de entrega| de lliurament)?\\s*${NO}?\\s*:?\\s*`), new RegExp(`^(?:delivery (?:note|docket|ticket)|docket)\\s*${NO}?\\s*:?\\s*`),
  /^lieferschein\s*-?\s*(?:nr\.?|nummer)?\s*:?\s*/, new RegExp(`^(?:bon de livraison|b\\.?l\\.?)\\s*${NO}?\\s*:?\\s*`), new RegExp(`^(?:documento di trasporto|d\\.?d\\.?t\\.?|bolla(?: di consegna)?)\\s*${NO}?\\s*:?\\s*`), new RegExp(`^guia de (?:remessa|transporte|entrega)\\s*${NO}?\\s*:?\\s*`), new RegExp(`^not[ae] (?:de entrega|de lliurament|di consegna)\\s*${NO}?\\s*:?\\s*`),
]
/** Alone it says little, but on a delivery note it is the number of the note. */
export const NUMBER_BARE = /^(?:numero|nummer|number|num\.?|n[º°]\.?|nr\.?)\s*:?\s*/
/** The first ones are the day of the paper; the others, the day it was delivered. */
export const DAY: RegExp[] = [/^(?:fecha|data|date|datum)(?: (?:del?|de l'|du|des|of)? ?(?:albaran?|documento?|delivery note|lieferscheins?|bon|issue|emision|emissao|emissione|expedicio|expedicion|envio))?\s*:?\s*/, /^(?:vom|issued|emitido el|emes el)\s*:?\s*/]
export const DAY_DONE: RegExp[] = [/^(?:fecha de (?:entrega|suministro)|data (?:de lliurament|di consegna|de entrega)|date de livraison|delivery date|date delivered|lieferdatum|liefertag)\s*:?\s*/, /^(?:entregado el|lliurat el|delivered on|livre le|geliefert am|consegnato il|entregue (?:em|a))\s*/]
/** The day of an invoice: not the one it was delivered, nor the last one to pay. */
export const DAY_INVOICE: RegExp[] = [/^(?:fecha|data|date|datum)(?: (?:del?|de l'|de la|du|des|of|da|della)? ?(?:factura|facture|facturation|fattura|fatura|invoice|abono|abonament|avoir|issue|emision|emissao|emissione|expedicio|expedicion|documento?|nota de credito|credit note))?\s*:?\s*/, /^(?:invoice date|credit note date|rechnungsdatum|gutschriftsdatum|belegdatum|issued|emitid[oa] el)\s*:?\s*/, /^vom\s*:?\s*/]

// ── Amounts and what they are called ─────────────────────────────────────────
const VAT = '(?:i\\.?v\\.?a\\.?|vat|tva|mwst\\.?|ust\\.?|mehrwertsteuer|umsatzsteuer|igic|impuestos|impostos|taxes|tax)'
/** With its taxes, said beside the amount or in its name. */
const WITH = `\\b(?:ttc|t\\.t\\.c\\.|brutto|(?:con|amb|com) ${VAT}(?: incluid[oa]| inclos)?|${VAT} (?:incluid[oa]s?|incl\\.?|inclos(?:es|a|os)?|inclus[oa]s?|inclusive|compresa|comprise|included)|(?:incl?\\.?|including|inklusive|inkl\\.?|einschl\\.?|toutes) (?:\\d+(?:[.,]\\d+)? ?% ?)?${VAT}(?: comprises)?)`
/** Without them. */
const NONE = `(?:\\b(?:h\\.t\\.|ht\\b|hors taxes?|(?:sin|sense|sem|senza|ohne|zzgl\\.?|exkl\\.?|excl\\.?|excluding|exclusive of|ex\\.?|plus|mas|piu|hors) (?:\\d+(?:[.,]\\d+)? ?% ?)?(?:gesetzl(?:icher|\\.)? ?)?${VAT}|${VAT} (?:no|nao|non) (?:inclu[a-z]*|inclos[a-z]*|compris[ea]?|compres[ao])|${VAT} (?:esclus[ao]|excl[a-z.]*|exclos[a-z]*|a parte|aparte))|\\+ ?(?:\\d+(?:[.,]\\d+)? ?% ?)?${VAT})`
const CUR = '(?:eur|euros?|gbp|usd|chf|€|£|\\$)', PAPER = "(?:(?:del? |de la |de l'|d'|della? |del |da |do |des |der |du |a )?(?:nota de entrega|nota de credito|nota di credito|nota de credit|credit note|bon de livraison|albaran?|documento?|factura|facture|fattura|fatura|rechnung|lieferscheins?|nota|note|bon|invoice|delivery note|guia|abono|abonament|avoir|credito|credit|general|generale?))"
/** What is to be paid is a total too: when it is not the same as the other one, neither of them is said. */
const PAY = "a pagar|importe a pagar|import a pagar|valor a pagar|liquido a (?:pagar|percibir)|liquid a (?:pagar|percebre)|neto a pagar|zu zahlen(?:der betrag)?|zahlbetrag|net a payer|amount (?:due|payable)|to pay|total to pay|balance due|netto a pagare|da pagare"
export const TOTAL = new RegExp(`^(?:total(?:e)?(?:[ ,]+(?:${PAPER}|a pagar|a pagare|due|amount|amount due|payable|to pay|${CUR}|${WITH}))*|(?:importe|import|importo|valor|montant|importo) total(?:e)?(?: (?:${PAPER}|a pagar|a pagare|${WITH}))*|grand total|gesamt(?:betrag|summe|preis)?(?: (?:${CUR}|${WITH}))*|endbetrag(?: ${CUR})?|endsumme|rechnungsbetrag|rechnungssumme|gutschriftsbetrag|gutschriftbetrag|bruttobetrag|summe brutto|(?:montant|importe|import|importo|valor) (?:${WITH})|(?:${PAY})(?: ${WITH})?)\\s*(?:\\((?:${CUR}|${WITH})\\))?(?![a-z0-9%])`)
export const NET = new RegExp(`^(?:base(?: (?:imponible|imposable|tributavel|imponibile|total|ht|de calculo))?|(?:total )?(?:base )?imponibil[ei]|totale imponibile|total base(?: imponible| imposable)?|sub ?-?total(?:e)?|goods total|net(?: total| amount| value)?|netto(?:betrag|summe|wert)?|summe netto|gesamt(?:betrag|summe)? netto|total net(?:o|to)?|total neto|(?:importe?|importo|valor|montant|total(?:e)?|suma|summe|gesamt(?:betrag|summe)?|amount|zwischensumme) \\(?${NONE}\\)?|total liquido|importe neto|import net|importo netto)\\s*(?:\\((?:${CUR}|${NONE})\\))?(?![a-z0-9])`)
/** It says by itself that it is without taxes, or that it is what they are counted on. */
export const NET_SAID = new RegExp(`${NONE}|^base|imponibil|\\bnet(?:o|to|t)?|liquido`)
export const PART = /^(?:sub ?-?total|zwischensumme|goods total)/
export const TAX = new RegExp(`^(?:zzgl\\.? ?|\\+ ?)?(?:dont |total )?(?:\\d+(?:[.,]\\d+)? ?% ?)?(?:cuota (?:de )?)?${VAT}(?![a-z])(?! (?:no|nao|non|esclus|exclu|excl|a parte|aparte|inclu|incl|compr))(?: ?@)? ?(?:\\(? ?(?:al )?\\d+(?:[.,]\\d+)? ?% ?\\)?)?|^recargo(?: de)? equivalencia(?: \\d+(?:[.,]\\d+)? ?%)?`)
/** Taken off after the total: then what is called total is not all. */
export const LESS = /^(?:dto\.?|descuento|descompte|rabatt|skonto|nachlass|discount|less|remise|escompte|sconto|desconto|bonificacio)/
/** A sum that goes on in another page, or that came from it. */
export const CARRY = /suma y sigue|suma anterior|suma i segueix|carried forward|brought forward|ubertrag|a reporter|report(?:er|e)?\b|riporto|a transportar|transporte da|pagina siguiente/
export const isWith = (b: string): boolean => new RegExp(WITH).test(b)
export const isNone = (b: string): boolean => new RegExp(NONE).test(b)
/** The prices have no VAT, or it is charged besides. It says nothing of a sum that is called total. */
export const OF_PRICES = /preci|preu|preis|price|prix|prezz|preco|tarif/
/** Heads of a table: under them there are lines, not sums. */
export const COLUMN = /^(?:cant(?:idad|\.)?|cantidades|uds?\.?|unidades|quant(?:itat|ity|ite|ita|idade)?\.?|qty|qte|menge|stuck|anzahl|precio|preu|(?:unit )?price|(?:einzel)?preis|prix|prezzo|preco|p\.?u\.?(?: ht)?|pvp|concept[oe]|descripci[oa]n?|descripcio|description|bezeichnung|designation|libelle|descrizione|descricao|material(?:s|es)?|articulo|article|artikel|articolo|item|denominacio|denominacion|detalle|detall|referenci[ae]?|reference|ref\.?|codigo|codi|code|codice|cod\.?|product[oe]?|servicio|leistung|pos\.?|partida)$/
/** Paper that counts things and not money. */
export const AMOUNTS_OF_THINGS = /^(?:total (?:de )?)?(?:cant(?:idad|\.)?|toneladas|tonnes?|tones|peso|pes|kg|kilos|quant(?:itat|ity|ite|ita|idade)|qty|menge|gewicht|poids|weight|quantita|m2|m3|m²|m³|uds?\.?|unidades|bultos)\b/
export const MONEY = /€|£|\beur\b|\busd\b|\bgbp\b|preci|preu\b|price|preis|prix|prezz|preco|import|betrag|montant|amount|valor/
export const UNIT = /^(?:kgs?|t|tn|tm|ton|toneladas|tonnen|tonnes|g|m|ml|m2|m3|m²|m³|l|h|horas|uds?|u|pcs|stk|st|palets?|pales?|bultos|cajas|sacos|km|%)\b\.?/

const MONTHS: ReadonlyArray<readonly string[]> = [['enero', 'gener', 'january', 'janvier', 'januar', 'janner', 'gennaio', 'janeiro', 'jan', 'ene', 'janv', 'gen'], ['febrero', 'febrer', 'february', 'fevrier', 'februar', 'febbraio', 'fevereiro', 'feb', 'fev', 'fevr'], ['marzo', 'marc', 'march', 'mars', 'marz', 'maerz', 'marco', 'mar'], ['abril', 'april', 'avril', 'aprile', 'abr', 'apr', 'avr'], ['mayo', 'maig', 'may', 'mai', 'maggio', 'maio', 'mag'], ['junio', 'juny', 'june', 'juin', 'juni', 'giugno', 'junho', 'jun', 'giu'], ['julio', 'juliol', 'july', 'juillet', 'juli', 'luglio', 'julho', 'jul', 'juil', 'lug'], ['agosto', 'agost', 'august', 'aout', 'ago', 'aug'], ['septiembre', 'setiembre', 'setembre', 'september', 'septembre', 'settembre', 'setembro', 'sep', 'sept', 'set'], ['octubre', 'october', 'octobre', 'oktober', 'ottobre', 'outubro', 'oct', 'okt', 'ott', 'out'], ['noviembre', 'novembre', 'november', 'novembro', 'nov'], ['diciembre', 'desembre', 'december', 'decembre', 'dezember', 'dicembre', 'dezembro', 'dic', 'dec', 'des', 'dez']]
const monthOf = (w: string): number => MONTHS.findIndex((l) => l.includes(w.replace(/\.$/, ''))) + 1
const iso = (y: number, m: number, d: number): string => { const t = new Date(Date.UTC(y, m - 1, d)); return y > 1999 && y < 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : '' }
/** The day a text begins with. `two`: written with numbers it is another day for who writes the month first. */
export function dayAt(text: string): { day: string; two: string } | null {
  const s = bare(text)
  let m = /^((?:19|20)\d\d)[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(s); if (m) { const day = iso(+m[1], +m[2], +m[3]); return day ? { day, two: '' } : null }
  m = /^(\d{1,2}) ?([-/.]) ?(\d{1,2}) ?\2 ?((?:19|20)?\d\d)(?!\d)/.exec(s)
  if (m) { const y = +m[4] < 100 ? 2000 + +m[4] : +m[4], day = iso(y, +m[3], +m[1]), other = iso(y, +m[1], +m[3]); return day || other ? { day: day || other, two: day && other && day !== other ? other : '' } : null }
  m = /^(\d{1,2})(?:st|nd|rd|th|er|\.)? ?(?:de |d')?([a-z]+\.?),? ?(?:de |del )?((?:19|20)\d\d)/.exec(s); if (m && monthOf(m[2])) { const day = iso(+m[3], monthOf(m[2]), +m[1]); return day ? { day, two: '' } : null }
  m = /^([a-z]+\.?) (\d{1,2})(?:st|nd|rd|th)?,? ((?:19|20)\d\d)/.exec(s); if (m && monthOf(m[1])) { const day = iso(+m[3], monthOf(m[1]), +m[2]); return day ? { day, two: '' } : null }
  return null
}

const SIGN: Readonly<Record<string, string>> = { '€': 'EUR', eur: 'EUR', euro: 'EUR', euros: 'EUR', '£': 'GBP', gbp: 'GBP', chf: 'CHF', 'us$': 'USD', usd: 'USD', $: '$' }
const MONEYS = "us\\$|[€£$]|euros?|eur|usd|gbp|chf", AMOUNT = new RegExp(`^(\\()?([-−–] ?)?(${MONEYS})? ?([-−])?(\\d{1,3}(?:([., '’])\\d{3})(?:\\6\\d{3})*|\\d+)([.,])(\\d\\d)(?!\\d|[.,]\\d)([-−])? ?(${MONEYS})?(\\))?`)
/** The amount that a text begins with, with its cents: "1.234,50 €", "-£1,234.50", "179,08-". Without them nobody knows if "1.500" is a thousand. `long`: how much of the text it is. */
export function amountAt(text: string): { n: number; money: string; long: number; /** Its sign stands apart: after a name, it could be a dash. */ loose: boolean } | null {
  const m = AMOUNT.exec(flat(text)); if (!m || m[6] === m[7] || !!m[1] !== !!m[11]) return null
  const less = [m[1], m[2], m[4], m[9]].filter(Boolean).length; if (less > 1) return null
  const n = Number(`${m[5].replace(/\D/g, '')}.${m[8]}`), long = m[0].trimEnd().length; return Number.isFinite(n) ? { n: less ? -n : n, money: SIGN[m[3] ?? m[10] ?? ''] ?? '', long, loose: !!m[2] && m[2].length > 1 } : null
}
/** The same, when there is nothing else in it. */
export function amountOf(text: string): { n: number; money: string } | null { const s = text.trim(), a = amountAt(s); return a && a.long === s.length ? { n: a.n, money: a.money } : null }
/** It has an amount to its right: a line of a table, or a sum. */
export const priced = (all: readonly Run[], r: Run): boolean => all.some((x) => x !== r && x.page === r.page && x.x > r.x && sameLine(x, r) && !!amountOf(x.t))
/** Money said by the words of a label: "Total due USD". */
export const moneyIn = (text: string): string => { const m = /\b(eur|usd|gbp|chf)\b|[€£]|us\$/.exec(bare(text)); return m ? SIGN[m[0]] ?? '' : '' }

// ── Companies ────────────────────────────────────────────────────────────────
const FORM = '(?:S\\.? ?L\\.? ?U\\.?|S\\. ?L\\.|SL|S\\. ?A\\. ?U\\.|S\\. ?A\\.|SAU?|S\\.?C\\.?P\\.?|S\\. ?Coop\\.|SARL|S\\.A\\.R\\.L\\.|SAS|SASU|EURL|GmbH(?: & Co\\.? KG)?|AG|KG|OHG|UG|e\\.K\\.|Ltd\\.?|LTD\\.?|Limited|LIMITED|LLP|PLC|plc|Inc\\.?|LLC|S\\.?r\\.?l\\.?|S\\.?R\\.?L\\.?|S\\.?p\\.?A\\.?|S\\.?n\\.?c\\.?|Lda\\.?|LDA\\.?|Ltda\\.?|Unipessoal|B\\.?V\\.?|N\\.?V\\.?)'
const FIRM = new RegExp(`((?:[\\p{L}\\d][\\p{L}\\d&'’.+-]*|&)(?: (?:[\\p{L}\\d][\\p{L}\\d&'’.+-]*|&)){0,8},? )(${FORM})(?=$|[\\s,;·|)–-])`, 'gu')
/** The companies a text names, as it writes them. */
export const firmsIn = (text: string): string[] => [...text.matchAll(FIRM)].map((m) => `${m[1]}${m[2]}`.replace(/\s+/g, ' ').trim()).filter((s) => /\p{L}{3}/u.test(s))
/** The same company written another way. */
export const firmKey = (s: string): string => bare(s).replace(/[^a-z0-9&]/g, '')
export const TAX_ID = /\b(?:nif|n\.i\.f|cif|c\.i\.f|vat|tva|siret|siren|ust-?id|st\.?-?nr|steuernummer|p\.? ?iva|partita iva|nipc|contribuinte)\b/
export const REGISTER = /registro mercantil|registre mercantil|registered (?:in|office|no)|company no|\bhrb\b|\bhra\b|amtsgericht|\brcs\b|capital social|registro (?:delle )?imprese/
export const FROM_LABEL = /^(?:supplier|proveedor|proveidor|emisor|emissor|expedidor|remitente|sender|from|emetteur|expediteur|fournisseur|lieferant|absender|fornitore|mittente|fornecedor|remetente)\b\s*:?\s*/
export const TO_LABEL = /^(?:cliente?|customer|deliver(?:ed)? to|deliver to|ship to|sold to|bill to|invoice to|consignee|destinatari[oa]?|entregar (?:a|en)|lliurar a|empfanger|kunde|lieferadresse|lieferanschrift|rechnungsadresse|client|destinataire|livre a|adresse de livraison|facture a|cessionario|destinazione|spett\.?(?:le)?|destinatario|entregar em|obra)\b\s*:?\s*/
