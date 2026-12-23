import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ThemeProvider } from '../../../../theme'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { IntakeCandidate, IntakeProposal, IssueProposal, Round, RoundItem, RoundState } from '../../../../lib/workspace/round/types'
import type { Opened } from '../../../../lib/workspace/round/prepare'
import WorkspacePreview from '../../WorkspacePreview'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'
import { putRound } from '../../../../lib/workspace/round/store'
import { roundLines } from './alerts'
import { pictureGuid } from './decisions'
import { commentText, standText } from './IssuesBlock'
import type { Guess, PlanFile } from '../../../../lib/workspace/round/plan'
import { createSession, type Engine, type Goal } from './session'
import { roundT } from './strings'
import { changesIn, complete, firstState, groupsOf, isFirst, labelsText, lookAtChange, lookAtItem, newest, noticeOf, preselect, roundFromPath, roundPath, screenFor, sortProposals } from './view'
import { spentText } from './words'

const item = (state: RoundState, o: Partial<RoundItem> = {}): RoundItem => ({ id: `${state}${Math.random()}`, state, rule: 'R1', severity: 'warning', el: { g: 'a', n: '', c: 'IfcWall' }, m: '', ...o })
const round = (items: RoundItem[], o: Partial<Round> = {}): Round => {
  const counts = { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }
  for (const i of items) counts[i.state]++
  return {
    v: 1, id: 'd2', projectId: 'p', fromId: 'd1', stream: '', at: '', items, counts, proposals: [], quantities: null, timings: { total: 1 },
    model: { failure: null, changes: [], byKind: {}, elements: { before: 1, after: 1 }, overlap: 1, guidRegenerated: false, originShift: null, notCompared: { noIdentity: 0, unreadable: 0, noGeometry: 0, meshOnly: 0 } }, ...o,
  }
}
const cand = (projectId: string, o: Partial<IntakeCandidate> = {}): IntakeCandidate => ({ projectId, stream: '', newStream: false, label: 'v2', afterId: 'd1', score: 50, reasons: ['same-code'], ...o })
const es = (t: string, v?: Record<string, unknown>): string => roundT('es', t, v)

describe('what the round screen shows', () => {
  it('opens on what is new, or the next that has something', () => {
    expect(firstState(round([item('fixed'), item('new')]))).toBe('new')
    expect(firstState(round([item('fixed'), item('unknown')]))).toBe('fixed')
    expect(firstState(round([item('unknown')]))).toBe('unknown')
    expect(firstState(round([]))).toBe('new')
  })
  it('groups by rule, errors first and then the longest, and only what was asked for', () => {
    const r = round([item('new', { rule: 'few' }), item('new', { rule: 'many' }), item('new', { rule: 'many' }), item('new', { rule: 'bad', severity: 'error' }), item('fixed', { rule: 'few' })])
    expect(groupsOf(r, 'new').map((g) => [g.rule, g.items.length])).toEqual([['bad', 1], ['many', 2], ['few', 1]])
    expect(groupsOf(r, 'all').flatMap((g) => g.items)).toHaveLength(5)
  })
  it('a first version has nothing to be compared with', () => {
    expect(isFirst(round([item('new')], { fromId: null }))).toBe(true)
    expect(isFirst(round([item('new')]))).toBe(false)
  })
  it('says what was not compared, the model first', () => {
    const r = round([item('unknown', { why: 'list-cut' }), item('unknown', { why: 'not-run' }), item('unknown', { why: 'not-run' })])
    expect(noticeOf(r)).toEqual({ kind: 'unknown', n: 3, why: [['not-run', 2], ['list-cut', 1]] })
    expect(noticeOf({ ...r, model: { ...r.model, failure: 'no-file' } })).toEqual({ kind: 'failure', failure: 'no-file' })
    expect(noticeOf(round([item('new')], { fromId: null, model: { ...r.model, failure: 'first' } }))).toBeNull()
    expect(noticeOf(round([item('same')]))).toBeNull()
  })
  it('"nothing changed" is only for a comparison that ran in full', () => {
    const r = round([])
    expect(complete(r)).toBe(true)
    expect(complete({ ...r, model: { ...r.model, failure: 'too-big' } })).toBe(false)
    expect(complete({ ...r, model: { ...r.model, notCompared: { ...r.model.notCompared, noGeometry: 1 } } })).toBe(false)
    expect(changesIn({ ...r, model: { ...r.model, byKind: { moved: 2, unchanged: 90 } } })).toBe(2)
  })
  it('looks at a deleted element where it was, and at a renamed one with each of its ids', () => {
    expect(lookAtItem(item('gone', { el: { g: 'x', n: '', c: '' } }))).toMatchObject({ now: [], before: ['x'], side: 'before' })
    expect(lookAtItem(item('same', { el: { g: 'x', was: 'w', n: '', c: '' } }))).toMatchObject({ now: ['x'], before: ['w'], side: 'after' })
    expect(lookAtItem(item('same', { el: null }))).toBeNull()
    expect(lookAtChange({ kind: 'added', kinds: ['added'], el: { g: 'n', n: '', c: '' }, match: { method: 'none', confidence: 1 }, summary: { key: 'added', params: {} } })).toMatchObject({ now: ['n'], before: [], side: 'after' })
  })
  it('has its own address', () => {
    expect(roundFromPath(`/workspace/${roundPath('p1', 'd9')}`)).toEqual({ projectId: 'p1', deliveryId: 'd9' })
    expect(roundFromPath('/workspace/projects/p1')).toBeNull()
  })
  it('only the newest of each discipline still asks for something', () => {
    const p = { deliveries: [{ id: 'a1' }, { id: 's1', stream: 'S' }, { id: 'a2' }] } as unknown as Project
    expect(newest(p).map((d) => d.id)).toEqual(['a2', 's1'])
  })
  it('says how long it took', () => { expect([spentText(200), spentText(41_200), spentText(125_000), spentText(120_000)]).toEqual(['1 s', '41 s', '2 min 5 s', '2 min']) })
})

describe('the issues of a round', () => {
  const p = (o: Partial<IssueProposal>): IssueProposal => ({ guid: 'g', n: 4, title: 't', assignee: '', suggest: 'resolve', left: 0, of: 4, gone: 0, unknown: 0, now: [], before: [], ...o })
  it('apart by what each one needs; decided ones go last', () => {
    const s = sortProposals([p({ guid: '1' }), p({ guid: '2', suggest: 'ask' }), p({ guid: '3', suggest: 'reopen' }), p({ guid: '4', done: { what: 'kept', at: '', by: '' } })])
    expect([s.fixed, s.ask, s.back, s.done].map((l) => l.map((x) => x.guid))).toEqual([['1'], ['2'], ['3'], ['4']])
  })
  it('explains the ones a person has to look at, and never calls a deleted one fixed', () => {
    expect(standText(es, p({ suggest: 'ask', gone: 2 }))).toBe('Se borraron 2 de 4')
    expect(standText(es, p({ suggest: 'ask', gone: 1, left: 1, unknown: 1 }))).toBe('Sigue fallando 1 de 4 · Se borró 1 de 4 · No se pudo comparar 1 de 4')
    expect(commentText(es, p({}), 'v3')).toBe('Resuelta en v3: Ya no falla ninguno de los 4.')
    expect(commentText(es, p({ suggest: 'ask', gone: 2 }), 'v3')).toBe('Dada por resuelta en v3: Se borraron 2 de 4.')
  })
  it('the same picture has always the same id, with the shape BCF wants', () => {
    expect(pictureGuid('d2:g:after')).toBe(pictureGuid('d2:g:after'))
    expect(pictureGuid('d2:g:after')).not.toBe(pictureGuid('d2:g:before'))
    expect(pictureGuid('d2:g:after')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})

describe('the question on the way in', () => {
  const sure: IntakeProposal = { kind: 'sure', pick: cand('p'), discipline: 'A', others: [] }
  const ask = (candidates: IntakeCandidate[]): IntakeProposal => ({ kind: 'ask', candidates, discipline: 'X', newName: 'n' })
  it('has one screen for each proposal', () => {
    expect([sure, ask([]), { kind: 'new', discipline: 'X', newName: '' } as const, { kind: 'twin', projectId: 'p', deliveryId: 'd', label: 'v1' } as const].map(screenFor)).toEqual(['confirm', 'choose', 'new', 'twin'])
  })
  it('chooses beforehand only with evidence', () => {
    expect(preselect(ask([cand('p', { reasons: ['similar-name'], score: 20 }), cand('q', { reasons: ['only-project'], score: 5 })]))).toBe(0)
    expect(preselect(ask([cand('p', { reasons: ['only-project'], score: 5 })]))).toBeNull()
    expect(preselect(ask([cand('p', { score: 50 }), cand('q', { score: 50 })]))).toBeNull()
    expect(preselect(ask([cand('p', { score: 50 }), cand('q', { score: 50 })]), 'q')).toBe(1)
  })
})

describe('the queue', () => {
  const file = (name: string): File => new File(['x'], name)
  const opened = (f: File, proposal: IntakeProposal): Opened => ({ file: f, proposal, facts: { fileName: f.name } } as unknown as Opened)
  const made: string[] = []
  const flush = async (): Promise<void> => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 0)) }
  const engine = (propose: (f: File) => IntakeProposal, o: Partial<Engine> = {}): Engine => ({
    open: async (f) => opened(f, propose(f)), within: (x, id) => ({ kind: 'sure', pick: cand(id), discipline: 'A', others: [] }) as IntakeProposal,
    prepare: async ({ opened: x, to }) => { made.push(`${x.file.name}>${'projectId' in to ? to.projectId : 'new'}`); return { ok: true, projectId: 'p', delivery: { id: `d-${x.file.name}` }, round: {}, kept: true } as never },
    make: async () => ({}) as Round, trouble: () => 'failed', place: (id, l) => `${id} · ${l}`, chain: () => '', older: () => null,
    look: async (f) => ({ facts: { fileName: f.name } as never, ids: new Set() }), plan: async (files) => ({ projects: [], guess: guess(files, false) }), goals: (x) => goals(x.files.map((f) => f.key)), ...o,
  })
  const guess = (files: readonly PlanFile[], clear: boolean, aside: Guess['aside'] = []): Guess => ({ projects: [], choice: new Map(files.map((f) => [f.key, 'p'])), streams: new Map(), aside, doubts: new Map(), clear })
  const goals = (keys: number[]): Map<number, Goal> => new Map(keys.map((k) => [k, { to: { projectId: 'p', stream: '' }, where: `P · ${k}`, stream: '', discipline: 'A', auto: true }]))
  beforeEach(() => { made.length = 0 })
  const sure: IntakeProposal = { kind: 'sure', pick: cand('p'), discipline: 'A', others: [] }
  const yes = { to: { projectId: 'p', stream: '' }, where: 'P · v2' }

  const unsure: IntakeProposal = { kind: 'ask', candidates: [cand('p')], discipline: 'A', newName: 'P' }
  it('asks when there is doubt, prepares, and says where it ended', async () => {
    const done = vi.fn(), s = createSession(async () => engine(() => unsure), done)
    s.take([file('a.ifc')]); await flush()
    expect(s.get()[0].state).toBe('asking')
    expect(made).toEqual([])
    s.answer(s.get()[0].id, yes); await flush()
    expect(s.get()[0]).toMatchObject({ state: 'done', result: { projectId: 'p', deliveryId: 'd-a.ifc' } })
    expect(done).toHaveBeenCalledWith(expect.objectContaining({ state: 'done' }), true)
  })
  it('does not ask what is clear, and says that nobody chose it', async () => {
    const autos: unknown[] = [], base = engine(() => sure), s = createSession(async () => ({ ...base, prepare: async (o) => { autos.push(o.auto); return base.prepare(o) } }))
    s.take([file('a.ifc')]); await flush(); s.take([file('b.ifc')], { into: 'p' }); await flush()
    expect([made, autos]).toEqual([['a.ifc>p', 'b.ifc>p'], [true, false]])
  })
  it('one that looks older than what is there is asked, also dropped on its project', async () => {
    const s = createSession(async () => engine(() => sure, { older: () => 'v3' }))
    s.take([file('a.ifc')], { into: 'p' }); await flush()
    expect([s.get()[0].state, s.get()[0].older, made]).toEqual(['asking', 'v3', []])
  })

  it('several are read first and asked once, in the order that was agreed', async () => {
    const s = createSession(async () => engine(() => unsure))
    s.take([file('P10.ifc'), file('P2.ifc'), file('notes.pdf')]); await flush()
    expect(s.get().map((l) => [l.name, l.state])).toEqual([['notes.pdf', 'failed'], ['P2.ifc', 'asking'], ['P10.ifc', 'asking']])
    const [, a, b] = s.get()
    s.agree(goals([b.id, a.id])); await flush()
    expect(made).toEqual(['P10.ifc>p', 'P2.ifc>p'])
    // What could not be read was said on that screen.
    expect(s.get().map((l) => l.state)).toEqual(['done', 'done'])
    expect(s.plan()).toBeNull()
  })
  it('several with a clear place go on without a question; the repeated one is said', async () => {
    const s = createSession(async () => engine(() => sure, { plan: async (files) => ({ projects: [], guess: guess(files, true, [{ key: files[0].key, why: 'twin', of: 'v1' }]) }), goals: (x) => goals([x.files[1].key]) }))
    s.take([file('a.ifc'), file('b.ifc')]); await flush()
    expect(made).toEqual(['b.ifc>p'])
    expect(s.get().map((l) => [l.name, l.state, l.label])).toEqual([['a.ifc', 'failed', 'v1'], ['b.ifc', 'done', undefined]])
  })
  it('saying no to the plan leaves nothing, and what was dropped after goes on', async () => {
    const s = createSession(async () => engine(() => sure))
    s.take([file('a.ifc'), file('b.ifc')]); s.take([file('c.ifc')]); await flush()
    s.agree(null); await flush()
    expect([made, s.get().map((l) => l.name)]).toEqual([['c.ifc>p'], ['c.ifc']])
  })
  it('a new project is made once, by the first of its files that gets there', async () => {
    const to = { newProject: { name: 'Nave', check: { kind: 'profile' as const, id: 'quality' } } }, base = engine(() => sure), where: string[] = []
    const e: Engine = { ...base, chain: () => 'own', prepare: async (o) => { where.push('projectId' in o.to ? `${o.to.projectId}/${o.to.stream}` : 'new'); return o.opened.file.name === 'a.ifc' ? { ok: false, why: 'no-room' } : base.prepare(o) } }
    const s = createSession(async () => e)
    s.take([file('a.ifc'), file('b.ifc'), file('c.ifc')]); await flush()
    s.agree(new Map(s.get().map((l) => [l.id, { to, shared: 'new:1', where: 'Nave', stream: 'S', discipline: 'S' }]))); await flush()
    // The first one failed: the second makes the project, and the third follows it as the project is now.
    expect(where).toEqual(['new', 'new', 'p/own'])
  })
  it('one that cannot be read does not stop the others', async () => {
    const s = createSession(async () => engine(() => sure, { look: async (f) => { if (f.name === 'a.ifc') throw new Error(); return { facts: {} as never, ids: new Set() } }, trouble: () => 'cut' }))
    s.take([file('a.ifc'), file('b.ifc')]); await flush()
    expect(s.get().map((l) => [l.state, l.trouble])).toEqual([['failed', 'cut'], ['asking', undefined]])
    expect(s.plan()?.files).toHaveLength(1)
  })
  it('dropped on a project with another code, it is asked', async () => {
    const s = createSession(async () => engine(() => sure, { within: () => ({ kind: 'new', discipline: 'A', newName: 'Hospital', foreign: true }) }))
    s.take([file('HOSP.ifc')], { into: 'mine' }); await flush()
    expect([s.get()[0].state, made]).toEqual(['asking', []])
  })
  it('dropped on a project there is nothing to ask', async () => {
    const s = createSession(async () => engine(() => ({ kind: 'ask', candidates: [cand('q')], discipline: 'X', newName: '' })))
    s.take([file('a.ifc')], { into: 'mine' }); await flush()
    expect(made).toEqual(['a.ifc>mine'])
  })
  it('stopping one leaves nothing of it and goes on with the next', async () => {
    let signal: AbortSignal | undefined
    const s = createSession(async () => engine(() => unsure, { prepare: (o) => new Promise((res) => { signal = o.signal; o.signal.addEventListener('abort', () => res({ ok: false, why: 'stopped' })) }) }))
    s.take([file('a.ifc')], { into: 'p' }); s.take([file('b.ifc')]); await flush()
    s.close(s.get()[0].id); await flush()
    expect(signal?.aborted).toBe(true)
    expect(s.get().map((l) => [l.name, l.state])).toEqual([['b.ifc', 'asking']])
  })
  it('says what went wrong and never forgets a file', async () => {
    const s = createSession(async () => engine(() => sure, { open: async () => { throw new Error() }, trouble: () => 'cut' }))
    s.take([file('a.ifc')]); await flush()
    expect(s.get()[0]).toMatchObject({ state: 'failed', trouble: 'cut' })
  })
  it('the bar only goes forward, with two steps at once too', async () => {
    let step: ((s: 'rules' | 'model', n: number) => void) | undefined
    const s = createSession(async () => engine(() => sure, { prepare: (o) => { step = o.onStep; return new Promise(() => undefined) } })), seen: number[] = []
    s.take([file('a.ifc')], { into: 'p' }); await flush()
    for (const [k, n] of [['rules', 50], ['model', 20], ['rules', 10], ['model', 90]] as const) { step!(k, n); seen.push(s.get()[0].pct) }
    expect(seen).toEqual([...seen].sort((a, b) => a - b))
    expect(s.get()[0].step).toBe('model')
  })
})

describe('the rounds in Today', () => {
  const g = globalThis as unknown as Record<string, unknown>, was = g.indexedDB
  beforeEach(async () => { clearDbs(); const none = async (): Promise<void> => {}; await installBrowser({ validator: none, ids: none }) })
  afterEach(() => { g.indexedDB = was })
  const proposal = (guid: string, done?: IssueProposal['done']): IssueProposal => ({ guid, n: 1, title: 't', assignee: '', suggest: 'resolve', left: 0, of: 1, gone: 0, unknown: 0, now: [], before: [], done })
  const project = { id: 'p', name: 'Casa', discipline: 'Arquitectura', deliveries: [{ id: 'd1', label: 'v1', at: '1', fileName: 'CASA-A-P01.ifc' }, { id: 'd2', label: 'v2', at: '2', fileName: 'CASA-A-P02.ifc' }] } as unknown as Project
  it('one line for the newest, with what waits and what is new', async () => {
    await putRound(round([item('new')], { proposals: [proposal('a'), proposal('b', { what: 'kept', at: '', by: '' })] }))
    const { lines, said } = await roundLines([project], 'es', new Set())
    expect(lines.map((l) => [l.title, l.why])).toEqual([['Casa · Arquitectura · v2', '1 incidencia por decidir · 1 problema nuevo']])
    // What somebody left open is not offered again as fixed by another line.
    expect(said).toEqual(['a', 'b'])
    expect((await roundLines([project], 'es', new Set(['d2']))).lines).toEqual([])
  })
  it('a first version is not news, and neither is a round with nothing to do', async () => {
    await putRound(round([item('new')], { fromId: null }))
    expect((await roundLines([{ ...project, deliveries: project.deliveries.slice(1) }], 'es', new Set())).lines).toEqual([])
    await putRound(round([item('fixed')]))
    expect((await roundLines([project], 'es', new Set())).lines).toEqual([])
  })
})

describe('a round of another comparison, or of another building, in Today', () => {
  const g = globalThis as unknown as Record<string, unknown>, was = g.indexedDB
  beforeEach(async () => { clearDbs(); const none = async (): Promise<void> => {}; await installBrowser({ validator: none, ids: none }) })
  afterEach(() => { g.indexedDB = was })
  const project = { id: 'p', name: 'Casa', discipline: 'Arquitectura', deliveries: [{ id: 'd1', label: 'v1', at: '1', fileName: 'a.ifc' }, { id: 'd2', label: 'v2', at: '2', fileName: 'b.ifc' }] } as unknown as Project
  const ask: IssueProposal = { guid: 'a', n: 1, title: 't', assignee: '', suggest: 'ask', left: 0, of: 1, gone: 0, unknown: 1, now: [], before: [] }
  it('says what it needs, never its numbers, and leaves its issues to the others', async () => {
    const list = async () => { const x = await roundLines([project], 'es', new Set()); return [x.lines.map((l) => l.why), x.said] }
    await putRound(round([item('new')], { fromId: 'gone', proposals: [ask] }))
    expect(await list()).toEqual([['Hay que volver a compararla'], []])
    const other = round([item('unknown', { why: 'other-model' })], { proposals: [ask] })
    await putRound({ ...other, model: { ...other.model, failure: 'other-model' } })
    expect(await list()).toEqual([['Una de sus versiones parece de otro edificio'], []])
    // Once a person said that it is the same project, it is a round like any other.
    await putRound({ ...other, model: { ...other.model, failure: 'other-model' }, sameProject: true })
    expect(await list()).toEqual([['1 incidencia por decidir'], ['a']])
  })
  it('several versions are said by their labels, and many by the first and the last', () => {
    expect([labelsText(['v5', 'v6'], 'es'), labelsText(['v5', 'v6', 'v7', 'v8'], 'es')]).toEqual(['v5 y v6', 'v5 – v8'])
  })
})

describe('the switch', () => {
  const html = (): string => renderToStaticMarkup(createElement(ThemeProvider, null, createElement(WorkspacePreview, { onNavigateHome: () => {} })))
  afterEach(() => { sessionStorage.clear(); history.replaceState(null, '', '/') })
  it('off, the overview has its own actions and its plan', () => {
    history.replaceState(null, '', '/workspace')
    const off = html()
    expect(off).toMatch(/<button[^>]*bg-\[var\(--accent\)\][^>]*>Add files</)
    expect(off).toContain('<option value="pro" selected="">')
  })
  it('on, it opens on the plan that has rounds', () => {
    history.replaceState(null, '', '/workspace?round=1')
    const on = html()
    expect(on).toContain('<option value="team" selected="">')
    expect(on).not.toMatch(/<button[^>]*bg-\[var\(--accent\)\][^>]*>Add files</)
  })
})
