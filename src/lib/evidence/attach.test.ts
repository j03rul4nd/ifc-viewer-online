// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, fullStores, installBrowser } from '../workspace/round/test-kit'
import { attachFiles, joinVersions, keepApart, link, takeOff, undoBrought } from './attach'
import { attachedTo, isLater, lookOf, newestOf, opensAs, sameDocument, spotsOf } from './spots'
import { evidenceOf, putBack, unsay } from './store'
import type { Proof } from './types'

await installBrowser({ validator: async () => undefined, ids: async () => undefined })
const P = 'p1', wall = { to: 'element' as const, id: '2O2Fr$t4X7Zf8NOew3FLOH', name: 'Wall 3' }, issue = { to: 'issue' as const, id: 'i-9', name: 'Damp' }
const file = (name: string, body = name, type = ''): File => new File([body], name, { type })
const papers = async (): Promise<Proof[]> => (await evidenceOf(P)).papers

describe('a file attached to a place', () => {
  beforeEach(() => { clearDbs() })
  it('is once, and its links are many', async () => {
    const a = await attachFiles(P, [file('guarantee.pdf', '%PDF-1')], wall, 'Marta'), b = await attachFiles(P, [file('copy of guarantee.pdf', '%PDF-1')], issue, 'Ivan')
    expect(b.ids).toEqual(a.ids); expect(b.fresh).toEqual([]); expect(a.fresh).toEqual(a.ids)
    const [one, ...more] = await papers(); expect(more).toEqual([]); expect(one.name).toBe('guarantee.pdf')
    expect(spotsOf(one)).toEqual([{ to: 'element', id: wall.id, name: 'Wall 3' }, { to: 'issue', id: 'i-9', name: 'Damp' }])
    expect(attachedTo(await papers(), 'issue', 'i-9')).toHaveLength(1); expect(attachedTo(await papers(), 'issue', 'i-1')).toEqual([])
  })
  it('a point inside it is said again as many times as needed, and the last one counts', async () => {
    const { ids } = await attachFiles(P, [file('report.pdf')], issue, 'Marta'), at = async () => spotsOf((await papers())[0])[0].at
    const one = await link(P, 'Marta', ids, { ...issue, at: { page: 2, x: 0.5, y: 0.25 } }); expect(one).toBeTruthy(); expect(await link(P, 'Marta', ids, { ...issue, at: { page: 2, x: 0.5, y: 0.25 } })).toBe('')
    const two = await link(P, 'Marta', ids, { ...issue, at: { page: 3 } }); expect(await at()).toEqual({ page: 3 }); await unsay(P, two!); expect(await at()).toEqual({ page: 2, x: 0.5, y: 0.25 })
    expect(await link(P, 'Marta', ids, issue)).toBe(''); expect(spotsOf((await papers())[0])).toHaveLength(1)
  })
  it('undone, the ones that were here stay with their other places', async () => {
    await attachFiles(P, [file('a.pdf', 'a')], wall, 'Marta')
    const b = await attachFiles(P, [file('a.pdf', 'a'), file('b.xlsx', 'b')], issue, 'Marta'); expect(b.documents).toBe(2)
    expect(await undoBrought(P, b)).toBe(true)
    const left = await papers(); expect(left.map((p) => p.name)).toEqual(['a.pdf']); expect(spotsOf(left[0]).map((x) => x.to)).toEqual(['element'])
  })
  it('off one place it stays in the other, and it can go back', async () => {
    const a = await attachFiles(P, [file('a.pdf', 'a')], wall, 'Marta'); await link(P, 'Marta', a.ids, issue)
    const at = await takeOff(P, a.ids[0], wall); expect(spotsOf((await papers())[0]).map((x) => x.to)).toEqual(['issue'])
    expect(await putBack(P, a.ids[0], at!)).toBe(true); expect(spotsOf((await papers())[0]).map((x) => x.to)).toEqual(['element', 'issue'])
  })
  it('twice to the same place says it once', async () => {
    const a = await attachFiles(P, [file('a.pdf', 'a')], wall, 'Marta'); expect(await link(P, 'Marta', a.ids, wall)).toBe('')
    expect((await papers())[0].said).toHaveLength(1)
  })
  it('says what could not be kept, by its name', async () => {
    const r = await attachFiles(P, [file('empty.docx', ''), file('ok.docx', 'x')], wall, 'Marta'); expect(r.empty).toEqual(['empty.docx']); expect(r.documents).toBe(1)
    fullStores.add('files'); const full = await attachFiles(P, [file('no.pdf', 'no')], wall, 'Marta'); expect(full.noRoom).toEqual(['no.pdf']); expect(full.ids).toEqual([]); expect((await papers()).map((p) => p.name)).toEqual(['ok.docx'])
  })
  it('a screenshot is a picture and not a photo of the site', async () => {
    const r = await attachFiles(P, [file('Captura de pantalla.png', '\x89PNG no camera', 'image/png')], issue, 'Marta')
    expect(r.photos).toBe(0); expect(r.documents).toBe(1); expect((await evidenceOf(P)).proofs).toEqual([])
  })
})

describe('versions of a document', () => {
  beforeEach(() => { clearDbs() })
  const bring = async (...names: string[]): Promise<Proof[]> => { for (const n of names) await attachFiles(P, [file(n)], null, 'Marta'); return papers() }
  it('a name proposes, whichever came first', async () => {
    const all = await bring('Memoria estructura rev C.pdf', 'Memoria estructura rev B.pdf', 'Memoria estructura rev C.docx', 'Memoria instalaciones rev D.pdf')
    const by = (n: string): Proof => all.find((p) => p.name === n)!, r = sameDocument(all, by('Memoria estructura rev B.pdf'))
    expect(r?.older.name).toBe('Memoria estructura rev B.pdf'); expect(r?.later.name).toBe('Memoria estructura rev C.pdf')
    expect(sameDocument(all, by('Memoria instalaciones rev D.pdf'))).toBeNull(); expect(sameDocument(all, by('Memoria estructura rev C.docx'))).toBeNull()
  })
  it('the revisions of a sheet as offices number them are proposed, and floors are not', async () => {
    const all = await bring('CASA-PL-010-P01.pdf', 'CASA-PL-010-P02.pdf', 'A-101_S2_P03.pdf', 'A-101_S4_C01.pdf', 'B-7.P01.01.pdf', 'B-7.P01.02.pdf', 'Casa P01.pdf', 'Casa P02.pdf', 'CASA-PL-011-P01.pdf')
    const by = (n: string): Proof => all.find((p) => p.name === n)!, before = (n: string): string | undefined => { const r = sameDocument(all, by(n)); return r?.later.name === n ? r.older.name : undefined }
    expect([before('CASA-PL-010-P02.pdf'), before('A-101_S4_C01.pdf'), before('B-7.P01.02.pdf')]).toEqual(['CASA-PL-010-P01.pdf', 'A-101_S2_P03.pdf', 'B-7.P01.01.pdf'])
    for (const n of ['Casa P01.pdf', 'Casa P02.pdf', 'CASA-PL-011-P01.pdf']) expect(sameDocument(all, by(n)), n).toBeNull()
  })
  it('joined, the old one keeps its place and says which is the last', async () => {
    const [a, b] = await bring('Plan v1.pdf', 'Plan v2.pdf'); await link(P, 'Marta', [a.id], wall); await joinVersions(P, 'Marta', a, b)
    await bring('Plan v3.pdf'); let all = await papers(); const c = all.find((p) => p.name === 'Plan v3.pdf')!, r = sameDocument(all, c)
    expect(r?.older.name).toBe('Plan v2.pdf'); await joinVersions(P, 'Marta', r!.older, r!.later); all = await papers()
    expect(newestOf(all, a.id)?.name).toBe('Plan v3.pdf'); expect(newestOf(all, c.id)).toBeNull()
    expect(attachedTo(all, 'element', wall.id).map((p) => p.name)).toEqual(['Plan v1.pdf']); expect(all.map((p) => sameDocument(all, p))).toEqual([null, null, null])
  })
  it('told that it is another one, it is not asked again', async () => {
    const [a, b] = await bring('Acta 2026-11-03.pdf', 'Acta 2026-11-10.pdf'); expect(sameDocument(await papers(), b)?.older.name).toBe(a.name)
    await keepApart(P, 'Marta', a, b); const all = await papers(); expect(all.map((p) => sameDocument(all, p))).toEqual([null, null])
  })
  it('a line that bites its tail stops', async () => {
    const [a, b] = await bring('x v1.pdf', 'x v2.pdf'); await joinVersions(P, 'M', a, b); await joinVersions(P, 'M', b, a)
    const all = await papers(); expect(newestOf(all, a.id)?.id).toBe(b.id)
  })
  it('the day in the name counts more than the day it came', () => {
    const at = (name: string, addedAt: string) => ({ name, addedAt })
    expect(isLater(at('M 2026-11-10.pdf', '1'), at('M 2026-11-03.pdf', '2'))).toBe(true); expect(isLater(at('M v2.pdf', '1'), at('M v10.pdf', '0'))).toBe(false); expect(isLater(at('M.pdf', '2'), at('M v1.pdf', '1'))).toBe(true)
  })
})

it('what could run from here is only downloaded', () => {
  for (const n of ['a.html', 'a.svg', 'a.xml', 'a.xhtml', 'pdf', 'a.pdf.html', 'a.xlsm']) expect(opensAs(n), n).toBeNull()
  expect(opensAs('A.PDF')).toBe('application/pdf'); expect(opensAs('a.csv')).toMatch(/^text\/plain/); expect(lookOf('a.XLSM')).toBe('table')
})
