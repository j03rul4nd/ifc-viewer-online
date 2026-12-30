// What somebody changed in another program and is not a field: the picture of a view and the words of a comment. It is told, asked, and what goes out says who did it.
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../round/test-kit'
import type { Came, Plan } from './bring'

let F: typeof import('./test-file'), B: typeof import('./bring'), I: typeof import('../issues/store'), M: typeof import('../issues/model'), W: typeof import('../issues/bcf-file'), K: typeof import('./back')
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); vi.stubEnv('VITE_FEATURE_SITE', '1')
  F = await import('./test-file'); B = await import('./bring'); I = await import('../issues/store'); M = await import('../issues/model'); W = await import('../issues/bcf-file'); K = await import('./back')
})
beforeEach(() => clearDbs())

type Files = Record<string, Uint8Array>
const read = async (files: Files): Promise<{ c: Came; p: Plan }> => { const x = await F.bring(files), c: Came = { name: 'a.bcfzip', version: '2.1', topics: x.topics, kept: x.kept, whole: x.whole, left: [] }; return { c, p: (await B.plan(c))! } }
const comes = async (files: Files, chosen: string[] = []) => { const { c, p } = await read(files), r = await B.bring(c, p, new Set(chosen), 'Gael', 'p1'); if (!r.ok) throw new Error(); return r }
const out = async (v: '2.1' | '3.0' = '2.1'): Promise<Files> => { const m = await W.writeBcf(await I.allIssues(), v); await m.given(); return unzipSync(new Uint8Array(await m.blob.arrayBuffer())) }
const mark = (z: Files): string => strFromU8(z[`${F.T1}/markup.bcf`])
/** Another white point, that says so in a chunk that stays. */
const OTHER = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAAAAADRSSBWAAAAC0lEQVR4nGP4/x8AAwAB//wl3FEAAAAASUVORK5CYII='), (c) => c.charCodeAt(0)), shot = (z: Files): string => Object.keys(z).find((n) => /\.(png|jpg)$/i.test(n) && !n.includes('sello'))!

it('another picture in the same view is a change: it is asked, once, and the one of here stays unless the other is chosen', async () => {
  await comes(F.FILE21); const z = await out(); expect(B.asksIn((await read(z)).p)).toBe(0)
  const back = { ...z, [shot(z)]: OTHER }, { p } = await read(back), was = (await I.getPictures([F.V1]))[F.V1]; expect([B.asksIn(p), B.newsIn(p)]).toEqual([1, []]); expect(p.returned[0].back.pictures).toMatchObject([{ guid: F.V1, ours: was }])
  expect(await comes(back)).toMatchObject({ changed: 0 }); expect((await I.getPictures([F.V1]))[F.V1]).toBe(was); expect(B.asksIn((await read(back)).p)).toBe(0)
  const ours = await out(); expect(ours[shot(ours)]).toEqual(F.PNG)
})
it('theirs chosen, it is the one that is seen and that goes out; undone, the old one is back', async () => {
  await comes(F.FILE21); const z = await out('3.0'), back = { ...z, [shot(z)]: OTHER }, key = B.askKey(F.T1, K.pictureKey(F.V1)), was = (await I.getPictures([F.V1]))[F.V1]
  const r = await comes(back, [key]); expect(r.changed).toBe(1); expect((await I.getPictures([F.V1]))[F.V1]).not.toBe(was); const now = await out('3.0'); expect(now[shot(now)]).toEqual(OTHER); await r.undo(); expect((await I.getPictures([F.V1]))[F.V1]).toBe(was)
})
it('a comment that another person changed goes out with who did it, and with ours if ours stayed', async () => {
  await comes(F.FILE21); const z = await out(), back = { ...z, [`${F.T1}/markup.bcf`]: strToU8(mark(z).replace('Mira esto', 'No mires').replace('<ModifiedDate>2026-12-03T09:00:00Z</ModifiedDate>', '<ModifiedDate>2026-12-09T09:00:00Z</ModifiedDate><ModifiedAuthor>Paula</ModifiedAuthor>')) }
  const key = B.askKey(F.T1, K.wordsKey(F.C1)); expect((await read(back)).p.returned[0].back.words).toMatchObject([{ author: 'ana@example.com', by: 'Paula', ours: 'Mira esto', theirs: 'No mires' }])
  await comes(back); for (const v of ['2.1', '3.0'] as const) { const m = mark(await out(v)); expect(m).toContain('<Comment>Mira esto</Comment>'); expect(m).toMatch(/<ModifiedAuthor>Gael<\/ModifiedAuthor>\s*<\/Comment>/) }
  clearDbs(); await comes(F.FILE21); await comes(back, [key]); const m = mark(await out()); expect(m).toContain('<Comment>No mires</Comment>'); expect(m).toContain('<ModifiedAuthor>Paula</ModifiedAuthor>'); expect((await I.allIssues())[0].comments[0]).toMatchObject({ text: 'Mira esto', changed: { by: 'Paula', text: 'No mires' } })
})
it('what its author corrected here after that is what goes, and one taken off here does not go', async () => {
  await comes(F.FILE21); const at = (n: number): string => `2027-02-0${n}T10:00:00.000Z`, more = (does: 'edit' | 'withdraw', text: string, n: number) => I.changeIssue(F.T1, (i) => ({ ...i, updated: at(n), comments: [...i.comments, { guid: `e${n}`, at: at(n), by: 'ana@example.com', text, in: F.C1, does }] }))
  await I.changeIssue(F.T1, (i) => ({ ...i, updated: at(1), comments: i.comments.map((c) => ({ ...c, changed: { at: at(1), by: 'Paula', text: 'No mires' } })) })); await more('edit', 'Mira ya', 2)
  for (const v of ['2.1', '3.0'] as const) { const m = mark(await out(v)); expect(m).toContain('<Comment>Mira ya</Comment>'); expect(m).toContain('<ModifiedAuthor>ana@example.com</ModifiedAuthor>'); expect(m).not.toContain('No mires') }
  await more('withdraw', '', 3); for (const v of ['2.1', '3.0'] as const) expect(mark(await out(v))).not.toContain('Mira')
})
it('one that came already changed is not told as the words of who began it', async () => { await comes({ ...F.FILE21, [`${F.T1}/markup.bcf`]: strToU8(F.MARKUP21.replace('</ModifiedDate>\n  </Comment>', '</ModifiedDate><ModifiedAuthor>Paula</ModifiedAuthor></Comment>')) }); expect((await I.allIssues())[0].comments[0]).toMatchObject({ by: 'ana@example.com', editedBy: 'Paula' }) })
it('who closed it is in the fields of the issue, and the comment of before goes', async () => {
  await comes(F.FILE21); const at = '2027-01-05T10:00:00.000Z'; await I.changeIssue(F.T1, (i) => M.patchIssue(i, { status: 'closed' }, 'Marta', at)); const { neverSaid } = await import('../issues/told'), [old] = neverSaid((await I.allIssues())[0])
  const z = await out(), m = mark(z); expect(m).toContain('TopicStatus="Closed"'); expect(m).toContain('<ModifiedAuthor>Marta</ModifiedAuthor>'); expect(m).not.toContain('>Closed<')
  await comes({ ...z, [`${F.T1}/markup.bcf`]: strToU8(m.replace('<Viewpoints ', `<Comment Guid="${old}"><Date>${at}</Date><Author>Marta</Author><Comment>Closed</Comment></Comment><Viewpoints `)) }); expect((await I.allIssues())[0].comments).toHaveLength(1); expect(mark(await out())).not.toContain('>Closed<')
})
