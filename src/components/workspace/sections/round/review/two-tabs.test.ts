// @vitest-environment node
// Two tabs give the same decision to two people at once, and one takes it back.
import { beforeAll, beforeEach, expect, it } from 'vitest'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { clearDbs, installBrowser, storage } from '../../../../../lib/workspace/round/test-kit'

let m: typeof import('./act') & typeof import('../../../../../lib/workspace/issues/store')
beforeAll(async () => {
  await installBrowser({ validator: () => Promise.resolve(), ids: () => Promise.resolve() })
  m = { ...await import('./act'), ...await import('../../../../../lib/workspace/issues/store') } as typeof m
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear() })

const input = { project: { id: 'p', name: 'P', deliveries: [{ id: 'v1', label: 'v1' }] }, delivery: { id: 'v1', label: 'v1', checkKey: 'k' }, round: { id: 'v1', fromId: null, items: [], proposals: [] }, issues: [], decisions: [], today: '2026-12-24' } as unknown as ReviewInput
const item = { id: 'rule:R', about: 'problems', rule: 'R', severity: 'warning', size: 1, prints: [{ k: 'problem', key: 'R|a', rule: 'R', g: 'a', c: 'IfcWall', n: 'W', m: 'x' }], els: [], storeys: [] } as unknown as ReviewItem

it('what the other tab gave to Luis stays with Luis', async () => {
  const ana = (await m.assign(item, input, 'A', { who: 'Ana', title: 't' }))!, luis = (await m.assign(item, input, 'B', { who: 'Luis', title: 't' }))!
  expect(ana.n).toBe(luis.n)
  expect(await m.takeBack(ana.back, input)).toBe(true)
  expect((await m.allIssues()).map((i) => [i.assignee, i.status])).toEqual([['Luis', 'open']])
  // Alone, it goes as if it had never been.
  expect(await m.takeBack(luis.back, input)).toBe(true)
  expect((await m.allIssues()).map((i) => i.assignee)).toEqual(['Ana'])
})
it('and with nobody else, taking it back leaves nothing', async () => {
  const ana = (await m.assign(item, input, 'A', { who: 'Ana', title: 't' }))!
  await m.takeBack(ana.back, input)
  expect(await m.allIssues()).toEqual([])
})
