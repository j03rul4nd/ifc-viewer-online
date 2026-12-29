// @vitest-environment node
// The story of every element of every model whose truth is known, pressed in
// every version. The boxes the models were drawn from (../decide/truth/cases)
// say what really happened to each one; the story may say less, and never
// something else. "No change" on something that changed is the fault this is for.
import { beforeAll, describe, expect, it } from 'vitest'
import { decide, decisionsOf, undoDecision } from '../decide/log'
import { caseOf, idOf, type Case } from '../decide/truth/cases'
import { install, play, type Arrived } from '../decide/truth/kit'
import { changeIssues } from '../issues/store'
import { newIssue } from '../issues/model'
import { changeProjects, loadProjects } from '../projects/store'
import { removeDelivery, streamOf, type Delivery, type Project } from '../projects/model'
import { changeRound, dropRounds } from './store'
import { readStory } from './story-read'
import { storyOf, type Story, type StoryStep } from './story'
import type { Round, RoundChange } from './types'
import type { ClashRun } from '../round-clash/types'
import type { ClashTrend } from '../decide/types'

beforeAll(install, 60_000)

let last: Arrived
const playAll = async (c: Case): Promise<void> => { await play(c, (now) => { last = now }) }
const now = (): Project => loadProjects().find((p) => p.id === last.project.id)!
const versions = (stream: string): Delivery[] => now().deliveries.filter((d) => streamOf(d) === stream)
const steps = (s: Story | null): StoryStep[] => { if (!s || s.twice) throw new Error('it has no story'); return s.steps }
const read = (stream: string, g: string, at: string): Promise<Story | null> => readStory({ project: now(), stream, g, at })
const model = (s: StoryStep): boolean => ['appeared', 'changed', 'removed', 'quiet', 'gap'].includes(s.kind) && !(s.kind === 'gap' && s.rule)
const short = (l: StoryStep[]): string[] => l.map((s) => `${s.label} ${s.kind}${s.kind === 'gap' ? ` ${s.why}` : s.kind === 'clash' ? ` ${s.state}` : s.kind === 'decided' ? ` ${s.decision.what}${s.undone ? ' undone' : ''}` : ''}`)

/** Metres: under this the comparison itself does not see that it moved, and says "no change was seen", never "it did not change". */
const UNSEEN = 0.005
const NAMES = ['cadena', 'identificadores-nuevos', 'identificadores-repetidos', 'poco-a-poco', 'milimetros-y-metros', 'edificio-girado', 'nada-y-todo', 'datos']
describe('against the boxes they were drawn from', () => {
  it.each(NAMES)('%s: never "no change" in one that changed, nor "deleted" in one that is there', async (name) => {
    const c = caseOf(name); await playAll(c)
    const wrong: string[] = [], n = { quiet: 0, gap: 0, all: 0 }
    for (const trade of new Set(c.models.map((m) => m.d))) {
      const drawn = c.models.filter((m) => m.d === trade).sort((a, b) => a.version - b.version), chain = versions(trade)
      expect(chain.length).toBe(drawn.length)
      for (const at of new Set([0, chain.length >> 1, chain.length - 1])) for (const e of drawn[at].els.filter((_, k, l) => k % Math.ceil(l.length / 60) === 0)) {
        const g = idOf(drawn[at], e), s = await read(trade, g, chain[at].id)
        if (drawn[at].els.filter((x) => idOf(drawn[at], x) === g).length > 1) { if (!s?.twice) wrong.push(`${chain[at].label} ${e.key}: two with its id, and it has a story`); continue }
        if (s?.twice) { wrong.push(`${chain[at].label} ${e.key}: said to be twice`); continue }
        n.all++
        for (const x of steps(s).filter(model)) {
          const i = chain.findIndex((d) => d.id === x.deliveryId), b = drawn[i].els.find((y) => y.key === e.key), a = i ? drawn[i - 1].els.find((y) => y.key === e.key) : undefined
          const same = !!a && !!b && JSON.stringify([a.at, a.size, a.name, a.c, a.shape]) === JSON.stringify([b.at, b.size, b.name, b.c, b.shape]), say = (t: string): void => { wrong.push(`pressed in ${chain[at].label}, ${x.label} ${e.key}: ${t}`) }
          if (x.kind === 'quiet') { n.quiet++; if (!a || !b) say('quiet, and it was not in both'); else if (!same && drawn[i].unit === drawn[i - 1].unit && !(x.soft && (a.shape !== b.shape || Math.hypot(...a.at.map((v, k) => v - b.at[k])) < UNSEEN))) say('quiet, and it changed') }
          if (x.kind === 'gap') n.gap++
          if (x.kind === 'removed' && b) say('removed, and it is there')
          if (x.kind === 'appeared' && (!b || (a && !x.first))) say('appeared, and it was there')
        }
      }
    }
    expect(wrong.slice(0, 12)).toEqual([]); expect(n.all).toBeGreaterThan(0)
    // Where the ids last there is nothing it cannot say.
    if (name === 'cadena') expect(n.gap).toBe(0)
    if (name === 'cadena' || name === 'identificadores-nuevos') expect(n.quiet).toBeGreaterThan(n.gap)
  }, 90_000)
})

describe('the building of four versions', () => {
  const cadena = caseOf('cadena'), id = (key: string, v = 1, d = 'M'): string => { const m = cadena.models.find((x) => x.d === d && x.version === v)!; return idOf(m, m.els.find((e) => e.key === key)!) }

  it('says when it moved, what it crossed, and when it was deleted, from whatever version it is pressed in', async () => {
    await playAll(cadena)
    const [v1, , , v4] = versions('M'), one = await read('M', id('fixed/m'), v1.id), other = await read('M', id('fixed/m'), v4.id)
    expect(short(steps(one))).toEqual(short(steps(other)))
    expect(short(steps(one).filter(model))).toEqual(['v1 appeared', 'v2 changed', 'v3 quiet', 'v4 quiet'])
    expect(short(steps(one))).toContain('v2 clash resolved')
    expect(short(steps(await read('S', id('deletedBeam/s', 1, 'S'), versions('S')[0].id)).filter(model))).toEqual(['v1 appeared', 'v2 quiet', 'v3 removed'])
    // Pressed among the deleted ones of v3.
    expect(short(steps(await read('S', id('deletedBeam/s', 1, 'S'), versions('S')[2].id)).filter(model))).toEqual(['v1 appeared', 'v2 quiet', 'v3 removed'])
    expect(short(steps(await read('M', id('returns/m'), v1.id)).filter((s) => s.kind === 'clash'))).toEqual(['v1 clash found', 'v2 clash resolved', 'v4 clash new'])
  }, 60_000)

  it('a round that is missing, stale, cut or being made is a gap, and never "no change"', async () => {
    await playAll(cadena)
    const s = versions('M'), g = id('still/m')
    await dropRounds([s[1].id])
    const gone = steps(await read('M', g, s[3].id)).filter(model)
    expect(short(gone).slice(0, 2)).toEqual(['v1 appeared', 'v2 gap no-round'])
    expect(gone.find((x) => x.label === 'v2')).toMatchObject({ kind: 'gap', why: 'no-round', fill: 'compare' })
    await changeRound(s[2].id, (r) => ({ ...r, model: { ...r.model, byKind: { ...r.model.byKind, moved: 9000 } } }))
    const cut = steps(await read('M', g, s[3].id)).filter(model)
    expect(cut.find((x) => x.label === 'v3')).toMatchObject({ kind: 'gap' })
    const making = steps(await readStory({ project: now(), stream: 'M', g, at: s[3].id, making: new Set([s[3].id]) })).filter(model)
    expect(making.find((x) => x.label === 'v4')).toMatchObject({ kind: 'gap', why: 'making' })
    // A version taken away: the next one was compared with something that is not there.
    changeProjects((l) => removeDelivery(l, now().id, s[2].id))
    expect(steps(await read('M', g, s[3].id)).find((x) => x.label === 'v4')).toMatchObject({ kind: 'gap', why: 'stale', fill: 'compare', from: 'v2' })
  }, 60_000)

  it('who decided it, who has it and who took it back, also when that version was taken away', async () => {
    await playAll(cadena)
    const [, s2] = versions('S'), g = id('copy/s1', 2, 'S'), base = { projectId: now().id, stream: 'S', deliveryId: s2.id, label: 'v2', by: 'Marta' }
    const print = (k: string) => ({ k: 'problem' as const, rule: 'RULE_DUPLICATE_NAME', key: `RULE_DUPLICATE_NAME|${k}`, g: k, n: 'copy', c: 'IfcColumn', m: 'x' })
    const [yes] = (await decide([{ ...base, what: 'accept', why: 'Se demuele', prints: [print(g)] }]))!
    await decide([{ ...base, what: 'accept', why: 'De otro', prints: [print(id('deletedBeam/s', 2, 'S'))] }])
    // The same id in the other discipline is another element.
    await decide([{ ...base, stream: 'M', what: 'accept', why: 'De clima', prints: [print(g)] }])
    await undoDecision(yes.id, 'Luis')
    await changeIssues((l, next) => ({ issues: [...l, newIssue({ title: 'Quitar la copia', projectId: now().id, elements: [{ g }], origin: { deliveryId: s2.id, label: 'v2', rule: 'X', checkKey: 'k', stream: 'S' } }, next(), 'Ana')!, newIssue({ title: 'De clima', projectId: now().id, elements: [{ g }], origin: { deliveryId: 'x', label: 'v9', rule: 'X', checkKey: 'k', stream: 'M' } }, next(), 'Ana')!] }))
    const people = (l: StoryStep[]): StoryStep[] => l.filter((s) => s.kind === 'decided' || s.kind === 'issue')
    const told = people(steps(await read('S', g, versions('S')[2].id)))
    expect(short(told).sort()).toEqual(['v2 decided accept undone', 'v2 decided undo', 'v2 issue'])
    expect(told.find((s) => s.kind === 'decided' && s.of)).toMatchObject({ decision: { by: 'Luis' }, of: { why: 'Se demuele' } })
    changeProjects((l) => removeDelivery(l, now().id, s2.id))
    for (const s of people(steps(await read('S', g, versions('S')[1].id)))) expect([s.label, s.deliveryId]).toEqual(['v2', null])
    expect(await decisionsOf(now().id)).toHaveLength(4)
  }, 60_000)
})

describe('made by hand', () => {
  const el = (g: string, was?: string) => ({ g, ...(was ? { was } : {}), n: 'Muro', c: 'IfcWall' }), change = (kind: 'added' | 'removed' | 'moved', g: string, was?: string) => ({ kind, kinds: [kind], el: el(g, was), match: { method: 'guid' as RoundChange['match']['method'], confidence: 1 }, summary: { key: 'x', params: {} } })
  const round = (i: number, changes: ReturnType<typeof change>[], o: Partial<Round['model']> = {}, items: Round['items'] = []): Round => ({ v: 1, id: `d${i}`, projectId: 'p', fromId: i > 1 ? `d${i - 1}` : null, stream: '', at: '', items, counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }, proposals: [], quantities: null, timings: { total: 0 },
    model: { failure: i > 1 ? null : 'first', changes, byKind: changes.reduce<Record<string, number>>((n, c) => ({ ...n, [c.kind]: (n[c.kind] ?? 0) + 1 }), {}), elements: { before: 9, after: 9 }, overlap: 1, guidRegenerated: false, originShift: null, notCompared: { noIdentity: 0, unreadable: 0, noGeometry: 0, meshOnly: 0 }, ...o } })
  const project = (n: number) => ({ id: 'p', name: 'x', check: { kind: 'profile', id: 'quality' }, deliveries: Array.from({ length: n }, (_, i) => ({ id: `d${i + 1}`, label: `v${i + 1}`, at: new Date(Date.UTC(2026, 0, i + 1)).toISOString(), fileName: 'a.ifc', byRule: {} })) }) as unknown as Project
  const tell = (n: number, rounds: Round[], g: string, at: number, o: Partial<Parameters<typeof storyOf>[0]> = {}) => steps(storyOf({ project: project(n), stream: '', g, at: `d${at}`, rounds: new Map(rounds.map((r) => [r.id, r])), issues: [], decisions: [], runs: [], ...o }))

  it('deleted in v2 and back in v4, from both ends', () => {
    const rounds = [round(1, []), round(2, [change('removed', 'A')]), round(3, []), round(4, [change('added', 'A')])], is = ['v1 appeared', 'v2 removed', 'v4 appeared']
    expect(short(tell(4, rounds, 'A', 1))).toEqual(is); expect(short(tell(4, rounds, 'A', 4))).toEqual(is)
    expect(tell(4, rounds, 'A', 4).pop()).toMatchObject({ back: true })
  })
  it('follows the id it had, and does not take for it another one that has it now', () => {
    const rounds = [round(1, []), round(2, [change('moved', 'B', 'A')]), round(3, [change('moved', 'C', 'B'), change('added', 'A')])]
    const s = storyOf({ project: project(3), stream: '', g: 'C', at: 'd3', rounds: new Map(rounds.map((r) => [r.id, r])), issues: [], decisions: [], runs: [] })
    expect(!s.twice && [...s.ids]).toEqual([['d1', 'A'], ['d2', 'B'], ['d3', 'C']])
    expect(short(tell(3, rounds, 'A', 1))).toEqual(['v1 appeared', 'v2 changed', 'v3 changed'])
  })
  it('with ids made again it does not know, unless the models say it', () => {
    const rounds = [round(1, []), round(2, [change('moved', 'Z', 'Y')], { guidRegenerated: true }), round(3, [])]
    expect(short(tell(3, rounds, 'A', 1))).toEqual(['v1 appeared', 'v2 gap not-recognised', 'v3 gap lost'])
    const ways = new Map([['d2', { now: (g: string) => (g === 'A' ? 'B' : null), was: (g: string) => (g === 'B' ? 'A' : null) }]])
    expect(short(tell(3, rounds, 'A', 1, { ways }))).toEqual(['v1 appeared', 'v2 quiet', 'v3 quiet'])
    expect(short(tell(3, rounds, 'B', 3, { ways }))).toEqual(['v1 appeared', 'v2 quiet', 'v3 quiet'])
  })
  it('"no change was seen" when something was left out, and nothing for a split one', () => {
    expect(tell(2, [round(1, []), round(2, [], { notCompared: { noIdentity: 0, unreadable: 0, noGeometry: 3, meshOnly: 0 } })], 'A', 2)[1]).toMatchObject({ kind: 'quiet', soft: true })
    const halves = { ...change('moved', 'A'), match: { method: 'split' as const, confidence: 1 } }
    expect(short(tell(2, [round(1, []), round(2, [halves])], 'A2', 2))).toEqual(['v2 gap not-recognised'])
  })
  it('from before La Ronda: every step is a gap that can be filled, except where it was pressed', () => {
    expect(tell(3, [], 'A', 3).map((s) => [s.label, s.kind, s.kind === 'gap' && s.fill])).toEqual([['v2', 'gap', 'compare'], ['v3', 'gap', 'compare']])
  })
  it('an element of an issue that nobody has seen in the version it is pressed in is never said to be the same', () => {
    const rounds = [round(1, []), round(2, []), round(3, [])], unseen = true as const
    // Nobody knows, or the model says that it is not there: no step says "no change".
    for (const times of [undefined, new Map([['d2', () => 0]])]) expect(tell(3, rounds, 'NOBODY', 2, { unseen, times }).filter((x) => x.kind === 'quiet' || x.kind === 'appeared'), String(!!times)).toEqual([])
    // The model says that it is, or a round names it: as from the 3D.
    expect(short(tell(3, rounds, 'A', 2, { unseen, times: new Map([['d2', () => 1]]) }))).toEqual(['v1 appeared', 'v2 quiet', 'v3 quiet'])
    expect(short(tell(3, [rounds[0], round(2, [change('moved', 'A')]), rounds[2]], 'A', 2, { unseen }))).toEqual(['v1 appeared', 'v2 changed', 'v3 quiet'])
  })
  it('one model moves first and the other later: once a search finds it again, it clashes, and it has its name', () => {
    const side = (stream: string, label: string, deliveryId: string): ClashRun['sides'][number] => ({ stream, label, deliveryId, fileName: '' })
    const clash = { a: { d: 0, g: 'A', n: 'Pipe', c: 'IFCPIPESEGMENT', s: 'Level 1' }, b: { d: 1, g: 'B', n: 'Slab', c: 'IFCSLAB' }, kind: 'hard', depth: 0.05 }
    const run = (id: string, at: string, sides: ClashRun['sides'], clashes: unknown[]): ClashRun => ({ v: 1, id, projectId: 'p', at, sides, clashes, causes: [] } as unknown as ClashRun)
    const one = run('r1', '2026-01-01T10:00:00Z', [side('', 'v1', 'd1'), side('S', 'v1', 's1')], [clash]), two = run('r2', '2026-01-01T11:00:00Z', [side('', 'v1', 'd1'), side('S', 'v2', 's2')], []), three = run('r3', '2026-01-02T10:00:00Z', [side('', 'v2', 'd2'), side('S', 'v2', 's2')], [clash])
    const trend = (fromId: string, now: unknown[], before: unknown[]): ClashTrend => ({ fromId, now, before, counts: {} } as unknown as ClashTrend)
    const runs = (state: string) => [{ run: one, trend: null, before: null }, { run: two, trend: trend('r1', [], [{ i: 0, state: 'unknown', why: 'model-moved' }]), before: one }, { run: three, trend: trend('r1', [{ state, was: 0 }], []), before: one }]
    for (const state of ['same', 'unknown']) {
      const s = storyOf({ project: { ...project(2), id: 'p' }, stream: '', g: 'A', at: 'd2', rounds: new Map([['d1', round(1, [])], ['d2', round(2, [])]]), issues: [], decisions: [], runs: runs(state) })
      if (s.twice) throw new Error('twice')
      expect(short(s.steps.filter((x) => x.kind === 'clash')), state).toEqual(['v1 clash found', 'v1 clash unknown', 'v2 clash found'])
      expect(s.el).toMatchObject({ g: 'A', n: 'Pipe', storey: 'Level 1' })
    }
  })
  it('a hundred versions in a moment', () => {
    const rounds = Array.from({ length: 100 }, (_, i) => round(i + 1, i ? Array.from({ length: 5000 }, (_, k) => change('moved', `g${k}`)) : [])), t = performance.now()
    expect(tell(100, rounds, 'g4999', 50)).toHaveLength(100); expect(tell(100, rounds, 'A', 100).filter((s) => s.kind === 'quiet')).toHaveLength(99)
    expect(performance.now() - t).toBeLessThan(1500)
  })
  it('an id that is on two elements has no story', () => {
    const item = { id: 'x', state: 'same', rule: 'RULE_DUPLICATE_GUID', severity: 'error', el: el('A'), m: '' } as Round['items'][number]
    expect(storyOf({ project: project(2), stream: '', g: 'A', at: 'd2', rounds: new Map([['d2', round(2, [], {}, [item])]]), issues: [], decisions: [], runs: [] })).toEqual({ twice: { label: 'v2' } })
  })
})
