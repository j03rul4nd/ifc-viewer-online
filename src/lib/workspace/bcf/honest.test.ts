// What a file did here is told as it was: which issue is damaged, which one had been deleted, whose word and whose change it is, what it wrote over, and how to take it back later.
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../round/test-kit'
import type { Came, Plan } from './bring'

let F: typeof import('./test-file'), B: typeof import('./bring'), I: typeof import('../issues/store'), M: typeof import('../issues/model'), W: typeof import('../issues/bcf-file'), R: typeof import('../issues/remove'), U: typeof import('./undo'), P: typeof import('../issues/papers'), E: typeof import('../../evidence/store'), G: typeof import('../work/bin'), T: typeof import('./words')
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); vi.stubEnv('VITE_FEATURE_SITE', '1')
  F = await import('./test-file'); B = await import('./bring'); I = await import('../issues/store'); M = await import('../issues/model'); W = await import('../issues/bcf-file'); R = await import('../issues/remove'); U = await import('./undo'); P = await import('../issues/papers'); E = await import('../../evidence/store'); G = await import('../work/bin'); T = await import('./words')
})
beforeEach(() => clearDbs())

type Files = Record<string, Uint8Array>
const T2 = 'b1b2c3d4-0000-4000-8000-000000000002', path = `${'a1b2c3d4-0000-4000-8000-000000000001'}/markup.bcf`
const read = async (files: Files, name = 'a.bcfzip'): Promise<{ c: Came; p: Plan }> => { const x = await F.bring(files), c: Came = { name, version: '2.1', topics: x.topics, kept: x.kept, whole: x.whole, left: [], broken: x.broken }; return { c, p: (await B.plan(c))! } }
const comes = async (files: Files, chosen: string[] = [], name?: string) => { const { c, p } = await read(files, name), r = await B.bring(c, p, new Set(chosen), 'Gael', 'p1'); if (!r.ok) throw new Error(); return r }
const one = async () => (await I.allIssues()).find((i) => i.guid === F.T1)!
const out = async (v: '2.1' | '3.0' = '2.1'): Promise<string> => { const m = await W.writeBcf([await one()], v); return strFromU8(unzipSync(new Uint8Array(await m.blob.arrayBuffer()))[path]) }
/** The file edited there: `by` on `day` of December. */
const edited = (day: number, by: string, ...swap: Array<[string, string]>): Files => ({ ...F.FILE21, [path]: strToU8(swap.reduce((s, [a, b]) => { expect(s).toContain(a); return s.replace(a, b) }, F.MARKUP21).replace('</CreationAuthor>', `</CreationAuthor>${day ? `<ModifiedDate>2026-12-${String(day).padStart(2, '0')}T10:00:00Z</ModifiedDate>` : ''}${by ? `<ModifiedAuthor>${by}</ModifiedAuthor>` : ''}`)) })
const TITLE: [string, string] = ['Muro &amp; tubo', 'Another title']

it('cut in half it is told by its folder, the others come in, and nothing of it changes what was here', async () => {
  await comes(F.FILE21); const was = await one(), whole = F.MARKUP21.replace(F.T1, T2)
  for (const cut of [F.MARKUP21.indexOf('<Description>') + 20, F.MARKUP21.indexOf('</Topic>') + 20, 0]) {
    const files = { ...F.FILE21, [path]: strToU8(F.MARKUP21.slice(0, cut)), [`${T2}/markup.bcf`]: strToU8(whole) }, { c, p } = await read(files)
    expect([c.broken, c.topics.map((t) => t.guid), p.returned.length, p.fresh.length]).toEqual([[F.T1], [T2], 0, 1])
  }
  await comes({ ...F.FILE21, [path]: strToU8(F.MARKUP21.slice(0, 600)), [`${T2}/markup.bcf`]: strToU8(whole) }); expect(await one()).toEqual(was); expect(await I.allIssues()).toHaveLength(2)
  expect((await read({ [path]: strToU8(F.MARKUP21.slice(0, 600)) })).c).toMatchObject({ topics: [], broken: [F.T1] })
})

it('badly closed inside it is damaged, and one without a title does not change the title of here', async () => {
  await comes(F.FILE21); const was = await one()
  for (const bad of [F.MARKUP21.replace('</Title>', '</Titl>'), F.MARKUP21.replace('</Description>', '')]) expect((await read({ ...F.FILE21, [path]: strToU8(bad) })).c).toMatchObject({ topics: [], broken: [F.T1] })
  await comes(edited(28, 'Ana', [`<Title>${TITLE[0]}</Title>`, ''])); expect((await one()).title).toBe(was.title)
  const { p } = await read(edited(29, 'Ana', [`<Title>${TITLE[0]}</Title>`, ''])); expect(p.returned).toHaveLength(1); expect(JSON.stringify(p.returned[0].back)).not.toContain('title')
})

it('deleted here, it is not new: it comes in only if somebody says so, whole and with its number', async () => {
  await comes(F.FILE21); await I.changeIssue(F.T1, (i) => M.patchIssue(i, { assignee: 'Iván' }, 'Gael')); const was = await one(); await R.removeIssue(was, 'Marta')
  const { p } = await read(F.FILE21); expect([p.fresh.length, p.returned.length, p.gone.length]).toEqual([0, 0, 1]); expect(p.gone[0].gone).toMatchObject({ by: 'Marta', at: expect.any(String) })
  const no = await comes(F.FILE21); expect([no.fresh, no.back]).toEqual([0, 0]); expect(await I.allIssues()).toEqual([]); expect(await G.readGone()).toHaveLength(1)
  const yes = await comes(F.FILE21, [B.askKey(F.T1, B.GONE)]); expect([yes.fresh, yes.back]).toEqual([0, 1]); expect(await one()).toMatchObject({ n: was.n, assignee: 'Iván' }); expect(await one()).not.toHaveProperty('projectId'); expect(await G.readGone()).toEqual([]); expect(await out()).toContain('<Stage>Design</Stage>')
  expect(await yes.undo()).toBe(true); expect(await I.allIssues()).toEqual([]); expect(await G.readGone()).toMatchObject([{ by: 'Marta', title: was.title }])
})
it('in a project that the company has it is there again since now, and its history says who brought it back', async () => {
  const S = await import('../projects/store'), L = await import('../projects/gate'), C = await import('../projects/model')
  expect(S.changeProjects((l) => C.createProject(l, { name: 'Tower', client: '', check: { kind: 'profile', id: 'quality' }, minScore: 60 })[0])).toBe(true); const [{ id }] = S.loadProjects(); localStorage.setItem('ifc:workspace-company:v1', JSON.stringify({ shared: { projects: [{ id }] } }))
  try {
    await comes(F.FILE21); await I.changeIssue(F.T1, (i) => M.patchIssue(i, { projectId: id }, 'Marta')); const was = await one(); await R.removeIssue(was, 'Marta')
    await comes(F.FILE21, [B.askKey(F.T1, B.GONE)]); const now = await one(); expect(now.projectId).toBe(id); expect(now.home!.by).toBe('Gael'); expect(now.home!.at > was.home!.at).toBe(true)
    expect(L.loadLog().filter((e) => e.type === 'issue_back')).toMatchObject([{ by: 'Gael', projectId: id, project: 'Tower' }])
  } finally { S.changeProjects(() => []); localStorage.clear() }
})
it('with another number when somebody took the one it had', async () => {
  await comes(F.FILE21); const was = await one(); await R.removeIssue(was, 'Marta'); await I.changeIssues((l) => ({ issues: [...l, M.newIssue({ title: 'Other' }, was.n, 'yo')!] }))
  await comes(F.FILE21, [B.askKey(F.T1, B.GONE)]); const l = await I.allIssues(); expect(new Set(l.map((i) => i.n)).size).toBe(2); expect((await one()).n).toBeGreaterThan(was.n)
})

it('words of other languages are understood, and what is not ours is said as it came', () => {
  for (const [w, s] of [['Geschlossen', 'closed'], ['Gelöst', 'resolved'], ['En curso', 'in_progress'], ['Wiedereröffnet', 'open'], ['Rejeté', 'open'], ['Rechazada', 'open'], ['Chiuso', 'closed'], ['Fechado', 'closed'], ['En cours', 'in_progress'], ['Unresolved', 'open']] as const) expect([w, M.statusFromBcf(w)]).toEqual([w, s])
  for (const [w, s] of [['Hoch', 'high'], ['Kritisch', 'critical'], ['Niedrig', 'low'], ['Baja', 'low'], ['Élevée', 'high'], ['Bassa', 'low'], ['Média', 'normal']] as const) expect([w, M.priorityFromBcf(w)]).toEqual([w, s])
  expect(T.theirsOf('Geschlossen', 'Hoch')).toBeUndefined(); expect(T.theirsOf('Rejected', 'P1')).toEqual({ status: 'Rejected', priority: 'P1' }); expect(T.theirsOf('Unresolved', undefined)).toEqual({ status: 'Unresolved' })
})
it('its word is there until somebody changes it here, and goes out as it came', async () => {
  await comes(edited(0, '', ['TopicStatus="In review"', 'TopicStatus="Abgelehnt"'], ['<Priority>Medium', '<Priority>P1'])); const i = await one(); expect([i.status, i.priority, M.wordOf(i, 'status'), M.wordOf(i, 'priority')]).toEqual(['open', 'normal', 'Abgelehnt', 'P1'])
  for (const v of ['2.1', '3.0'] as const) { const m = await out(v); expect(m).toContain('TopicStatus="Abgelehnt"'); expect(m).toContain('<Priority>P1</Priority>') }
  await I.changeIssue(F.T1, (x) => M.patchIssue(x, { status: 'closed' }, 'Gael')); expect(M.wordOf(await one(), 'status')).toBe(''); expect(await out()).toContain('TopicStatus="Closed"')
})
it('one that came in when its word was not understood goes on leaving as it came', async () => {
  await comes(edited(0, '', ['<Priority>Medium', '<Priority>Hoch'])); await I.changeIssue(F.T1, (i) => ({ ...i, priority: 'normal' })); expect(await out()).toContain('<Priority>Hoch</Priority>')
})

it('what the file changed is of who it names, on the way out too', async () => {
  await comes(F.FILE21); await comes(edited(9, 'Paula', TITLE, ['TopicStatus="In review"', 'TopicStatus="Closed"']), [], 'b.bcfzip'); const i = await one()
  expect(i.events.slice(1)).toMatchObject([{ by: 'Gael', what: 'imported', to: 'b.bcfzip', who: 'Paula' }, { by: 'Paula', what: 'status', to: 'closed', file: 'b.bcfzip' }, { by: 'Paula', what: 'title', was: 'Muro & tubo', file: 'b.bcfzip' }])
  await I.changeIssue(F.T1, (x) => ({ ...x, elements: [...x.elements, { g: 'NEW' }] })); for (const v of ['2.1', '3.0'] as const) { const m = await out(v); expect(m).toContain('<ModifiedAuthor>Paula</ModifiedAuthor>'); expect(m).not.toContain('Gael') }
})
it('of nobody when the file names nobody: never of who opened it here', async () => {
  await comes(F.FILE21); await comes(edited(9, '', TITLE), [], 'b.bcfzip'); expect((await one()).events.slice(-1)).toMatchObject([{ by: '', file: 'b.bcfzip', what: 'title' }])
  await I.changeIssue(F.T1, (x) => ({ ...x, elements: [...x.elements, { g: 'NEW' }] })); expect(await out()).not.toContain('Gael')
})

it('the words it wrote over stay and can be put back', async () => {
  await comes(F.FILE21); const was = (await one()).description; await comes(edited(9, 'Paula', TITLE, ['<![CDATA[a < b]]>', 'Nothing'])); const i = await one(); expect([i.title, i.description]).toEqual(['Another title', 'Nothing'])
  const e = i.events.filter((x) => x.was !== undefined); expect(e.map((x) => [x.what, x.was])).toEqual([['title', 'Muro & tubo'], ['description', was]])
  const back = e.reduce((x, y) => M.putBack(x, y, 'Gael'), i); expect([back.title, back.description]).toEqual(['Muro & tubo', was]); expect(back.events.slice(-2)).toMatchObject([{ by: 'Gael', what: 'title', was: 'Another title' }, { by: 'Gael', what: 'description', was: 'Nothing' }])
  expect(M.readIssue(JSON.parse(JSON.stringify(back)))).toEqual(back)
})
it('an older file asks, it does not write over', async () => {
  await comes(edited(9, 'Paula')); const { p } = await read(edited(8, 'Otto', TITLE)); expect(B.newsIn(p)).toEqual([]); expect(p.returned[0].back.ask.map((a) => a.field).concat(p.returned[0].back.old ? ['old' as 'title'] : [])).not.toEqual([]); await comes(edited(8, 'Otto', TITLE)); expect((await one()).title).toBe('Muro & tubo')
  // Its comments are newer than anything here, and its title is of before.
  const late = edited(8, 'Otto', TITLE, ['2026-12-03T09:00:00Z', '2026-12-20T09:00:00Z']), q = (await read(late)).p; expect([q.returned[0].back.old, q.returned[0].back.take, q.returned[0].back.ask.map((a) => a.field)]).toEqual([false, [], ['title']])
})

it('undone days later, from what is kept: what was touched stays and is named', async () => {
  await comes(F.FILE21); const was = await one(), two = { ...edited(9, 'Paula', TITLE), [`${T2}/markup.bcf`]: strToU8(F.MARKUP21.replace(F.T1, T2)) }, r = await comes(two, [], 'b.bcfzip'); expect(await U.keepTrace(r.trace)).toBe(true)
  await I.changeIssue(T2, (i) => M.patchIssue(i, { assignee: 'Iván' }, 'Gael')); const [t] = await U.traces(); expect(t).toMatchObject({ file: 'b.bcfzip', fresh: 1, changed: 1 }); expect(await G.readGone()).toEqual([])
  const u = await U.undoImport(t); expect(u).toMatchObject({ ok: true, n: 1, stay: [{ guid: T2, assignee: 'Iván' }] }); expect(await one()).toEqual(was); expect(await U.traces()).toEqual([]); expect((await read(two)).p.returned.find((x) => x.issue.guid === F.T1)!.back.take).toEqual(['title'])
})
it('and its files go with it, but not one that somebody used since', async () => {
  const take = async () => { const { c, p } = await read(F.FILE21), papers = await P.newPapers(c, p.rows, p.wholes), r = await B.bring(c, p, new Set(), 'Gael', 'p1'); if (!r.ok) throw new Error(); const w = await P.attachCame(papers, 'Gael'); await U.keepTrace({ ...r.trace, papers: w.did, until: w.until }) }, names = async () => (await E.evidenceOf('p1')).papers.map((p) => p.name)
  await take(); expect(await names()).toEqual(['nota.pdf']); expect(await U.undoImport((await U.traces())[0])).toMatchObject({ ok: true, stay: [] }); expect(await names()).toEqual([]); expect(await I.allIssues()).toEqual([])
  await take(); await new Promise((r) => setTimeout(r, 5)); await E.say('p1', 'Gael', new Map([[(await E.evidenceOf('p1')).papers[0].id, [{ what: 'link', value: { to: 'issue', id: 'other' }, from: 'person' }]]])); await U.undoImport((await U.traces())[0]); expect(await names()).toEqual(['nota.pdf']); expect(await I.allIssues()).toEqual([])
})
it('a later import is not lost with one from before', async () => {
  await comes(F.FILE21); const a = await comes(F.FILE21); await U.keepTrace(a.trace); await comes(edited(9, 'Paula', TITLE)); await U.undoImport((await U.traces())[0]); expect((await one()).title).toBe('Another title'); expect(B.newsIn((await read(edited(9, 'Paula', TITLE))).p)).toEqual([])
})
it('only the last ten are kept', async () => { const r = await comes(F.FILE21); for (let n = 0; n < 12; n++) await U.keepTrace({ ...r.trace, id: `b-${n}`, at: new Date(Date.now() - (20 - n) * 1000).toISOString() }); expect((await U.traces()).map((t) => t.id)).toEqual(['b-11', 'b-10', 'b-9', 'b-8', 'b-7', 'b-6', 'b-5', 'b-4', 'b-3', 'b-2']) })

it('opens with the view that somebody saved here last, and before that with the first of its file', async () => {
  const { ownView } = await import('./seen'); await comes(F.FILE21); const came = (await one()).viewpoints; expect((await ownView(F.T1, came))?.guid).toBe(F.V1)
  const eye = { cameraPosition: { x: 1, y: 2, z: 3 }, cameraDirection: { x: 0, y: 0, z: -1 }, cameraUp: { x: 0, y: 1, z: 0 } }, more = [...came, { guid: 'mine-1', ...eye }, { guid: 'mine-2', ...eye }, { guid: 'no-camera' }]
  expect((await ownView(F.T1, more))?.guid).toBe('mine-2'); expect(await ownView('nobody', [])).toBeUndefined()
})
