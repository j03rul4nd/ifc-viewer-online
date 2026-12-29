// @vitest-environment node
// The exam of docs/PAPERS.md: nothing wrong. What stays empty is counted, and
// what is marked as doubtful too.

import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { expect, it } from 'vitest'
import { makeNotes, type Truth } from './exam/notes'
import { pdfOf } from './exam/pdf'
import { readNote, type NoteRead } from './note'
import { amountOf, bare, dayAt, firmsIn } from './note-words'
import { wordsOf, type Word } from './pdf-words'

const pages = async (bytes: Uint8Array): Promise<Word[][]> => {
  const doc = await pdfjs.getDocument({ data: bytes, verbosity: 0 }).promise, out: Word[][] = []
  for (let i = 1; i <= Math.min(3, doc.numPages); i++) out.push(await wordsOf(await doc.getPage(i) as never)); await doc.destroy(); return out
}
type Field = 'supplier' | 'number' | 'day' | 'total'
const right = (t: Truth, f: Field, r: NoteRead): boolean => (f === 'supplier' ? bare(r.supplier!.v) === bare(t.supplier) : f === 'number' ? r.number!.v === t.number : f === 'day' ? r.day!.v === t.date : r.total!.v.toFixed(2) === t.total && r.total!.money === t.currency)
const says = (t: Truth, f: Field): boolean => t.kind === 'text' && (f !== 'total' || !!t.total)

it('of 120 delivery notes, nothing is read wrong', async () => {
  const count: Record<string, number> = {}, bad: string[] = [], add = (k: string): void => { count[k] = (count[k] ?? 0) + 1 }
  for (const { truth: t, bytes } of makeNotes()) {
    const r = readNote(await pages(bytes)); expect(r.is, t.file).toBe(t.kind === 'scan' ? 'scan' : 'note')
    for (const f of ['supplier', 'number', 'day', 'total'] as const) {
      const got = r[f]
      if (!got) { add(`${f}: ${says(t, f) ? 'empty, and the paper says it' : 'empty, and the paper does not say it'}`); if (says(t, f)) bad.push(`(empty) ${t.file} ${f}`); continue }
      if (says(t, f) && right(t, f, r)) add(`${f}: right${got.sure ? '' : ', marked as doubtful'}`); else { add(`${f}: WRONG`); bad.push(`${t.file} ${f}: ${JSON.stringify(got)} and it is ${JSON.stringify(t)}`) }
    }
  }
  if (process.env.SHOW_EXAM) (await import('node:fs')).writeFileSync(process.env.SHOW_EXAM, JSON.stringify({ count, bad }, null, 1))
  expect(Object.keys(count).filter((k) => k.includes('WRONG'))).toEqual([])
}, 60_000)

it('with any one of its words taken out, or all of them in another order, it says less and never something else', async () => {
  const seen = new Set<string>(), bad: string[] = []; let tried = 0
  for (const { truth: t, bytes } of makeNotes()) {
    if (t.kind === 'scan' || seen.has(t.supplier + !t.total)) continue; seen.add(t.supplier + !t.total)
    const all = await pages(bytes), look = (l: Word[][], what: string): void => { tried++; const r = readNote(l); for (const f of ['supplier', 'number', 'day', 'total'] as const) if (r[f] && !(says(t, f) && right(t, f, r))) bad.push(`${t.file} without “${what}”: ${f} ${JSON.stringify(r[f]!.v)}`) }
    look(all.map((l) => [...l].reverse()), 'its order')
    all.forEach((l, i) => l.forEach((w, j) => look(all.map((x, k) => (k === i ? x.filter((_, n) => n !== j) : x)), w.t)))
  }
  expect(tried).toBeGreaterThan(400); expect(bad).toEqual([])
}, 60_000)

it('says nothing of another paper, nor of what two words say in two ways', async () => {
  const one = async (...puts: Array<[string, number, number]>): Promise<NoteRead> => readNote(await pages(pdfOf([{ puts: puts.map(([text, x, y]) => ({ text, x, y })) }])))
  expect(await one(['Contrato de obra', 50, 50], ['Total 1.200,00 €', 50, 80])).toEqual({ is: 'other' })
  expect((await one(['Albarán nº: 1234', 50, 50], ['Nº de albarán: 1235', 50, 80])).number).toBeUndefined()
  // Of a paper of who writes the month first nobody knows which day it is.
  expect((await one(['Delivery Note', 50, 50], ['Date: 04/05/2026', 50, 80], ['Acme Gravel Inc', 50, 100])).day).toBeUndefined()
  expect((await one(['Delivery Note', 50, 50], ['Date: 04/25/2026', 50, 80])).day?.v).toBe('2026-04-25')
  expect((await one(['Albarán', 50, 50], ['Total', 50, 80], ['1.200,00', 200, 80])).total).toMatchObject({ v: 1200, money: '', sure: false })
  expect((await one(['Albarán', 50, 50], ['Total', 50, 80], ['1.500', 200, 80])).total).toBeUndefined()
  // Only who it goes to is named: it is not taken for who sends it.
  expect((await one(['Albarán', 50, 50], ['Obras Peña, S.L.', 50, 80])).supplier).toBeUndefined()
})
it('reads the other three languages by their own words', async () => {
  const one = async (...puts: Array<[string, number, number]>): Promise<NoteRead> => readNote(await pages(pdfOf([{ puts: puts.map(([text, x, y]) => ({ text, x, y })) }])))
  expect(await one(['Documento di trasporto n. 455/26', 50, 50], ['Data: 3 marzo 2026', 50, 70], ['Fornitore: Laterizi Bruni S.r.l.', 50, 90], ['Totale documento', 300, 600], ['1.220,00 €', 480, 600])).toMatchObject({ number: { v: '455/26' }, day: { v: '2026-03-03' }, supplier: { v: 'Laterizi Bruni S.r.l.' }, total: { v: 1220, money: 'EUR' } })
  expect(await one(['Guia de remessa n.º 2026/88', 50, 50], ['Data: 03-04-2026', 50, 70], ['Fornecedor: Tijolos do Vale, Lda', 50, 90])).toMatchObject({ number: { v: '2026/88' }, day: { v: '2026-04-03', sure: true }, supplier: { v: 'Tijolos do Vale, Lda' } })
  expect(await one(['Albarà núm. 771', 50, 50], ['Data: 9 de març de 2026', 50, 70], ['Total amb IVA', 300, 600], ['242,00 €', 480, 600])).toMatchObject({ number: { v: '771' }, day: { v: '2026-03-09' }, total: { v: 242, sure: true } })
})
it('knows an amount, a day and a company, and what is not one', () => {
  expect([amountOf('3.557,40 €'), amountOf('£1,234.50'), amountOf('1 234,50 €'), amountOf('1.500'), amountOf('12/01'), amountOf('1.234.50')].map((x) => x?.n ?? null)).toEqual([3557.4, 1234.5, 1234.5, null, null, null])
  expect([dayAt('31/02/2026'), dayAt('2026-3-9')?.day, dayAt('1er mars 2026')?.day, dayAt('12.1.26')?.day]).toEqual([null, '2026-03-09', '2026-03-01', '2026-01-12'])
  expect(firmsIn('Supplier: Corrib Steel Supplies Ltd, Dock Road')).toEqual(['Corrib Steel Supplies Ltd']); expect(firmsIn('Arena lavada 0/4')).toEqual([])
})
