// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { makeIdb, type Stores } from '../../../lib/workspace/round/test-idb'
import type { WorkItem } from '../../../lib/workspace/work/model'

const on = vi.hoisted(() => ({ shared: ['casa'] as string[], opened: [] as unknown[] }))
vi.mock('../../../lib/workspace/live/together', async (real) => ({ ...(await real<object>()), togetherNow: () => ({ on: true, people: [{ id: '1', name: 'Berta Ruiz' }, { id: '2', name: 'Quim' }] }) }))
vi.mock('../../../lib/workspace/share/number', async (real) => ({ ...(await real<object>()), inCompany: (p: string) => on.shared.includes(p) }))
vi.mock('./usePassed', async (real) => ({ ...(await real<object>()), openThing: (t: unknown) => { on.opened.push(t); return true } }))
Object.defineProperty(globalThis, 'indexedDB', { value: makeIdb(new Map<string, Stores>()), configurable: true })
const { LeavesWith, MovedAsked, MovedAt, movedItems, OnlyHere, stops, useMovedMine } = await import('./Moved')
const { putGone } = await import('../../../lib/workspace/work/bin'), { togetherT } = await import('./strings'), { savePerson } = await import('../../../lib/workspace/projects/gate'), { changeProjects } = await import('../../../lib/workspace/projects/store'), { createProject } = await import('../../../lib/workspace/projects/model'), { loadWork } = await import('../../../lib/workspace/work/store')
const g = (t: string, v?: Record<string, unknown>): string => togetherT('en', t, v), at = '2026-12-28T08:00:00.123Z'
const task = (o: Partial<WorkItem> = {}): WorkItem => ({ n: 1, title: 'Move the pipe', body: 'Two centimetres up', author: 'Berta Ruiz', created: at, updated: at, assignees: ['m1'], reviewers: [], labels: [], checklist: [], links: [], kind: 'task', state: 'todo', priority: 'none', projectId: 'casa', events: [{ at, who: 'm1', what: 'comment', body: 'I go tomorrow' }], ...o } as unknown as WorkItem)
let box: HTMLElement, root: Root
const show = (e: React.ReactNode): Promise<void> => act(async () => root.render(e)), wait = (): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, 40)) }), press = async (t: string): Promise<void> => { await act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent === t)!.click() }); await wait() }
const Bell = (): React.ReactNode => createElement('ul', null, movedItems(useMovedMine(), { name: () => 'Casa', onClose: () => undefined }).map((x) => x.row))
const line = (o: object = {}): void => { localStorage.setItem('ifc:workspace-moved:v1', JSON.stringify([{ key: `t-${at}`, what: 'out', title: 'Move the pipe', by: 'Berta Ruiz', project: 'casa', name: 'Casa', at, mine: true, ...o }])); dispatchEvent(new StorageEvent('storage', { key: 'ifc:workspace-moved:v1' })) }
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; box = document.body.appendChild(document.createElement('div')); root = createRoot(box); on.opened = []; localStorage.clear(); savePerson('Quim') })
afterEach(async () => { await act(async () => root.unmount()); box.remove() })

it('before: the list of projects says who stops seeing it, by name if they have something in it, and only when somebody sees it', () => {
  savePerson('Quim'); expect(stops(g, null, task(), '')).toBe(' · Berta will stop seeing it'); expect(stops(g, null, task(), 'mine')).toBe(' · Berta will stop seeing it')
  expect(stops(g, null, task({ author: 'm1' }), '')).toBe(' · Your company will stop seeing it'); for (const to of ['casa']) expect(stops(g, null, task(), to)).toBe('')
  expect(stops(g, null, task({ projectId: 'mine' }), '')).toBe('')
})
it('the other one: a line with the title and who did it, the whole of it to read, and back with one press', async () => {
  const [l] = createProject([], { name: 'Casa', client: '', discipline: '', check: { kind: 'health' } } as never); changeProjects(() => l); const id = l[0].id
  line({ project: id }); await putGone([{ id: 'x', at, by: 'Berta Ruiz', title: 'Move the pipe', projectId: id, project: 'Casa', moved: true, task: task({ projectId: id }) }])
  await show(createElement('div', null, createElement(Bell), createElement(MovedAsked))); expect(box.textContent).toMatch(/Berta took “Move the pipe” out of the project\..*Only Berta has it now/)
  await press('Read it'); const d = document.querySelector('[data-testid=moved-reading]')!.textContent; for (const x of ['Two centimetres up', 'Berta Ruiz', 'I go tomorrow', '→ Quim']) expect(d).toContain(x)
  await press('Put it back in the project'); expect(loadWork()!.map((w) => w.projectId)).toEqual([id]); expect(on.opened).toHaveLength(1); expect(document.querySelector('[data-notice=moved]')).toBeNull()
})
it('its address says it too, whoever has it out knows that only they see it, and with a person it is counted', async () => {
  line(); await show(createElement(MovedAt, { asked: `t-${at}`, otherwise: 'not here' })); expect(box.textContent).toMatch(/Berta took “Move the pipe” out/)
  await show(createElement(LeavesWith, { name: 'Berta Ruiz' })); expect(box.textContent).toMatch(/only Berta has them: 1.*Move the pipe/); await show(createElement(LeavesWith, { name: 'Quim' })); expect(box.textContent).toBe('')
  await act(async () => line({ by: '', mine: undefined })); for (const p of ['', 'mine']) { await show(createElement(OnlyHere, { thing: `t|${at}`, project: p })); expect(box.textContent).toBe('Only you see it: you took it out of Casa.') }
  await show(createElement(OnlyHere, { thing: `t|${at}`, project: 'casa' })); expect(box.textContent).toBe('')
})

it('one that is in another project of the company only opens; three by one person are one line, that opens and goes with one press', async () => {
  const some = (l: object[]): void => { localStorage.setItem('ifc:workspace-moved:v1', JSON.stringify(l.map((o, n) => ({ key: `t-${n}`, what: 'out', title: `Thing ${n}`, by: 'Berta Ruiz', project: 'muro', name: 'Muro', at: `2026-12-28T08:00:0${n}.123Z`, mine: true, to: 'casa', ...o })))); dispatchEvent(new StorageEvent('storage', { key: 'ifc:workspace-moved:v1' })) }
  const lines = (): string[] => [...box.querySelectorAll('[data-notice=moved]')].map((x) => x.textContent!), words = (x: Element): string[] => [...x.querySelectorAll('button')].map((b) => b.textContent!)
  some([{}, {}]); await show(createElement(Bell)); expect(lines()).toHaveLength(2); for (const x of box.querySelectorAll('[data-notice=moved]')) expect(words(x)).toEqual(['Open'])
  await act(async () => some([{}, {}, {}, { by: 'Quim' }, { to: undefined }])); expect(lines()).toHaveLength(3); expect(lines()[0]).toMatch(/Berta moved 3 things to Casa\./); expect(lines()[2]).toMatch(/took “Thing 4” out/)
  await press('See them'); expect(box.querySelector('[data-many]')!.textContent).toMatch(/Thing 0.*Thing 1.*Thing 2/)
  await act(async () => some([{}, { to: 'otra' }, {}])); expect(lines()[0]).toMatch(/moved 3 things to other projects/)
  await press('Take it out of the list'); expect(lines()).toEqual([])
})
