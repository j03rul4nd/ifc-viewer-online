// More papers for the exam (docs/PAPERS.md, "What a paper says"): delivery notes,
// invoices and credit notes in seven languages, of companies that do not exist.
// The same paper is written in four ways, as programs do: the label and its amount
// in one piece, in two, word by word and letter by letter. What is right in each
// one is in more-truth.tsv, written by hand before anything read them. `loose` is
// a bad program: its letters are a little out of their place.

import { pdfOf, wideOf as about, type Put, type Sheet } from './pdf'

/** One line of a paper: its cells, each one with where it begins (or ends, `right`). `with`: the next cell belongs to it, and some programs write both in one piece. */
export interface Cell { t: string; x: number; right?: true; with?: true }
export interface Line { cells: Cell[]; size?: number; bold?: true; gap?: number }
export interface Paper { file: string; lang: string; pages: Line[][] }

const L = (t: string, size = 9): Line => ({ cells: [{ t, x: 50 }], size }), H = (t: string, size = 15): Line => ({ cells: [{ t, x: 50 }], size, bold: true, gap: 10 })
/** A label and its amount, at the foot. */
const F = (label: string, amount: string): Line => ({ cells: [{ t: label, x: 360, with: true }, { t: amount, x: 545, right: true }] })
const row = (what: string, qty: string, price: string, sum: string): Line => ({ cells: [{ t: what, x: 50 }, { t: qty, x: 340, right: true }, ...(price ? [{ t: price, x: 440, right: true as const }] : []), ...(sum ? [{ t: sum, x: 545, right: true as const }] : [])] })
const p = (file: string, ...pages: Line[][]): Paper => ({ file, lang: file.slice(0, 2), pages })
const ES = row('Concepto', 'Cantidad', 'Precio', 'Importe'), CA = row('Concepte', 'Quantitat', 'Preu', 'Import'), DE = row('Bezeichnung', 'Menge', 'Preis', 'Betrag'), FR = row('Désignation', 'Quantité', 'Prix', 'Montant'), EN = row('Description', 'Quantity', 'Price', 'Amount'), IT = row('Descrizione', 'Quantità', 'Prezzo', 'Importo'), PT = row('Descrição', 'Quantidade', 'Preço', 'Valor')

export const MORE: readonly Paper[] = [
  p('es-01 una pieza', [H('Azulejos Turia, S.L.', 17), L('CIF B00000011 - Paterna'), H('ALBARÁN Nº AT-4401', 13), L('Fecha: 02/11/2026'), L('Cliente: Construcciones Peñalver, S.A.'), ES, row('Azulejo blanco 20x20 (m2)', '42', '23,00', '966,00'), row('Cemento cola C2 (saco)', '13', '10,00', '130,00'), F('Base imponible:', '1.096,00 €'), F('IVA 21 %:', '230,16 €'), F('TOTAL:', '1.326,16 €')]),
  p('es-02 sin iva', [H('Hormigones del Puerto, S.A.', 17), L('CIF A00000012 - Silla'), H('Albarán de entrega 61207', 13), L('Entregado el 3 de noviembre de 2026'), L('Obra: Casa Ivo'), ES, row('Hormigón HA-25/B/20 (m3)', '14', '82,00', '1.148,00'), row('Bombeo', '1', '210,00', '210,00'), F('Importe sin IVA:', '1.358,00 €'), L('IVA no incluido. Precios según oferta.')]),
  p('es-03 a pagar', [H('Ferrallas Soto, S.A.', 17), L('CIF A00000013 - Alzira'), H('NOTA DE ENTREGA FS/26/0502', 13), L('Fecha de pedido: 27/10/2026'), L('Fecha de entrega: 09/11/2026'), ES, row('Acero B500S 12 mm (kg)', '860', '1,15', '989,00'), row('Malla 15x15 (ud)', '20', '23,40', '468,00'), F('Base:', '1.457,00 €'), F('IVA 21%:', '305,97 €'), F('Total a pagar', '1.762,97 €')]),
  p('es-04 abono', [H('Azulejos Turia, S.L.', 17), L('CIF B00000011 - Paterna'), H('ABONO Nº AB-2307', 13), L('Fecha: 11/11/2026'), L('Devolución de material del albarán AT-4401'), ES, row('Azulejo blanco roto (m2)', '-8', '18,50', '-148,00'), F('Base imponible:', '-148,00 €'), F('IVA 21 %:', '-31,08 €'), F('TOTAL ABONO:', '-179,08 €')]),
  p('es-05 factura', [H('Ferrallas Soto, S.A.', 17), L('CIF A00000013 - Alzira'), H('FACTURA 2026-411', 13), L('Fecha de factura: 20/11/2026'), L('Vencimiento: 19/01/2027'), L('Cliente: Construcciones Peñalver, S.A.'), ES, row('Nota de entrega FS/26/0502', '1', '1.457,00', '1.457,00'), row('Nota de entrega FS/26/0517', '1', '480,00', '480,00'), F('Base imponible:', '1.937,00 €'), F('IVA 21%:', '406,77 €'), F('Total factura:', '2.343,77 €')]),
  p('es-06 puntos', [H('Áridos Júcar, S.L.', 17), H('ALBARÁN', 13), L('Número: 7781'), L('Fecha: 12-11-2026'), ES, row('Grava 12/20 (t)', '22', '15,50', '341,00'), F('Base imponible ..............', '341,00 €'), F('IVA 21 % ....................', '71,61 €'), F('TOTAL .......................', '412,61 €')]),
  p('es-07 descuento despues', [H('Maderas Olmo, S.L.', 17), H('Albarán nº A-9001', 13), L('Fecha: 13/11/2026'), ES, row('Tablero fenólico', '20', '50,00', '1.000,00'), F('Base imponible:', '1.000,00 €'), F('IVA 21 %:', '210,00 €'), F('Total:', '1.210,00 €'), F('Descuento pronto pago 2 %:', '-24,20 €'), F('Líquido a pagar:', '1.185,80 €')]),
  p('es-08 en una frase', [H('Pinturas Nacre, S.L.', 17), H('Albarán nº 88120', 13), L('Fecha: 14/11/2026'), ES, row('Pintura plástica 15 l', '40', '45,00', '1.800,00'), L('El importe total de este albarán asciende a 2.178,00 € (IVA incluido).'), L('Portes gratis en pedidos de un total superior a 3.000,00 €.')]),
  p('es-09 suma y sigue', [H('Almacenes Vera, S.L.', 17), H('Albarán nº V-3320', 13), L('Fecha: 15/11/2026'), ES, row('Ladrillo perforado (palé)', '30', '107,00', '3.210,00'), F('Suma y sigue:', '3.210,00 €'), L('Página 1 de 2', 7)], [L('Almacenes Vera, S.L.'), L('Albarán nº V-3320'), F('Suma anterior:', '3.210,00 €'), row('Mortero M-5 (saco)', '158', '5,00', '790,00'), F('Base imponible:', '4.000,00 €'), F('IVA 21 %:', '840,00 €'), F('Total albarán:', '4.840,00 €'), L('Página 2 de 2', 7)]),
  p('es-10 dos tipos', [H('Almacenes Vera, S.L.', 17), H('Albarán nº V-3321', 13), L('Fecha: 16/11/2026'), ES, row('Agua embotellada', '100', '2,00', '200,00'), row('Guantes', '100', '3,00', '300,00'), F('Base 10 %:', '200,00 €'), F('IVA 10 %:', '20,00 €'), F('Base 21 %:', '300,00 €'), F('IVA 21 %:', '63,00 €'), F('Total:', '583,00 €')]),
  p('es-11 toneladas', [H('Cantera Lobera, S.L.', 17), H('Albarán nº C-118', 13), L('Fecha: 17/11/2026'), row('Material', 'Toneladas', '', ''), row('Zahorra artificial', '27,50', '', ''), { cells: [{ t: 'Total:', x: 240, with: true }, { t: '27,50', x: 340, right: true }] }, L('Total toneladas: 27,50')]),
  p('es-12 columna total', [H('Cantera Lobera, S.L.', 17), H('Albarán nº C-119', 13), L('Fecha: 18/11/2026'), row('Material', 'Cantidad', 'Precio', 'Total'), row('Zahorra artificial', '10', '9,00', '90,00'), row('Arena lavada', '5', '12,00', '60,00')]),
  p('es-13 dos totales', [H('Cantera Lobera, S.L.', 17), H('Albarán nº C-120', 13), L('Fecha: 19/11/2026'), ES, row('Arena lavada', '50', '10,00', '500,00'), F('Total:', '500,00 €'), F('Total:', '605,00 €')]),
  p('es-14 otros totales', [H('Cantera Lobera, S.L.', 17), H('Albarán nº C-121', 13), L('Fecha: 20/11/2026'), ES, row('Arena lavada', '24', '10,00', '240,30'), row('Transporte', '1', '45,00', '45,00'), F('Total portes:', '45,00 €'), F('Base imponible:', '285,30 €'), F('IVA 21 %:', '59,91 €'), F('Total:', '345,21 €'), L('Total pendiente de entregas anteriores: 2.300,00 €')]),
  p('es-15 fila de tres', [H('Cantera Lobera, S.L.', 17), H('Albarán nº C-122', 13), L('Fecha: 21/11/2026'), ES, row('Arena lavada', '10', '145,70', '1.457,00'), { cells: [{ t: '', x: 50 }, { t: 'Base imponible', x: 340, right: true }, { t: 'IVA 21 %', x: 440, right: true }, { t: 'Importe', x: 545, right: true }] }, { cells: [{ t: 'TOTAL', x: 200 }, { t: '1.457,00 €', x: 340, right: true }, { t: '305,97 €', x: 440, right: true }, { t: '1.762,97 €', x: 545, right: true }] }]),
  p('es-16 presupuesto', [H('Cantera Lobera, S.L.', 17), H('PRESUPUESTO P-77', 13), L('Fecha: 22/11/2026'), ES, row('Arena lavada', '10', '145,70', '1.457,00'), F('Total:', '1.762,97 €'), L('El albarán se entregará con el material.')]),
  p('es-17 iva no incluido', [H('Hormigones del Puerto, S.A.', 17), H('Albarán nº C-123', 13), L('Fecha: 22/11/2026'), ES, row('Mortero M-7,5 (t)', '6', '61,00', '366,00'), F('Total (IVA no incluido):', '366,00 €')]),
  p('es-18 factura sin albaran', [H('Alquileres Grúa Sur, S.L.', 17), L('CIF B00000018'), H('FACTURA', 13), L('Nº de factura: F26/1180'), L('Fecha: 23/11/2026'), ES, row('Alquiler de andamio', '4', '200,00', '800,00'), F('Base imponible:', '800,00 €'), F('IVA (21 %):', '168,00 €'), F('Importe total:', '968,00 €')]),
  p('ca-01 amb iva', [H('Materials Montseny, S.L.', 17), H('ALBARÀ NÚM. 771', 13), L('Data: 4 de novembre de 2026'), CA, row('Sorra rentada', '50', '10,00', '500,00'), F('Import sense IVA:', '500,00 €'), F('IVA 21 %:', '105,00 €'), F('TOTAL AMB IVA:', '605,00 €')]),
  p('ca-02 factura', [H('Materials Montseny, S.L.', 17), H('Factura núm. 2026/118', 13), L('Data: 24/11/2026'), L('Venciment: 24/12/2026'), CA, row('Albarà 771', '1', '500,00', '500,00'), row('Transport', '4', '100,00', '400,00'), F('Base imposable:', '900,00 €'), F('IVA 21 %:', '189,00 €'), F('Import total:', '1.089,00 €')]),
  p('ca-03 sense iva', [H('Materials Montseny, S.L.', 17), H('Albarà núm. 772', 13), L('Data: 05/11/2026'), CA, row('Grava', '32', '15,00', '480,00'), F('Total sense IVA:', '480,00 €')]),
  p('de-01 lieferschein', [H('Baustoffe Birkenau GmbH', 17), H('Lieferschein Nr. LS-2026-2101', 13), L('Datum: 06.11.2026'), L('Bestellnummer: 99120 vom 02.11.2026'), DE, row('Kalksandstein 240 mm', '400', '2,50', '1.000,00'), F('Nettobetrag:', '1.000,00 €'), F('MwSt. 19 %:', '190,00 €'), F('Gesamtbetrag:', '1.190,00 €')]),
  p('de-02 rechnung', [H('Baustoffe Birkenau GmbH', 17), H('Rechnung Nr. RE-2026-0417', 13), L('Rechnungsdatum: 25.11.2026'), L('Fällig am: 09.12.2026'), DE, row('Lieferschein LS-2026-2101', '1', '1.000,00', '1.000,00'), row('Mauermörtel 25 kg', '200', '5,00', '1.000,00'), F('Summe netto:', '2.000,00 €'), F('zzgl. 19 % MwSt.:', '380,00 €'), F('Rechnungsbetrag:', '2.380,00 €'), L('Bei Zahlung innerhalb von 10 Tagen 2 % Skonto: 47,60 €.')]),
  p('de-03 gutschrift', [H('Baustoffe Birkenau GmbH', 17), H('GUTSCHRIFT', 13), L('Gutschrift-Nr.: GS-2026-031'), L('Datum: 26.11.2026'), L('zur Rechnung Nr. RE-2026-0398 vom 03.11.2026'), DE, row('Rücknahme Paletten', '20', '10,00', '200,00'), F('Nettobetrag:', '200,00 €'), F('MwSt. 19 %:', '38,00 €'), F('Gutschriftsbetrag:', '238,00 €')]),
  p('de-04 netto', [H('Baustoffe Birkenau GmbH', 17), H('Lieferschein LS-2026-2102', 13), L('Lieferdatum: 07.11.2026'), DE, row('XPS-Platte 80 mm', '75', '10,00', '750,00'), F('Gesamt netto:', '750,00 €'), L('Alle Preise zzgl. gesetzlicher MwSt.')]),
  p('fr-01 bon', [H('Menuiserie Clairval SARL', 17), H('BON DE LIVRAISON N° BL-000901', 13), L('Date : 08/11/2026'), L('Commande n° 4120 du 02/11/2026'), FR, row('Fenêtre 120x135 chêne', '2', '667,00', '1 334,00'), F('Total HT :', '1 334,00 €'), F('TVA 20 % :', '266,80 €'), F('Total TTC :', '1 600,80 €')]),
  p('fr-02 facture acompte', [H('Menuiserie Clairval SARL', 17), H('FACTURE N° F-2026-031', 13), L('Date : 27/11/2026'), L('Échéance : 27/12/2026'), FR, row('Bon de livraison BL-000901', '1', '1 450,00', '1 450,00'), F('Total HT :', '1 450,00 €'), F('TVA 20 % :', '290,00 €'), F('Total TTC :', '1 740,00 €'), F('Acompte versé :', '-300,00 €'), F('Net à payer :', '1 440,00 €')]),
  p('fr-03 avoir', [H('Menuiserie Clairval SARL', 17), H('AVOIR N° AV-2026-07', 13), L('Date : 28 novembre 2026'), L('Sur la facture F-2026-031'), FR, row('Poignée rendue', '-4', '20,00', '-80,00'), F('Total HT :', '-80,00 €'), F('TVA 20 % :', '-16,00 €'), F('Total TTC :', '-96,00 €')]),
  p('fr-04 hors taxes', [H('Menuiserie Clairval SARL', 17), H('Bon de livraison n° BL-000902', 13), L('Date : 09/11/2026'), FR, row('Porte intérieure 83x204', '5', '163,10', '815,50'), F('Montant HT :', '815,50 €'), L('TVA non comprise.')]),
  p('en-01 note', [H('Hawthorn & Fell Timber Ltd', 17), H('DELIVERY NOTE', 13), L('Delivery Note No. HF/10911'), L('Date: 10 November 2026'), L('Your Order No. PO 99120'), EN, row('C24 sawn timber 47x200', '269', '4.59', '1,234.50'), F('Net total:', '£1,234.50'), F('VAT @ 20%:', '£246.90'), F('Total:', '£1,481.40')]),
  p('en-02 invoice', [H('Hawthorn & Fell Timber Ltd', 17), H('INVOICE', 13), L('Invoice No: INV-20260'), L('Invoice date: 29 November 2026'), L('Due date: 29 December 2026'), EN, row('Delivery note HF/10911', '1', '1,234.50', '1,234.50'), row('OSB3 board 18 mm', '30', '25.52', '765.50'), F('Subtotal:', '£2,000.00'), F('VAT 20%:', '£400.00'), F('Total due:', '£2,400.00')]),
  p('en-03 credit', [H('Hawthorn & Fell Timber Ltd', 17), H('CREDIT NOTE CN-0088', 13), L('Date: 30 November 2026'), L('Against invoice INV-20260'), EN, row('Damaged boards returned', '-4', '25.00', '-100.00'), F('Net:', '-£100.00'), F('VAT 20%:', '-£20.00'), F('Total credit:', '-£120.00')]),
  p('en-04 excluding', [H('Hawthorn & Fell Timber Ltd', 17), H('Delivery note no. HF/10912', 13), L('Date: 11 November 2026'), EN, row('Roof batten 25x50', '985', '1.00', '985.00'), F('Total excluding VAT:', '£985.00')]),
  p('it-01 ddt', [H('Laterizi Brenta S.r.l.', 17), H('Documento di trasporto n. 455/26', 13), L('Data: 12 novembre 2026'), IT, row('Mattoni forati', '2000', '0,50', '1.000,00'), F('Imponibile:', '1.000,00 €'), F('IVA 22 %:', '220,00 €'), F('Totale:', '1.220,00 €')]),
  p('it-02 fattura', [H('Laterizi Brenta S.r.l.', 17), H('FATTURA N. 118/2026', 13), L('Data: 01/12/2026'), L('Scadenza: 31/01/2027'), IT, row('DDT n. 455/26', '1', '1.000,00', '1.000,00'), row('Tegole', '1000', '1,00', '1.000,00'), F('Totale imponibile:', '2.000,00 €'), F('IVA 22 %:', '440,00 €'), F('Totale fattura:', '2.440,00 €')]),
  p('it-03 credito', [H('Laterizi Brenta S.r.l.', 17), H('NOTA DI CREDITO N. NC-14/2026', 13), L('Data: 02/12/2026'), L('Rif. fattura n. 118/2026'), IT, row('Tegole rotte', '-50', '1,00', '-50,00'), F('Imponibile:', '-50,00 €'), F('IVA 22 %:', '-11,00 €'), F('Totale nota di credito:', '-61,00 €')]),
  p('it-04 esclusa', [H('Laterizi Brenta S.r.l.', 17), H('DDT n. 456/26', 13), L('Data: 13/11/2026'), IT, row('Mattoni pieni', '330', '1,00', '330,00'), F('Totale IVA esclusa:', '330,00 €')]),
  p('pt-01 guia', [H('Tijolos do Vale, Lda', 17), H('GUIA DE REMESSA N.º 2026/501', 13), L('Data: 14-11-2026'), PT, row('Tijolo térmico', '500', '1,00', '500,00'), F('Total sem IVA:', '500,00 €'), F('IVA 23 %:', '115,00 €'), F('Total:', '615,00 €')]),
  p('pt-02 fatura', [H('Tijolos do Vale, Lda', 17), H('Fatura n.º 2026/88', 13), L('Data: 03-12-2026'), L('Vencimento: 02-01-2027'), PT, row('Guia de remessa 2026/501', '1', '500,00', '500,00'), row('Transporte', '5', '100,00', '500,00'), F('Base tributável:', '1.000,00 €'), F('IVA 23 %:', '230,00 €'), F('Total a pagar:', '1.230,00 €')]),
  p('pt-03 credito', [H('Tijolos do Vale, Lda', 17), H('Nota de crédito n.º 2026/9', 13), L('Data: 04-12-2026'), L('Referente à fatura n.º 2026/88'), PT, row('Tijolo devolvido', '-100', '1,00', '-100,00'), F('Base tributável:', '-100,00 €'), F('IVA 23 %:', '-23,00 €'), F('Total:', '-123,00 €')]),
  p('pt-04 sem iva', [H('Tijolos do Vale, Lda', 17), H('Guia de transporte n.º 2026/502', 13), L('Data: 15-11-2026'), PT, row('Cimento 25 kg', '70', '6,00', '420,00'), F('Valor sem IVA:', '420,00 €')]),
]

/** What each letter of Helvetica measures, and of its bold: a thousand is the size of the letter. */
const THIN: Readonly<Record<string, string>> = { '222': 'ijl', '278': " !,./:;Itf", '333': '()-r', '365': 'º', '400': '°', '500': 'cksvxyzJ', '556': '#$?0123456789abdeghnopquL€£', '611': 'FTZ', '667': '&ABEKPSVXY', '722': 'CDHNRUw', '778': 'GOQ', '833': 'mM', '889': '%', '944': 'W', '584': '+=', '1015': '@' }
const BOLD: Readonly<Record<string, string>> = { '278': ' ,./Iijl', '333': '!()-:;tf', '365': 'º', '400': '°', '389': 'r', '500': 'z', '556': '#$0123456789aceksvxyJ€£', '611': '?bdghnopquFLTZ', '667': 'ESPVXY', '722': '&ABCDHKNRU', '778': 'GOQw', '833': 'M', '889': '%m', '944': 'W', '584': '+=', '975': '@' }
const table = (t: Readonly<Record<string, string>>): Map<string, number> => new Map(Object.entries(t).flatMap(([n, l]) => [...l].map((c) => [c, Number(n)] as const))), WIDE = table(THIN), WIDE_BOLD = table(BOLD)
const wideOf = (s: string, size: number, bold = false): number => [...s.normalize('NFD').replace(/\p{M}/gu, '')].reduce((n, c) => n + ((bold ? WIDE_BOLD : WIDE).get(c) ?? 556), 0) * size / 1000

export const HOW = ['whole', 'split', 'words', 'letters', 'loose'] as const
export type How = (typeof HOW)[number]
/** As each kind of program writes a line: what is seen is the same. */
function putsOf(l: Line, y: number, how: How): Put[] {
  const size = l.size ?? 9, long = (t: string): number => (how === 'loose' ? about(t, size) : wideOf(t, size, l.bold)), more = { size, ...(l.bold ? { bold: true } : {}) }, at = (t: string, x: number): Put[] => {
    if (how === 'whole' || how === 'split') return [{ text: t, x, y, ...more }]
    const out: Put[] = []; let at0 = x
    for (const bit of how === 'words' ? t.split(/( )/) : [...t]) { if (bit.trim()) out.push({ text: bit, x: at0, y, ...more }); at0 += long(bit) }
    return out
  }
  const cells: Cell[] = []
  // In one piece, the amount goes right after its label, and the end of both is where the amount ends.
  for (let i = 0; i < l.cells.length; i++) { const c = l.cells[i], next = l.cells[i + 1]; if (how === 'whole' && c.with && next) { cells.push({ t: `${c.t} ${next.t}`, x: next.x, right: true }); i++ } else cells.push(c) }
  return cells.filter((c) => c.t).flatMap((c) => at(c.t, c.right ? c.x - long(c.t) : c.x))
}
export function sheetsOf(paper: Paper, how: How): Sheet[] {
  return paper.pages.map((lines) => { let y = 48; return { puts: lines.flatMap((l) => { y += (l.gap ?? 0) + (l.size ?? 9) + 6; return putsOf(l, y, how) }) } })
}
export const bytesOf = (paper: Paper, how: How): Uint8Array => pdfOf(sheetsOf(paper, how))
/** The same paper for a program that prints pages: Chrome and LibreOffice made the ones of `printed/` from it. */
export function htmlOf(paper: Paper): string {
  const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const line = (l: Line): string => {
    if (l.cells.length === 1) return l.bold ? `<h2 style="font-size:${l.size}pt">${esc(l.cells[0].t)}</h2>` : `<p>${esc(l.cells[0].t)}</p>`
    if (l.cells[0].with) return `<p align=right><b>${esc(l.cells[0].t)} ${esc(l.cells[1].t)}</b></p>`
    return `<table width=100% cellpadding=3><tr>${l.cells.map((c, i) => `<td width=${i ? 18 : 46}% ${c.right ? 'align=right' : ''}>${esc(c.t)}</td>`).join('')}</tr></table>`
  }
  return `<!doctype html><html><head><meta charset=utf-8></head><body style="font-family:Arial;font-size:10pt">${paper.pages.map((g, i) => `<div${i ? ' style="page-break-before:always"' : ''}>${g.map(line).join('')}</div>`).join('')}</body></html>`
}
