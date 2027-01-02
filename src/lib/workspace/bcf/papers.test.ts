// The documents of an issue: they go in its BCF in the three versions, the ones that come in are attached, and one that is taken off here does not go nor come back.
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../round/test-kit'
import type { Issue } from '../issues/model'
import type { Came } from './bring'
import { codeOf, paperKey, papersIn, withoutPapers, type Paper } from './papers'
import type { Ver } from './kept'

let F: typeof import('./test-file'), B: typeof import('./bring'), Z: typeof import('./zip'), I: typeof import('../issues/store'), M: typeof import('../issues/model'), P: typeof import('../issues/papers'), W: typeof import('../issues/bcf-file'), E: typeof import('../../evidence/store'), A: typeof import('../../evidence/attach')
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); vi.stubEnv('VITE_FEATURE_SITE', '1')
  F = await import('./test-file'); B = await import('./bring'); Z = await import('./zip'); I = await import('../issues/store'); M = await import('../issues/model'); P = await import('../issues/papers'); W = await import('../issues/bcf-file'); E = await import('../../evidence/store'); A = await import('../../evidence/attach')
})
beforeEach(() => clearDbs())

// The papers come after the issue: a fixed day before them, whatever today is.
vi.setSystemTime(new Date('2026-12-20T09:00:00Z'))

const paper = (name: string, text: string, id: string): Paper => ({ id: id.repeat(64), name, b: strToU8(text), at: '2027-01-02T10:00:00.000Z', by: 'Marta' })
const came = async (files: Record<string, Uint8Array>, name = 'a.bcfzip'): Promise<Came> => { const c = await F.bring(files); return { name, version: '2.1', topics: c.topics, kept: c.kept, whole: c.whole, left: [] } }
const comes = async (files: Record<string, Uint8Array>, by = 'Ivan', theirs = false): Promise<{ asked: string[]; n: number; files: number; undo: () => Promise<boolean> }> => {
  const c = await came(files), p = (await B.plan(c))!, l = await P.newPapers(c, p.rows, p.wholes), asked = [...l].flatMap(([g, x]) => x.flatMap((y) => (y.instead ? [`${y.instead.name} < ${strFromU8(y.b)}`, B.askKey(g, paperKey(y.id))] : []))), r = await B.bring(c, p, new Set(), by, 'p1'); if (!r.ok) throw new Error()
  const w = await P.attachCame(l, by, new Set(theirs ? asked : [])); return { asked: asked.filter((x) => x.includes(' < ')), n: [...l.values()].flat().length, files: w.files, undo: async () => (await w.undo()) && r.undo() }
}
const papers = async (): Promise<string[]> => (await E.evidenceOf('p1')).papers.map((p) => p.name).sort()
const given = async (l: readonly Issue[], v: Ver, take = true): Promise<Record<string, Uint8Array>> => { const m = await W.writeBcf(l, v, take); await m.given(); expect(m.missing).toEqual([]); return unzipSync(new Uint8Array(await m.blob.arrayBuffer())) }

describe('in the file', () => {
  it.each(['2.0', '2.1', '3.0'] as const)('one that came and one that was born here take them, and they are read back: %s', async (v) => {
    const from = v !== '2.0' ? F.FILE21 : { ...F.FILE21, 'bcf.version': strToU8('<Version VersionId="2.0" />'), [`${F.T1}/markup.bcf`]: strToU8(F.MARKUP21.replace(/DocumentReference\b/g, 'DocumentReferences').replace('RelatedTopic ', 'RelatedTopics ')) }
    const { topics, kept, whole } = await F.bring(from), old = M.fromTopic(topics[0], 1, 'Ivan', 'p1'), born = { ...M.fromTopic({ ...topics[0], guid: 'b1b2c3d4-0000-4000-8000-000000000009', viewpoints: [], comments: [] }, 2, 'Ivan', 'p1') }
    const l = [paper('acta & firma.pdf', 'one', 'a'), paper('nota.pdf', 'other note', 'b'), paper('markup.bcf', 'x', 'c')], going = [{ issue: old, topic: M.toTopic(old), kept: kept[0], papers: l }, // One born here goes in 2.0 never: it is offered only when all of them came in it.
      ...(v === '2.0' ? [] : [{ issue: born, topic: M.toTopic(born), papers: l }])]
    const { zip } = Z.makeZip(going, whole ? [whole] : [], v), back = await F.bring(unzipSync(zip)); expect(back.kept).toHaveLength(going.length)
    for (const k of back.kept) {
      const its = papersIn(k, back.whole), text = its.map((x) => strFromU8(x.b)); expect(text.sort()).toEqual(k.guid === old.guid ? ['PDF', 'one', 'other note', 'x'] : ['one', 'other note', 'x'])
      expect(k.markup).toContain('<ModifiedDate>2027-01-02T10:00:00.000Z</ModifiedDate>'); expect(k.markup).toContain('<ModifiedAuthor>Marta</ModifiedAuthor>')
    }
    // 3.0 keeps each file once, however many issues name it.
    if (v === '3.0') expect(back.whole!.files.filter((f) => f.p.startsWith('documents/'))).toHaveLength(4)
    // Sent again with the same ones, they are not there twice.
    const again = Z.makeZip([{ issue: old, topic: M.toTopic(old), kept: back.kept.find((k) => k.guid === old.guid)!, papers: l }], back.whole ? [back.whole] : [], v), k2 = (await F.bring(unzipSync(again.zip)))
    expect(papersIn(k2.kept[0], k2.whole)).toHaveLength(4)
  })
  it('an address outside, or a file that is not there, is not a document', async () => {
    const m = F.MARKUP21.replace('isExternal="false"><ReferencedDocument>nota.pdf', 'isExternal="true"><ReferencedDocument>https://example.com/nota.pdf'), k = (await F.bring({ ...F.FILE21, [`${F.T1}/markup.bcf`]: strToU8(m) })).kept[0]
    expect(papersIn(k, null)).toEqual([]); expect(papersIn({ ...(await F.bring(F.FILE21)).kept[0], files: [] }, null)).toEqual([])
  })
  it('one is taken off without touching the rest', async () => { const k = (await F.bring(F.FILE21)).kept[0], n = withoutPapers(k, papersIn(k, null)); expect(n.markup).not.toContain('DocumentReference'); expect(n.markup).toContain('<RelatedTopic'); expect(n.files.map((f) => f.p).sort()).toEqual(['Foto.png', 'Vista.bcfv', 'sello.png']) })
  it('the same file has the same code, and it is a code', () => { expect(codeOf('ab'.repeat(32), F.T1)).toBe(codeOf('ab'.repeat(32), F.T1)); expect(codeOf('ab'.repeat(32), F.T1)).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/); expect(codeOf('ab'.repeat(32))).not.toBe(codeOf('cd'.repeat(32))) })
})

describe('here', () => {
  it('what comes is attached to its issue, and undone goes with it', async () => {
    const c = await comes(F.FILE21); expect([c.n, c.files]).toEqual([1, 1]); const p = (await E.evidenceOf('p1')).papers[0]; expect(p.name).toBe('nota.pdf'); expect(p.said[0].value).toMatchObject({ to: 'issue', id: F.T1 })
    expect((await comes(F.FILE21)).n).toBe(0); expect(await papers()).toEqual(['nota.pdf'])
  })
  it('undone at once, nothing is left', async () => { const c = await comes(F.FILE21); expect(await c.undo()).toBe(true); expect(await papers()).toEqual([]); expect(await I.allIssues()).toEqual([]) })
  it('taken off here, it does not go out and does not come back', async () => {
    await comes(F.FILE21); const id = (await E.evidenceOf('p1')).papers[0].id; await E.dropProofs('p1', [id])
    for (const v of ['2.1', '3.0'] as const) for (const take of [true, false]) { const z = await given(await I.allIssues(), v, take); expect(Object.keys(z).some((n) => /nota\.pdf$|^documents/.test(n))).toBe(false); expect(strFromU8(z[`${F.T1}/markup.bcf`])).not.toContain('DocumentReference') }
    expect((await comes(F.FILE21)).n).toBe(0); expect(await papers()).toEqual([])
  })
  it('one attached here goes, and is not attached twice when it comes back', async () => {
    await comes(F.FILE21); await A.attachFiles('p1', [new File(['new'], 'albarán.pdf')], { to: 'issue', id: F.T1 }, 'Marta')
    const without = await given(await I.allIssues(), '2.1', false); expect(Object.keys(without).some((n) => n.includes('albar'))).toBe(false)
    const z = await given(await I.allIssues(), '2.1'); expect(strFromU8(z[`${F.T1}/albarán.pdf`])).toBe('new'); expect(strFromU8(z[`${F.T1}/nota.pdf`])).toBe('PDF')
    expect((await comes(z, 'Olga')).n).toBe(0); await E.dropProofs('p1'); expect((await comes(z, 'Olga')).n).toBe(0); expect(await papers()).toEqual([])
  })
  it('one that comes back with other bytes in the same place is asked: ours stays, or theirs comes beside it as the later one', async () => {
    for (const v of ['2.1', '3.0'] as const) for (const born of [false, true]) for (const theirs of [false, true]) {
      clearDbs(); await comes(F.FILE21); if (born) await A.attachFiles('p1', [new File(['new'], 'plano.pdf')], { to: 'issue', id: F.T1 }, 'Marta')
      const z = await given(await I.allIssues(), v), was = born ? 'new' : 'PDF', name = born ? 'plano.pdf' : 'nota.pdf', back = Object.fromEntries(Object.entries(z).map(([p, b]) => [p, strFromU8(b) === was ? strToU8('OTHER') : b])), c = await comes(back, 'Olga', theirs)
      expect(c.asked).toEqual([`${name} < OTHER`]); expect(c.files).toBe(theirs ? 1 : 0); const l = (await E.evidenceOf('p1')).papers, its = l.filter((p) => p.name === name); expect(its).toHaveLength(theirs ? 2 : 1); if (theirs) expect(its.some((p) => p.said.some((s) => s.what === 'link' && s.value.to === 'proof'))).toBe(true)
      expect((await comes(back, 'Olga')).n).toBe(0); const out = Object.values(await given(await I.allIssues(), v)).map((b) => strFromU8(b)); expect(out.filter((x) => x === was)).toHaveLength(1); expect(out.filter((x) => x === 'OTHER')).toHaveLength(theirs ? 1 : 0)
      if (theirs) { expect(await c.undo()).toBe(true); expect((await E.evidenceOf('p1')).papers.filter((p) => p.name === name)).toHaveLength(1) }
    }
  })
  it('a page or a point that is marked is said, because it does not go', async () => {
    await comes(F.FILE21); const p = (await E.evidenceOf('p1')).papers[0]; expect((await P.papersWith(await I.allIssues())).marked).toEqual([])
    await A.link('p1', 'Marta', [p.id], { to: 'issue', id: F.T1, name: 'x', at: { page: 3, x: 0.2, y: 0.4 } } as never); expect((await P.papersWith(await I.allIssues())).marked).toEqual(['nota.pdf'])
  })
  it('says before what would go', async () => {
    await comes(F.FILE21); expect(await P.papersWith(await I.allIssues())).toMatchObject({ files: 1, bytes: 3, photos: 0, stay: [] }); expect(await P.papersWith([])).toMatchObject({ files: 0 })
  })
})
