// @vitest-environment node
// What a paper says is read when its line says it, however the program that made
// it cut its words; and nothing that it does not say (docs/PAPERS.md).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it } from 'vitest'
import { judge, truthOf, type Verdict } from './exam/judge'
import { bytesOf, HOW, MORE } from './exam/more'
import { makeNotes } from './exam/notes'
import { pdfOf } from './exam/pdf'
import { readNote, type NoteRead } from './note'
import { amountOf } from './note-words'
import { wordsOf, type Word } from './pdf-words'

const AT = join(process.cwd(), 'src/lib/workspace/papers/exam'), truth = truthOf(readFileSync(join(AT, 'more-truth.tsv'), 'utf8')), of = new Map(truth.map((t) => [t.file, t]))
const pages = async (bytes: Uint8Array): Promise<Word[][]> => { const doc = await pdfjs.getDocument({ data: bytes, verbosity: 0 }).promise, out: Word[][] = []; for (let i = 1; i <= doc.numPages; i++) out.push(await wordsOf(await doc.getPage(i) as never)); await doc.destroy(); return out }
const none = (): Verdict => ({ right: 0, empty: [], wrong: [] })
/** One paper written here: text, x, y, size. */
const one = async (...puts: Array<[string, number, number, number?]>): Promise<NoteRead> => readNote(await pages(pdfOf([{ puts: puts.map(([text, x, y, size]) => ({ text, x, y, ...(size ? { size } : {}) })) }])))
const brief = (r: NoteRead): string => [r.is === 'note' ? r.kind ?? '?' : r.is, r.number?.v, r.total && `total ${r.total.v} ${r.total.money}${r.total.sure ? '' : '?'}`, r.net && `net ${r.net.v} ${r.net.money}${r.net.sure ? '' : '?'}`].filter(Boolean).join(', ')

describe('41 papers in seven languages', () => {
  it.each(HOW)('written %s: all that they say, and nothing else', async (how) => {
    const v = none(); for (const p of MORE) judge(of.get(p.file)!, readNote(await pages(bytesOf(p, how))), v)
    expect(v.wrong).toEqual([]); if (how !== 'loose') expect(v.empty).toEqual([]); else expect(v.right).toBeGreaterThan(200)
  }, 60_000)
  it('and as Chrome and LibreOffice print them, with the nine that somebody else made', () => {
    const l = JSON.parse(readFileSync(join(AT, 'printed.json'), 'utf8')) as Array<{ by: string; file: string; pages: Array<Array<[string, number, number, number, number]>> }>, v = none()
    for (const x of l) judge(of.get(x.file)!, readNote(x.pages.map((g) => g.map(([t, a, b, w, h]) => ({ t, x: a, y: b, w, h })))), v)
    expect(l).toHaveLength(91); expect(v.wrong).toEqual([]); expect(v.empty).toEqual([])
  })
  it('with any line taken out, or in another order, it says less and never something else', async () => {
    // Without one of two totals that disagree, or without a title, it is another paper, and what it says is another thing.
    const bad: string[] = [], other = /· (?:names|money|kind):|es-13 .* total|es-16 |(?:es-07|fr-02) .* total/; let tried = 0
    for (const p of MORE) {
      const t = of.get(p.file)!, all = await pages(bytesOf(p, 'whole')), look = (l: Word[][], what: string): void => { tried++; const v = none(); judge(t, readNote(l), v); for (const w of v.wrong) if (!other.test(w)) bad.push(`without “${what}”: ${w}`) }
      look(all.map((l) => [...l].reverse()), 'its order'); all.forEach((l, i) => l.forEach((w, j) => look(all.map((x, k) => (k === i ? x.filter((_, n) => n !== j) : x)), w.t)))
    }
    expect(tried).toBeGreaterThan(600); expect(bad).toEqual([])
  }, 60_000)
  it('marks only the amount: where it is when it stands alone', async () => {
    for (const p of MORE) {
      const alone = readNote(await pages(bytesOf(p, 'split'))), joined = readNote(await pages(bytesOf(p, 'whole')))
      for (const f of ['total', 'net', 'number', 'day'] as const) { const a = alone[f]?.box, b = joined[f]?.box; if (a && b) { expect(Math.abs(a[0] - b[0]), `${p.file} ${f}`).toBeLessThan(0.008); expect(Math.abs(a[0] + a[2] - b[0] - b[2]), `${p.file} ${f}`).toBeLessThan(0.008) } }
    }
  })
  it('of the 120 of before, the amount without VAT is the one of each paper', async () => {
    let read = 0; for (const n of makeNotes()) { const r = readNote(await pages(n.bytes)); if (n.truth.kind === 'text') expect(r.is === 'note' && r.kind, n.truth.file).toBe('note'); if (r.net) { read++; expect(r.net.v.toFixed(2), n.truth.file).toBe(n.net) } }
    expect(read).toBeGreaterThan(80)
  }, 60_000)
})

describe('nothing is guessed', () => {
  const N: Array<[string, number, number, number?]> = [['Áridos Uno, S.L.', 50, 50, 17], ['ALBARÁN Nº 55810', 50, 80, 13], ['Fecha: 01/12/2026', 50, 100]], note = 'note, 55810'
  it.each<[string, Array<[string, number, number, number?]>, string]>([
    ['sums in boxes', [['Bruto', 50, 700], ['Dto', 130, 700], ['Base', 200, 700], ['Cuota IVA', 350, 700], ['Total', 470, 700], ['1.000,00', 50, 713], ['0,00', 130, 713], ['1.000,00', 200, 713], ['210,00', 350, 713], ['1.210,00 €', 470, 713]], `${note}, total 1210 EUR, net 1000 EUR`],
    ['a column of a table', [['Trabajo', 50, 200], ['Total', 470, 200], ['Poda', 50, 215], ['90,00', 470, 215], ['Riego', 50, 230], ['60,00', 470, 230]], note],
    ['before taxes and discounts', [['Total bruto: 1.000,00 €', 300, 600], ['IVA 21%', 300, 620]], note],
    ['something kept from it', [['Total: 1.210,00 €', 300, 600], ['Retención garantía 5 %: -60,50 €', 300, 620], ['Líquido a percibir: 1.149,50 €', 300, 640]], note],
    ['a discount after it', [['Total: 1.210,00 €', 300, 600], ['Dto. pronto pago: -24,20 €', 300, 620]], note],
    ['a dash that could be a minus', [['Total - 1.000,00 €', 300, 600]], note],
    ['kilos', [['Total', 300, 600], ['860,00', 380, 600], ['kg', 430, 600]], note],
    ['kilos, and money after', [['Total', 100, 600], ['860,00', 300, 600], ['989,00 €', 480, 600]], note],
    ['prices without VAT, and a total that does not say', [['Precios sin IVA', 50, 580], ['Total: 1.000,00 €', 300, 600]], note],
    ['VAT not included, in another line', [['Total: 1.000,00 €', 300, 600], ['IVA no incluido', 50, 620]], `${note}, net 1000 EUR?`],
    ['and VAT', [['Total', 300, 600], ['1.000,00 €', 380, 600], ['+ IVA', 440, 600]], `${note}, net 1000 EUR`],
    ['total, VAT, total to be paid', [['Total: 1.000,00 €', 300, 600], ['IVA 21%: 210,00 €', 300, 620], ['Total a pagar: 1.210,00 €', 300, 640]], `${note}, total 1210 EUR, net 1000 EUR`],
    ['a limit', [['Total mínimo por pedido: 300,00 €', 50, 600]], note],
    ['what was owed', [['Total anterior: 300,00 €', 50, 600]], note],
    ['its name before the amount', [['TOTAL (IVA incluido): 121,00 €', 300, 600]], `${note}, total 121 EUR`],
  ])('%s', async (_, puts, want) => { expect(brief(await one(...N, ...puts))).toBe(want) })
  it('which paper it is, only by its title', async () => {
    expect(brief(await one(['Contrato de obra', 50, 50, 17], ['Factura', 50, 80], ['a 30 días', 200, 80], ['Total: 1.000,00 €', 300, 600]))).toBe('other')
    expect(brief(await one(['Factura: 2026-5', 50, 80], ['Albarán: 55810', 50, 96], ['Total: 1.000,00 €', 300, 600]))).toBe('?, total 1000 EUR?')
    expect(brief(await one(['FACTURA RECTIFICATIVA R-0012', 50, 80, 13], ['Rectifica la factura 2026-311', 50, 100], ['Total: 1.000,00 €', 300, 600]))).toBe('invoice, R-0012, total 1000 EUR?')
    expect(brief(await one(['Rechnung Nr. 2026-0417 vom 25.11.2026', 50, 80, 13], ['B46112233', 50, 96], ['Rechnungsbetrag: 1.000,00 EUR', 300, 600]))).toBe('invoice, 2026-0417, total 1000 EUR?')
    expect(brief(await one(['GUTSCHRIFT Nr. 4711', 50, 80, 13], ['Gesamtbetrag: 238,00- EUR', 300, 600]))).toBe('credit, 4711, total -238 EUR?')
  })
  it('an amount with less, wherever it is written', () => { expect(['-179,08 €', '179,08-', '−179,08', '-£120.00', '£-120.00', '(120,00)', '(120,00', '--1,00', '1.234.567,89 €'].map((t) => amountOf(t)?.n ?? null)).toEqual([-179.08, -179.08, -179.08, -120, -120, -120, null, null, 1234567.89]) })
})
