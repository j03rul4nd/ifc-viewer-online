// @vitest-environment node
// Two tabs give the same decision to two people at once, and one takes it back.
import { beforeAll, beforeEach, expect, it } from 'vitest'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { clearDbs, installBrowser, storage } from '../../../../../lib/workspace/round/test-kit'

let m: typeof import('./act') & typeof import('../../../../../lib/workspace/issues/store') & typeof import('../../../../../lib/workspace/decide/log')
beforeAll(async () => {
  await installBrowser({ validator: () => Promise.resolve(), ids: () => Promise.resolve() })
  m = { ...await import('./act'), ...await import('../../../../../lib/workspace/issues/store'), ...await import('../../../../../lib/workspace/decide/log') } as typeof m
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear() })

const input = { project: { id: 'p', name: 'P', deliveries: [{ id: 'v1', label: 'v1' }] }, delivery: { id: 'v1', label: 'v1', checkKey: 'k' }, round: { id: 'v1', fromId: null, items: [], proposals: [] }, issues: [], decisions: [], today: '2026-12-24' } as unknown as ReviewInput
const item = { id: 'rule:R', about: 'problems', rule: 'R', severity: 'warning', size: 1, prints: [{ k: 'problem', key: 'R|a', rule: 'R', g: 'a', c: 'IfcWall', n: 'W', m: 'x' }], els: [], storeys: [] } as unknown as ReviewItem

it('what the other tab gave to Luis stays with Luis', async () => {
  const ana = (await m.assign([{ i: item, title: 't' }], input, 'A', { who: 'Ana' }))!, luis = (await m.assign([{ i: item, title: 't' }], input, 'B', { who: 'Luis' }))!
  expect(ana.n).toBe(luis.n)
  expect(await m.takeBack(ana.back, input)).toBe(true)
  expect((await m.allIssues()).map((i) => [i.assignee, i.status])).toEqual([['Luis', 'open']])
  // Alone, it goes as if it had never been.
  expect(await m.takeBack(luis.back, input)).toBe(true)
  expect((await m.allIssues()).map((i) => i.assignee)).toEqual(['Ana'])
})
it('and with nobody else, taking it back leaves nothing', async () => {
  const ana = (await m.assign([{ i: item, title: 't' }], input, 'A', { who: 'Ana' }))!
  await m.takeBack(ana.back, input)
  expect(await m.allIssues()).toEqual([])
})

it('what one tab gives and the other accepts right after is nobody’s job, and taking it back gives it again', async () => {
  await m.assign([{ i: item, title: 't' }], input, 'A', { who: 'Diego' })
  const yes = (await m.accept([item], input, 'B', 'As agreed'))!, status = async (): Promise<string[]> => (await m.allIssues()).map((i) => `${i.assignee} ${i.status}`)
  expect(await status()).toEqual(['Diego closed'])
  expect(await m.takeBack(yes.back, input)).toBe(true); expect(await status()).toEqual(['Diego open'])
  // The same from the list of what was decided, another day.
  await m.accept([item], input, 'B', 'As agreed'); const line = (await m.decisionsOf('p')).filter((d) => d.what === 'accept').pop()!
  expect(await status()).toEqual(['Diego closed']); expect(await m.takeBack(await m.backOfLine(line), input)).toBe(true); expect(await status()).toEqual(['Diego open'])
  // Another problem that is accepted closes nothing.
  await m.accept([{ ...item, id: 'z', prints: [{ k: 'problem', key: 'R|z', rule: 'R', g: 'z', c: 'IfcWall', n: 'W', m: 'x' }] } as unknown as ReviewItem], input, 'B', 'No'); expect(await status()).toEqual(['Diego open'])
})

const three = ['a', 'b', 'c'].map((g) => ({ ...item, id: g, rule: `R${g}`, prints: [{ k: 'problem', key: `R${g}|${g}`, rule: `R${g}`, g, c: 'IfcWall', n: 'W', m: 'x' }] }) as unknown as ReviewItem)
it('three to one person: an issue for each in the order of the list, and all of them back in one go', async () => {
  const { liveOf } = await import('../../../../../lib/workspace/decide/line'), live = async (): Promise<string[]> => liveOf(await m.decisionsOf('p')).map((d) => d.what)
  const x = (await m.assign(three.map((i) => ({ i, title: i.id })), input, 'A', { who: 'Marta' }))!
  expect([(await m.allIssues()).map((i) => [i.n, i.title, i.assignee]), await live()]).toEqual([[[1, 'a', 'Marta'], [2, 'b', 'Marta'], [3, 'c', 'Marta']], ['assign', 'assign', 'assign']])
  expect(await m.takeBack(x.back, input)).toBe(true)
  expect([await m.allIssues(), await live()]).toEqual([[], []])
  const y = (await m.accept(three, input, 'A', 'As agreed'))!
  expect([y.ids, await live()]).toEqual([['a', 'b', 'c'], ['accept', 'accept', 'accept']])
  expect(await m.takeBack(y.back, input)).toBe(true)
  expect(await live()).toEqual([])
})

it('an issue one tab closes is not left open by the other: the second one is told, and nothing changes', async () => {
  const { putRound, getRound } = await import('../../../../../lib/workspace/round/store'), { newIssue } = await import('../../../../../lib/workspace/issues/model')
  await m.changeIssues((_, next) => ({ issues: [newIssue({ title: 'A wall', assignee: '' }, next(), 'A')!] }))
  const [i] = await m.allIssues(), proposal = { guid: i.guid, n: i.n, title: i.title, assignee: '', suggest: 'resolve', left: 0, of: 1, gone: 0, unknown: 0, now: [], before: [] }
  const round = { v: 1, id: 'v1', projectId: 'p', fromId: null, stream: '', at: '2026-12-24T10:00:00.000Z', items: [], counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }, proposals: [proposal], quantities: null, timings: { total: 1 }, model: { failure: 'first', changes: [], guidRegenerated: false } }
  expect(await putRound(round as never)).toBe(true)
  const both = { ...input, round } as unknown as ReviewInput, it_ = { id: `issue:${i.guid}`, about: 'issue', issue: { guid: i.guid, n: i.n } } as unknown as ReviewItem, say = (): string => 'said'
  expect(await m.settleIssue(it_, both, 'close', say)).toMatchObject({ what: 'close' })
  // This tab still has on screen what it read before.
  expect(await m.settleIssue(it_, both, 'keep', say)).toBe('taken')
  expect([(await m.allIssues())[0].status, (await getRound('v1'))!.proposals[0].done?.what]).toEqual(['resolved', 'resolved'])
})
