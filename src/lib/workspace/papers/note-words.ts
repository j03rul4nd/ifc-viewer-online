// The words that a delivery note uses to say what each thing of it is, in seven
// languages, and how days and amounts are written. Everything is compared
// without accents and in small letters.

export const bare = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Without one of these it is another paper, and nothing is read of it. "L I E F E R S C H E I N" too. */
const IS_NOTE = /\balbara(?:n|nes|)\b|\bdelivery (?:note|docket|ticket)\b|\blieferschein|\bbon de livraison\b|\bdocumento di trasporto\b|\bbolla (?:di (?:consegna|accompagnamento)|n)|\bd\.?d\.?t\.?\s*n|\bguia de (?:remessa|transporte|entrega)\b|\bnota de entrega\b|\bnota di consegna\b/
/** "l i e f e r": each letter by itself is one word. */
const close = (s: string): string => (/^(?:\w ){3,}\w$/.test(s) ? s.replace(/ /g, '') : s)
export const isNote = (texts: readonly string[]): boolean => texts.some((t) => IS_NOTE.test(close(bare(t))))

const NO = '(?:n(?:umber|um(?:er[oe]?)?|[.º°o])?\\.?[º°]?|no\\.?|nr\\.?|#|nummer|numero|number)'
/** Something else has a number and a day too: an order, a client, a lorry. */
export const OTHER = /pedido|order|bestell|commande|auftrag|kunden|customer|cliente?\b|client\b|ordine|encomenda|comanda|kommission|referenc|\bpo\b|matricula|vencimiento|due date|echeance|scadenza|vat|iva\b|nif|cif|telefon|\btel|telf|hora|seite|page|pagina|impres|printed|gedruckt/
export const NUMBER: RegExp[] = [
  new RegExp(`^${NO}\\s*(?:de |del |d')?(?:albara|albaran|bon|bl|guia|ddt|bolla|documento)\\b\\s*:?\\s*`), new RegExp(`^albara(?:n)?(?: de entrega| de lliurament)?\\s*${NO}?\\s*:?\\s*`), new RegExp(`^(?:delivery (?:note|docket|ticket)|docket)\\s*${NO}?\\s*:?\\s*`),
  /^lieferschein\s*-?\s*(?:nr\.?|nummer)?\s*:?\s*/, new RegExp(`^(?:bon de livraison|b\\.?l\\.?)\\s*${NO}?\\s*:?\\s*`), new RegExp(`^(?:documento di trasporto|d\\.?d\\.?t\\.?|bolla(?: di consegna)?)\\s*${NO}?\\s*:?\\s*`), new RegExp(`^guia de (?:remessa|transporte|entrega)\\s*${NO}?\\s*:?\\s*`),
]
/** Alone it says little, but on a delivery note it is the number of the note. */
export const NUMBER_BARE = /^(?:numero|nummer|number|num\.?|n[º°]\.?|nr\.?)\s*:?\s*/
/** The first ones are the day of the paper; the others, the day it was delivered. */
export const DAY: RegExp[] = [/^(?:fecha|data|date|datum)(?: (?:del?|de l'|du|des|of)? ?(?:albaran?|documento?|delivery note|lieferscheins?|bon|issue|emision|emissao|emissione|expedicio|expedicion|envio))?\s*:?\s*/, /^(?:vom|issued|emitido el|emes el)\s*:?\s*/]
export const DAY_DONE: RegExp[] = [/^(?:fecha de (?:entrega|suministro)|data (?:de lliurament|di consegna|de entrega)|date de livraison|delivery date|date delivered|lieferdatum|liefertag)\s*:?\s*/, /^(?:entregado el|lliurat el|delivered on|livre le|geliefert am|consegnato il|entregue (?:em|a))\s*/]
export const TOTAL = /^(?:total(?:e)?(?: (?:general|a pagar|albaran?|documento?|due|amount|amount due|payable|eur|euros?|gbp|usd|chf|ttc|t\.t\.c\.|con iva|amb iva|com iva|iva incluid[oa]|iva inclos|inc\.? vat|incl\.? vat|including vat|inkl\.? mwst\.?))*|importe total|import total|grand total|amount due|gesamt(?:betrag|summe)?(?: (?:eur|brutto|inkl\.? mwst\.?))*|endbetrag(?: eur)?|rechnungsbetrag|bruttobetrag|montant (?:total )?ttc|net a payer|valor total|totale documento)\s*(?:\((?:eur|€|£|\$|usd|gbp)\))?\s*:?\s*/
export const NET = /^(?:base(?: imponible| imposable| tributavel)?|imponibile|sub ?-?total|goods total|net(?: total| amount)?|netto(?:betrag|summe)?|summe netto|total net|(?:total|montant) (?:h\.?t\.?)|total liquido|importe neto)\b/
export const TAX = /^(?:zzgl\.? ?)?(?:dont )?(?:\d+(?:[.,]\d+)? ?% ?)?(?:iva|i\.v\.a\.|vat|tva|mwst|ust|mehrwertsteuer|umsatzsteuer)\b/
/** A sentence that says the amounts have no VAT. */
export const WITHOUT_TAX = /(?:zzgl|exkl|excl|plus|mas|piu|hors) .*(?:mwst|vat|iva|tva)|iva no inclu|sin iva|vat not incl/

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
/** An amount alone, with its cents: "1.234,50 €", "£1,234.50". Without them nobody knows if "1.500" is a thousand. */
export function amountOf(text: string): { n: number; money: string } | null {
  const m = /^(us\$|[€£$]|eur|usd|gbp|chf)? ?(-?\d{1,3}(?:([., '’])\d{3})*|-?\d+)([.,])(\d\d) ?(us\$|[€£$]|euros?|eur|usd|gbp|chf)?$/.exec(bare(text).replace(/\u00a0|\u202f/g, ' ')); if (!m || m[3] === m[4]) return null
  const n = Number(`${m[2].replace(/[^\d-]/g, '')}.${m[5]}`); return Number.isFinite(n) ? { n, money: SIGN[m[1] ?? m[6] ?? ''] ?? '' } : null
}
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
