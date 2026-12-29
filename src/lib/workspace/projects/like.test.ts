import { expect, it } from 'vitest'
import { createProject, setPrices, updateProject, type Project } from './model'
import { createWork, setState, type WorkItem } from '../work/model'
import { addAll, bringsOf, canBeLike, dayFrom, newTasks } from './like'

// Written before looking at what comes out. The old one began on Monday 7 September 2026; today is Monday 28 December 2026.
const OLD = '2026-09-07T08:00:00.000Z', TODAY = '2026-12-28'
function world(): { p: Project; items: WorkItem[] } {
  let [l, made] = createProject([], { name: 'Campus', client: 'Town hall', discipline: 'MEP', check: { kind: 'profile', id: 'quality' }, minScore: 80 }, OLD)
  l = setPrices(updateProject(l, made!.id, { onDelivery: { open: 'errors', assignee: 'Leo', days: 5, sync: true } }), made!.id, { currency: 'EUR', prices: { IFCWALL: { unit: 'm3', price: 90 } }, updated: OLD })
  const id = made!.id; let items: WorkItem[] = []
  const add = (w: Parameters<typeof createWork>[1]): void => { items = createWork(items, w, OLD)[0] }
  add({ title: 'Ask for the files', author: 'me', projectId: id, due: '2026-09-09', assignees: ['ana'], labels: ['start'], body: 'Call 600 000 000', checklist: [{ text: 'Structure', done: true }], links: [{ type: 'file', id: 'f1', label: 'a.ifc' }] })
  add({ title: 'Weekly meeting', author: 'me', projectId: id, due: '2026-09-11' })
  add({ title: 'weekly meeting ', author: 'me', projectId: id, due: '2026-09-18' })
  add({ title: 'No day', author: 'me', projectId: id, priority: 'high' })
  add({ title: 'From before', author: 'me', projectId: id, due: '2026-09-01' })
  add({ title: 'Is it blue?', author: 'me', projectId: id, ask: true })
  add({ title: 'Of another job', author: 'me', projectId: 'p_other', due: '2026-09-09' })
  items = setState(items, 1, 'done', 'me', OLD)
  return { p: l[0], items }
}
it('brings what the project decided and its tasks, and nothing that belongs to that job', () => {
  const { p, items } = world(), b = bringsOf(p, items)
  expect([b.discipline, b.minScore, b.follow?.assignee, Object.keys(b.prices!.prices)]).toEqual(['MEP', 80, 'Leo', ['IFCWALL']])
  expect(b.tasks.map((t) => [t.title, t.after])).toEqual([['Ask for the files', 2], ['Weekly meeting', 4], ['No day', null], ['From before', null]])
  const made = addAll(items, newTasks(b.tasks, 'p_new', 'me', TODAY)).filter((i) => i.projectId === 'p_new').sort((x, y) => x.n - y.n)
  expect(made.map((i) => [i.title, i.due, i.state])).toEqual([['Ask for the files', '2026-12-30', 'open'], ['Weekly meeting', '2027-01-01', 'open'], ['No day', undefined, 'open'], ['From before', undefined, 'open']])
  expect(made[0]).toMatchObject({ body: '', links: [], assignees: ['ana'], labels: ['start'], checklist: [{ text: 'Structure', done: false }] })
  expect(made[2].priority).toBe('high')
})
it('a day that falls on a weekend goes to the Monday, and the first day is today', () => {
  expect(dayFrom(TODAY, 5)).toBe('2027-01-04')
  expect(dayFrom(TODAY, 0)).toBe(TODAY)
  expect(dayFrom('2027-01-02', 0)).toBe('2027-01-02')
  expect(dayFrom(TODAY, null)).toBeUndefined()
})
it('the last used goes first, and the example is not offered', () => {
  const { p } = world(), a = { ...p, id: 'a', updated: '2026-10-01' }, b = { ...p, id: 'b', updated: '2026-12-01' }, e = { ...p, id: 'e', example: true as const }
  expect(canBeLike([a, e, b]).map((x) => x.id)).toEqual(['b', 'a'])
})
