import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ThemeProvider } from '../../../../theme'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { ChangeKind } from '../../../../lib/compare/revision-types'
import type { IntakeCandidate, IntakeProposal, IssueProposal, Round, RoundChange, RoundItem, RoundState } from '../../../../lib/workspace/round/types'
import type { Opened } from '../../../../lib/workspace/round/prepare'
import WorkspacePreview from '../../WorkspacePreview'
import { firstChange } from './alike'
import { pictureGuid } from './decisions'
import { commentText, standText } from './IssuesBlock'
import type { Guess, PlanFile } from '../../../../lib/workspace/round/plan'
import { createSession, type Engine, type Goal } from './session'
import { Changes } from './Lists'
import { roundT } from './strings'
import { looseText } from './words'
import { atWork, changesCount, changesIn, complete, firstState, groupsOf, isFirst, labelsText, landOn, lookAtChange, lookAtItem, newest, noticeOf, partsOf, preselect, roundFromPath, roundPath, screenFor, sortProposals } from './view'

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
    expect(noticeOf(r)).toEqual({ kind: 'unknown', n: 3, now: 3, rules: 0, why: [['not-run', 2], ['list-cut', 1]] })
    expect(noticeOf({ ...r, model: { ...r.model, failure: 'no-file' } })).toEqual({ kind: 'failure', failure: 'no-file' })
    expect(noticeOf(round([item('new')], { fromId: null, model: { ...r.model, failure: 'first' } }))).toBeNull()
    expect(noticeOf(round([item('same')]))).toBeNull()
  })
  it('what does not meet the rules is called that, and that nobody could compare it comes after', () => {
    const asked = (o: Partial<RoundItem> = {}): RoundItem => item('unknown', { rule: 'ids:Junta one', why: 'other-check', ...o }), say = (r: Round): string => looseText(es, noticeOf(r) as never)
    expect(say(round([asked(), asked()]))).toBe('2 problemas no cumplen las reglas')
    // What failed before and nobody can look for now is not said to fail.
    expect(say(round([asked(), asked({ old: true })]))).toBe('1 problema no cumple las reglas')
    expect(say(round([asked({ old: true })]))).toBe('1 problema no se pudo comparar')
    expect(say(round([asked(), item('unknown', { why: 'not-run' })]))).toBe('2 problemas en esta versión, nuevos o de antes')
    // Counted and not listed, and all of them of the version before.
    expect(say(round([item('unknown', { why: 'list-cut', el: null, count: { before: 5, after: 0 } })]))).toBe('1 problema no se pudo comparar')
  })
  it('"nothing changed" is only for a comparison that ran in full', () => {
    const r = round([])
    expect(complete(r)).toBe(true)
    expect(complete({ ...r, model: { ...r.model, failure: 'too-big' } })).toBe(false)
    expect(complete({ ...r, model: { ...r.model, notCompared: { ...r.model.notCompared, noGeometry: 1 } } })).toBe(false)
    expect(changesIn({ ...r, model: { ...r.model, byKind: { moved: 2, unchanged: 90 } } })).toBe(2)
  })
  it('what is built goes before what changed only in its data, which is said with its number', () => {
    const ch = (kind: ChangeKind, k: number, kinds: ChangeKind[] = [kind]) => ({ kind, kinds, el: { g: `${kind}${k}`, n: `${kind} ${k}`, c: 'IfcWall' }, match: { method: 'guid', confidence: 1 }, summary: { key: kind, params: {} } }) as unknown as RoundChange
    const r = round([]), of = (l: RoundChange[], byKind: Round['model']['byKind']): Round => ({ ...r, model: { ...r.model, changes: l, byKind } })
    // One with another type that moved too is something else on site.
    const v = of([ch('type_changed', 1), ch('type_changed', 2, ['type_changed', 'moved']), ch('added', 1), ...Array.from({ length: 60 }, (_, k) => ch('properties_changed', k))], { type_changed: 2, added: 1, properties_changed: 60 })
    expect(partsOf(v)).toEqual({ built: 2, data: 61 }); expect(changesCount(v)).toBe(2)
    const html = renderToStaticMarkup(createElement(ThemeProvider, null, createElement(Changes, { round: v, chosen: null, onLook: () => undefined }))), [top, below] = html.split('data-testid="only-data"')
    expect(top).toContain('added 1'); expect(top).toContain('type_changed 2'); expect(top).not.toContain('type_changed 1'); expect(below).toMatch(/61<\/summary>/); expect(below).toContain('type_changed 1')
    expect(firstChange(v, ['type_changed'])?.now).toEqual(['type_changed2'])
    // Only data, or not all of them listed: they are not told apart, and the number is of all.
    expect([partsOf(of([ch('properties_changed', 1)], { properties_changed: 1 })), partsOf(of([ch('added', 1)], { added: 1, properties_changed: 9 })), changesCount(of([ch('added', 1)], { added: 1, properties_changed: 9 }))]).toEqual([null, null, 10])
  })
  it('a version whose data brought nothing new opens on what is new, and the clashes of always go last', () => {
    const x = { affected: false, clashes: true, fresh: false, changes: true }
    expect([landOn({ ...x, affected: true }), landOn({ ...x, fresh: true }), landOn(x), landOn({ ...x, changes: false }), landOn({ ...x, clashes: false, changes: false })]).toEqual(['affected', 'clashes', 'model', 'clashes', 'problems'])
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
    make: async () => ({}) as Round, trouble: () => 'failed', place: (id, l) => `${id} · ${l}`, chain: () => '', older: () => null, hole: async () => null, complete: async () => ({ ok: true, kept: true }),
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

  it('one made from an older version waits, once read, for somebody to say what it is; and one whose name said it is not asked twice', async () => {
    const back = { current: { label: 'v2' }, from: { label: 'v1' } } as never, said: unknown[] = [], base = engine(() => sure), prepare: Engine['prepare'] = async (o) => { const a = o.onBack ? await o.onBack(back) : 'not asked'; said.push(a); return a ? base.prepare(o) : { ok: false, why: 'stopped' } }
    const s = createSession(async () => ({ ...base, prepare }))
    s.take([file('a.ifc')]); await flush(); expect([s.get()[0].state, s.get()[0].back, made]).toEqual(['asking', back, []])
    s.answerBack(s.get()[0].id, 'option'); await flush(); expect([s.get()[0].state, s.get()[0].back, said]).toEqual(['done', undefined, ['option']])
    s.take([file('b.ifc')]); await flush(); s.answerBack(s.get()[1].id, null); await flush(); expect([s.get().length, said]).toEqual([1, ['option', null]])
    s.take([file('c.ifc')]); await flush(); s.close(s.get()[1].id); await flush(); expect([s.get().length, said[2]]).toEqual([1, null])
    const t = createSession(async () => ({ ...base, prepare, older: () => 'v2' })); t.take([file('d.ifc')]); await flush(); t.answer(t.get()[0].id, yes); await flush(); expect(said[3]).toBe('not asked')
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
  it('the file of a version that lost something completes it, alone or with others, and asks nothing', async () => {
    const filled: string[] = [], hole = { projectId: 'p', deliveryId: 'd3', label: 'v3' }
    const e = engine(() => sure, { hole: async (f) => (f.fileName === 'P3.ifc' ? hole : null), complete: async (o) => { filled.push(`${o.opened.file.name}>${o.deliveryId}`); return { ok: true, kept: true } }, plan: async (files) => ({ projects: [], guess: guess(files, true) }) })
    const s = createSession(async () => e)
    s.take([file('P3.ifc')]); await flush()
    expect([made, filled, s.get()[0]]).toMatchObject([[], ['P3.ifc>d3'], { state: 'done', result: { deliveryId: 'd3', filled: true } }])
    s.take([file('P3.ifc'), file('P4.ifc')]); await flush()
    expect([made, filled.length, s.get().map((l) => l.state)]).toEqual([['P4.ifc>p'], 2, ['done', 'done', 'done']])
  })
  it('chosen for one version it goes to that one, and says when it cannot', async () => {
    const s = createSession(async () => engine(() => sure, { complete: async () => ({ ok: false, why: 'other-file' }) }))
    s.fill('p', 'd3', file('P2.ifc'), 'P · v3'); await flush()
    expect([made, s.get()[0]]).toMatchObject([[], { state: 'failed', trouble: 'other-file', make: 'd3' }])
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
  it('dropped on a project, one that does not say its discipline is asked, and never put on top of another model', async () => {
    const s = createSession(async () => engine(() => sure, { unsaid: () => true, within: () => ({ kind: 'ask', candidates: [cand('mine')], discipline: 'X', newName: 'H' }) }))
    s.take([file('modelo.ifc')], { into: 'mine' }); await flush()
    expect([s.get()[0].state, s.get()[0].opened?.proposal.kind, made]).toEqual(['asking', 'new', []])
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

it('several versions are said by their labels, and many by the first and the last', () => {
  expect([labelsText(['v5', 'v6'], 'es'), labelsText(['v5', 'v6', 'v7', 'v8'], 'es')]).toEqual(['v5 y v6', 'v5 – v8'])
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

it('a version that is ready takes nobody away from a review, a message or something half written', () => {
  const at = (tag: string, value = '', type = ''): Element => Object.assign(document.createElement(tag), { value, ...(type ? { type } : {}) })
  expect(['/workspace/round/p/d/review', `/workspace/${roundPath('p', 'd')}/send`].map((x) => atWork(x, null))).toEqual([true, true])
  expect(['/workspace', '/workspace/projects/p', `/workspace/${roundPath('p', 'd')}`].map((x) => atWork(x, null))).toEqual([false, false, false])
  expect([at('textarea', 'Lo hablé con'), at('input', 'Casa'), at('textarea', '  '), at('input', 'on', 'checkbox'), at('button')].map((x) => atWork('/workspace', x))).toEqual([true, true, false, false, false])
})
