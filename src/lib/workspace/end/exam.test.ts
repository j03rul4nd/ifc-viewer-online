// @vitest-environment node
// What a manager of an office found in the exam of 26 Dec: a table that is
// joined, an older version, an issue that does not say how it ended, and words
// of the trade. Each one as it has to be.

import { strFromU8, unzipSync } from 'fflate'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { jpeg } from '../../evidence/photo-fixture'
import type { Said } from '../../evidence/types'
import { clearDbs, installBrowser, storage } from '../round/test-kit'
import { CONTRACT, madeUp, SECRET, type MadeUp } from './made-up'

type Mods = typeof import('./job') & typeof import('./make') & typeof import('./left') & typeof import('./choose') & typeof import('./ties') & typeof import('../../evidence/store')
let m: Mods, up: MadeUp
beforeAll(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); m = { ...await import('./job'), ...await import('./make'), ...await import('./left'), ...await import('./choose'), ...await import('./ties'), ...await import('../../evidence/store') } })
beforeEach(async () => {
  clearDbs(); storage.clear(); (await import('../projects/store')).loadProjects()
  vi.stubGlobal('createImageBitmap', async () => ({ width: 1000, height: 500, close: () => undefined }))
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage: () => undefined, fillRect: () => undefined }), toBlob: (f: (b: Blob) => void) => f(new Blob([jpeg({}) as BlobPart], { type: 'image/jpeg' })) }) })
  up = await madeUp()
})
afterEach(() => vi.unstubAllGlobals())

const KINDS = ['models', 'photos', 'documents', 'issues', 'rules', 'plans'] as const
const words = (html: string): string => html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/\s+/g, ' ')
const folder = async (x: { lang?: string; talk?: boolean; docs?: (name: string, start: boolean) => boolean; kinds?: readonly (typeof KINDS)[number][] } = {}): Promise<{ files: Record<string, string>; left: string[] }> => {
  const lang = x.lang ?? 'en', job = await m.readJob(up.projectId), start = m.startsTicked(job), docs = new Set(job.documents.filter((d) => (x.docs ? x.docs(d.p.name, start.has(d.p.id)) : start.has(d.p.id))).map((d) => d.p.id))
  const made = await m.makeFolder(job, { lang, kinds: new Set(x.kinds ?? KINDS), docs, place: false, talk: !!x.talk, notes: false }, { now: '2026-12-26T10:00:00.000Z' })
  return { files: Object.fromEntries(Object.entries(unzipSync(new Uint8Array(await made.parts[0].arrayBuffer()))).map(([k, b]) => [k, strFromU8(b)])), left: made.left.map((l) => m.leftText(lang, l, 'maker')) }
}
const rows = (f: Record<string, string>, dir: string): string[] => f['index.csv'].split('\r\n').filter((r) => r.startsWith(dir))
type Doc = { id: string; name: string; at: string; said?: object[] }
let turn = 0
const say = (what: object): Said => ({ id: `x${turn++}`, at: '2026-12-06T12:00:00.000Z', by: 'Laia', ...what }) as unknown as Said
const link = (to: string, id: string, name?: string): object => ({ what: 'link', from: 'person', value: { to, id, ...(name ? { name } : {}) } })
const bring = async (...l: Doc[]): Promise<void> => {
  const one = (await m.evidenceOf(up.projectId)).papers.find((p) => p.name === CONTRACT)!
  await m.addProofs(l.map((d) => ({ ...one, id: d.id.repeat(64), name: d.name, addedAt: `${d.at}T10:00:00.000Z`, said: (d.said ?? []).map(say) }))); for (const d of l) await m.keepFile(up.projectId, d.id.repeat(64), { original: new Blob([`%PDF ${d.id}`]) })
}
const why = async (id: string): Promise<string | null> => { const job = await m.readJob(up.projectId); return m.whyNot(job.documents.find((x) => x.p.id === id.repeat(64))!, job) }
const SLAB = link('element', '1hqIFTRjfV6AWq_bMtnZwI', 'Slab S-1'), of = (id: string): object => link('proof', id.repeat(64))

describe('a table that is joined with the model', () => {
  const table = (by: string): object => ({ what: 'table', value: { sheet: 'Walls', head: 1, column: 'Mark', by } })
  it('is linked to something: it says to what, and it goes only when somebody says so, because it may have prices', async () => {
    await bring({ id: 'a', name: 'Quantities.xlsx', at: '2026-12-06', said: [table('name')] }, { id: 'b', name: 'By floor.xlsx', at: '2026-12-06', said: [table('storey')] }, { id: 'c', name: 'Apart.xlsx', at: '2026-12-06', said: [table('name'), { what: 'table', value: null }] })
    expect([await why('a'), await why('b'), await why('c')]).toEqual(['table', 'table', 'loose'])
    expect(Object.keys((await folder()).files).filter((p) => p.endsWith('.xlsx'))).toEqual([])
    const { files } = await folder({ docs: (n) => n !== 'Apart.xlsx' }); expect(rows(files, '3 Documents/Quantities')[0]).toContain('"Pieces of the model, by its rows"'); expect(words(files['index.html'])).toContain('Linked to: Floors of the model, by its rows'); expect(files['3 Documents/Apart.xlsx']).toBeUndefined()
  })
})

describe('an older version of a document', () => {
  const three = (): Promise<void> => bring({ id: '1', name: 'Guarantee.pdf', at: '2026-12-01', said: [SLAB] }, { id: '2', name: 'Guarantee.pdf', at: '2026-12-03', said: [of('1')] }, { id: '3', name: 'Guarantee.pdf', at: '2026-12-05', said: [of('2'), link('issue', up.issues[0].guid, 'Damp')] })
  it('is not ticked, and the last one is, also when only the older one was linked to something', async () => {
    await three(); expect([await why('1'), await why('2'), await why('3')]).toEqual(['older', 'older', null])
    await bring({ id: '4', name: 'Sheet.pdf', at: '2026-12-01', said: [SLAB] }, { id: '5', name: 'Sheet B.pdf', at: '2026-12-02', said: [of('4')] }); expect([await why('4'), await why('5')]).toEqual(['older', null])
    const { files, left } = await folder(), said = words(files['index.html'])
    expect(Object.keys(files).filter((p) => p.includes('Guarantee'))).toEqual(['3 Documents/Guarantee.pdf']); expect(files['3 Documents/Guarantee.pdf']).toBe('%PDF 3')
    expect(left).toContain('Older versions of documents, that have a newer one: Guarantee.pdf, Guarantee.pdf, Sheet.pdf.'); expect(said).toContain('Older versions of documents, that have a newer one: 3.')
  })
  it('two that say they are after each other are not older, and none is lost', async () => { await bring({ id: '1', name: 'A.pdf', at: '2026-12-01', said: [SLAB, of('2')] }, { id: '2', name: 'B.pdf', at: '2026-12-02', said: [SLAB, of('1')] }); expect([await why('1'), await why('2')]).toEqual([null, null]) })
  it('ticked, it goes after the last one, under it and with its mark, and in its issue too', async () => {
    await three(); const { files } = await folder({ docs: (n, s) => s || n === 'Guarantee.pdf' }), html = files['index.html']
    expect([files['3 Documents/Guarantee.pdf'], files['3 Documents/Guarantee (older version).pdf'], files['3 Documents/Guarantee (2).pdf']]).toEqual(['%PDF 3', '%PDF 2', '%PDF 1'])
    expect(rows(files, '3 Documents/Guarantee').map((r) => r.split(',')[0])).toEqual(['3 Documents/Guarantee.pdf', '3 Documents/Guarantee (older version).pdf', '3 Documents/Guarantee (2).pdf'])
    expect(rows(files, '3 Documents/Guarantee')[2]).toContain('There is a newer version: Guarantee.pdf')
    expect(html).toMatch(/Guarantee\.pdf<\/a>(?:(?!<\/li>).)*<ul><li><p class="k"><a[^>]*>Guarantee \(older version\)\.pdf<\/a><\/p><p class="w">There is a newer version: <a href="3%20Documents\/Guarantee\.pdf">Guarantee\.pdf<\/a><\/p>/)
    expect(html.match(/class="w">There is a newer version/g)).toHaveLength(2)
    // Its issue has both, if somebody attached both.
    await m.say(up.projectId, 'Laia', new Map([['2'.repeat(64), [{ what: 'link', value: { to: 'issue', id: up.issues[0].guid }, from: 'person' }]]]))
    const damp = (await folder({ docs: (n, s) => s || n === 'Guarantee.pdf' })).files['4 Issues/001 Damp in the slab.html']; expect(words(damp)).toMatch(/Guarantee\.pdf .*Guarantee \(older version\)\.pdf There is a newer version: Guarantee\.pdf/)
  })
  it('the issue has the last one in the place of the old one that did not go, and counts what is missing', async () => {
    const on = link('issue', up.issues[0].guid)
    await bring({ id: '1', name: 'Walls.xlsx', at: '2026-12-01', said: [on] }, { id: '2', name: 'Walls B.xlsx', at: '2026-12-03', said: [of('1')] }, { id: '3', name: 'Prices.pdf', at: '2026-12-03', said: [on] })
    const damp = async (off: string): Promise<string> => words((await folder({ docs: (n) => !off.split('|').includes(n) })).files['4 Issues/001 Damp in the slab.html'])
    const before = await damp('Walls.xlsx'); expect(before).toMatch(/Walls B\.xlsx.*It is the newer version of a file of this issue\./); expect(before).not.toContain('Walls.xlsx'); expect(before).not.toContain('Files of this issue that are not')
    const none = await damp('Walls.xlsx|Walls B.xlsx|Prices.pdf'); expect(none).toContain('Files of this issue that are not in this folder: 2.'); expect(none).not.toMatch(/Walls|Prices/)
  })
  it('of what was deleted, a paper that was on it does not say its name', async () => {
    await bring({ id: '1', name: 'Contract B.pdf', at: '2026-12-01', said: [link('issue', 'gone-guid', 'Something I took out'), link('version', 'gone-version', 'A version I took out'), SLAB] })
    const { files } = await folder({ docs: () => true }); expect(rows(files, '3 Documents/Contract B')).toHaveLength(1); expect(Object.values(files).join()).not.toContain('I took out')
  })
  it('without the last one it says that there is one, and not its name', async () => {
    await bring({ id: '1', name: 'Old.pdf', at: '2026-12-01', said: [SLAB] }, { id: '2', name: 'Secret name.pdf', at: '2026-12-03', said: [of('1')] })
    const { files } = await folder({ docs: (n) => n === 'Old.pdf' }); expect(words(files['index.html'])).toContain('There is a newer version of this document. It is not in this folder.'); expect(Object.values(files).join()).not.toContain('Secret name')
    for (const lang of ['es', 'ja']) expect((await folder({ lang, docs: (n) => n === 'Old.pdf' })).files['index.html']).not.toContain('There is a newer')
  })
})

describe('the numbers of a version', () => {
  // The full name that the project does not have is not written either: it is counted with the missing information (round-send/rule-words).
  it('are the ones of its page in the app, with its words', async () => {
    const { changeProjects } = await import('../projects/store')
    changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.map((d) => (d.label === 'v2' ? { ...d, errors: 0, warnings: 27, total: 32, byRule: { RULE_EMPTY_LONGNAME: 3, RULE_MISSING_TYPE: 13, RULE_MISSING_MATERIAL: 13, RULE_PROJECT_LONGNAME_MISSING: 1, RULE_DUPLICATE_NAME: 2 } } : d)) })))
    const said = words((await folder()).files['index.html']); expect(said).toContain('Missing information: 30 · Repeated names, that are seldom a fault: 2'); expect(said).not.toMatch(/Warnings/); expect(said.match(/what nobody wrote in the model/g)).toHaveLength(1)
    expect(words((await folder({ lang: 'es' })).files['index.html'])).toContain('Datos que faltan: 30')
  })
})

describe('how an issue ended', () => {
  const quiet = async (): Promise<void> => { const { changeIssues } = await import('../issues/store'), im = await import('../issues/model'); await changeIssues((l) => ({ issues: l.map((i) => (i.n === 2 ? im.addComment(i, SECRET, 'Marc', '2026-11-19T09:00:00.000Z') : i)) })) }
  it('with its comments out, how many ended ones have them is known, and the folder says when and promises no more', async () => {
    expect(m.endedQuiet(await m.readJob(up.projectId))).toBe(1); await quiet(); expect(m.endedQuiet(await m.readJob(up.projectId))).toBe(2)
    const off = (await folder()).files, page = words(off[Object.keys(off).find((p) => p.startsWith('4 Issues/002'))!])
    expect(page).toContain('Solved on November 20, 2026 by Olga.'); expect(page).not.toMatch(/What was said|said: “/); expect(Object.values(off).join()).not.toContain(SECRET)
    expect(words(off['index.html'])).toContain('who had it and when it was closed.'); expect(words(off['index.html'])).not.toContain('how it ended')
    const on = (await folder({ talk: true })).files; expect(words(on['index.html'])).toContain('how it ended'); expect(words(on['index.html'])).toContain(SECRET)
  })
})

describe('words that nobody has to know', () => {
  it('a piece without a name says what it is, and rules without a name are not called by three letters', async () => {
    const { changeIssues } = await import('../issues/store'); await changeIssues((l) => ({ issues: l.map((i) => (i.n === 3 ? { ...i, elements: [{ g: '2hqIFTRjfV6AWq_bMtnZwI', c: 'IfcSlab' }, { g: '3hqIFTRjfV6AWq_bMtnZwI' }] } : i)) }))
    const { files } = await folder(), door = words(files['4 Issues/003 The door opens the wrong way.html'])
    expect(door).toContain('A piece without a name (Slabs · 2hqIFTRjfV6AWq_bMtnZwI)'); expect(door).toContain('A piece without a name (3hqIFTRjfV6AWq_bMtnZwI)')
  })
  it('none of them is in its pages outside of brackets', async () => {
    for (const lang of ['en', 'es', 'de']) for (const [path, html] of Object.entries((await folder({ lang, talk: true })).files)) if (path.endsWith('.html')) expect(words(html).replace(/\([^)]*\)/g, ''), path).not.toMatch(/\b(IDS|BCF|GlobalId|Ifc[A-Z]\w+|LongName|clash\w*|choques?|Kollision\w*)\b/)
  })
})
