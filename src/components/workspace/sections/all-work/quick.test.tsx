// @vitest-environment jsdom
// The line on the screen: what it asks, what it says it did not take, and what
// does not go from one line to the next.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Entry } from '../../../../lib/workspace/work/work-all'
import type { All } from './data'

vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 27, 10) })
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const make = vi.hoisted(() => vi.fn(async (..._: unknown[]) => ({ key: 'k', undo: async () => true })))
vi.mock('./make', () => ({ make }))
const { default: Quick } = await import('./Quick')
let root: Root, box: HTMLElement
const person = (id: string, name = id): All['people'][number] => ({ id, name, initials: 'X' })
const entry = (n: number, o: Partial<Entry> = {}): Entry => ({ key: `t${n}`, kind: 'task', n, title: `Thing ${n}`, who: [], by: 'm1', col: 'todo', due: '', start: '', hours: 0, projectId: '', project: '', labels: [], high: false, after: [], rank: 0, created: '2026-12-26T09:00:00.000Z', updated: '', ended: '', talk: 0, of: { work: {} }, ...o } as unknown as Entry)
const show = (o: Partial<All> = {}): void => { const people = [person('m1', 'Julia'), person('Luis'), person('Ana García'), person('Ana Ruiz')], all = { entries: [], projects: [], people, today: '2026-12-27', me: 'Julia', name: (id: string) => people.find((p) => p.id === id)?.name ?? id, say: vi.fn(), work: {}, ...o } as unknown as All; act(() => root.render(<Quick all={all} />)) }
const line = (): HTMLInputElement => box.querySelector('input')!, type = (v: string): void => act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(line(), v); line().dispatchEvent(new Event('input', { bubbles: true })) })
const chips = (): string[] => [...box.querySelectorAll('[data-hints] button[aria-label^="Take off"]')].map((x) => x.parentElement!.textContent!), hints = (): string[] => [...box.querySelectorAll<HTMLElement>('[data-hints] > button')].map((x) => x.textContent!).filter((x) => x !== 'With more detail'), notes = (): string[] => [...box.querySelectorAll('[data-note]')].map((x) => x.textContent!)
const press = (t: string): void => { const b = [...box.querySelectorAll<HTMLElement>('[data-hints] button')].find((x) => x.textContent === t || x.getAttribute('aria-label') === t); expect(b, t).toBeTruthy(); act(() => b!.click()) }
const enter = async (): Promise<Record<string, unknown>> => { make.mockClear(); await act(async () => { line().form!.requestSubmit(); await Promise.resolve() }); return make.mock.lastCall![1] as Record<string, unknown> }
beforeEach(() => { localStorage.clear(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove() })

it('two people called Ana are both offered, the day is kept, and one press gives it and takes the name out of the title', async () => {
  show(); type('Measure tomorrow the wall Ana 1h'); expect(chips()).toEqual(['tomorrow', '1 h']); expect(hints()).toEqual(['Give it to Ana García', 'Give it to Ana Ruiz'])
  press('Give it to Ana Ruiz'); expect(chips()).toEqual(['Ana Ruiz', 'tomorrow', '1 h']); expect(hints()).toEqual([])
  expect(await enter()).toMatchObject({ title: 'Measure the wall', who: ['Ana Ruiz'], due: '2026-12-28', hours: 1 })
})
it('what was accepted for a line goes away when it is emptied', async () => {
  show(); type('Luis has to call the council'); press('Give it to Luis'); expect(chips()).toEqual(['Luis']); type(''); type('Buy coffee'); expect(chips()).toEqual([]); expect(await enter()).toMatchObject({ who: [] })
  type('Order glass tomorrow Pepe Vila'); press('Give it to Pepe Vila'); expect(chips()).toEqual(['Pepe Vila', 'tomorrow']); type(''); type('Order glass tomorrow Pepe Vila'); expect(chips()).toEqual(['tomorrow']); expect(hints()).toEqual(['Give it to Pepe Vila'])
})
it('a day that is not in the calendar is said, and nothing usual is offered over it', () => {
  const entries = [1, 2, 3].map((n) => entry(n, { due: '2026-12-27' }))
  show({ entries }); type('Order the doors'); expect(hints()).toEqual(['tomorrowThe next day: 3 of 3'])
  type('Order the doors by 31 February'); expect(notes()).toEqual(['“31 February” does not exist']); expect(hints()).toEqual([]); type('Order the doors at 10'); expect(notes()).toEqual(['“at 10” stays in the title'])
  type('Order the doors in May'); expect(notes()).toEqual(['“in May”: which day?']); expect(hints()).toEqual([])
})
it('three days that are not the same are not a custom', () => { show({ entries: [0, 1, 2].map((n) => entry(n + 1, { created: '2026-12-27T09:00:00.000Z', due: `2026-12-${27 + n}` })) }); type('Order the doors'); expect(hints()).toEqual([]) })
it('from the 4th to the 8th is its first day and its last one, and "before" says its words', async () => {
  show(); type('Check pillars from 4 to 8 January Luis 20h'); expect(chips()[1]).toMatch(/4.*8/); expect(await enter()).toMatchObject({ title: 'Check pillars', due: '2027-01-08', start: '2027-01-04', hours: 20, who: ['Luis'] })
  type('Send the quote before Thursday'); expect(chips()[0]).toMatch(/30 .*· before Thursday$/); expect(await enter()).toMatchObject({ title: 'Send the quote', due: '2026-12-30' })
})
it('the only project takes what is written, but not when it is the example, which goes away with what is in it', async () => {
  const project = (example?: true): All['projects'] => [{ id: 'p', name: 'House', ...(example ? { example } : {}), deliveries: [] }] as unknown as All['projects'], entries = [1, 2, 3].map((n) => entry(n, { title: `Minutes ${n}`, projectId: 'p', who: ['Luis'] }))
  show({ projects: project() }); type('Buy coffee'); expect(await enter()).toMatchObject({ projectId: 'p' })
  show({ projects: project(true), entries }); type('Minutes 4'); expect(hints()).toEqual([]); expect(await enter()).toMatchObject({ projectId: '' })
})
it('a pasted list is one task for each line, seen before it is written, and a new name is a person when somebody says so', async () => {
  show(); const paste = new Event('paste', { bubbles: true, cancelable: true }) as unknown as ClipboardEvent; Object.defineProperty(paste, 'clipboardData', { value: { getData: () => '- Order the glass tomorrow Pepe Vila\n2) Measure the wall 2h Luis\n\n[ ] Buy coffee\n' } })
  await act(async () => { line().dispatchEvent(paste); await Promise.resolve() }); for (let k = 0; k < 200 && !document.querySelector('[data-testid=pasted]'); k++) await act(async () => { await new Promise((ok) => setTimeout(ok, 20)) })
  const at = (): string[] => [...document.querySelectorAll('[data-testid=pasted] li p')].map((x) => x.textContent!), tap = (t: string): Promise<void> => act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent === t)!.click(); await Promise.resolve() })
  expect(line().value).toBe(''); expect(at()).toEqual(['tomorrow', 'Luis · 2 h', '']); await tap('Pepe Vila'); expect(at()[0]).toBe('Pepe Vila · tomorrow')
  make.mockClear(); await tap('Write down 3 tasks'); await vi.waitFor(() => expect(make).toHaveBeenCalledTimes(3))
  expect(make.mock.calls.map((c) => c[1])).toMatchObject([{ title: 'Order the glass', who: ['Pepe Vila'], due: '2026-12-28' }, { title: 'Measure the wall', who: ['Luis'], hours: 2 }, { title: 'Buy coffee', who: [] }])
})
it('in a pasted list the days of work are hours when somebody says so', async () => {
  show(); const paste = new Event('paste', { bubbles: true, cancelable: true }) as unknown as ClipboardEvent; Object.defineProperty(paste, 'clipboardData', { value: { getData: () => 'Paint the hall Luis 2 days\nBuy coffee' } })
  await act(async () => { line().dispatchEvent(paste); await Promise.resolve() }); for (let k = 0; k < 200 && !document.querySelector('[data-testid=pasted]'); k++) await act(async () => { await new Promise((ok) => setTimeout(ok, 20)) })
  const first = (): string => document.querySelector('[data-testid=pasted] li p')!.textContent!; expect(first()).toBe('Luis'); act(() => document.querySelector<HTMLElement>('[role=switch]')!.click()); expect(first()).toBe('Luis · 16 h')
})
