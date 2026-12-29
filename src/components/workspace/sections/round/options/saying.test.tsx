// What is being written is not lost, an opinion signed by another does not change
// whose computer it is, and what was decided stays with what was compared.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ThemeProvider } from '../../../../../theme'
import { HOUSE } from '../../../../../lib/workspace/round/options-truth'
import { endLine, lineOf } from '../../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../../../lib/workspace/projects/store'
import { clearDbs, installBrowser } from '../../../../../lib/workspace/round/test-kit'
import { createWork } from '../../../../../lib/workspace/work/model'
import { loadWork, saveWork } from '../../../../../lib/workspace/work/store'
import { RoundContext } from '../on'
import { studyAgain } from '../choosing'
import BackOut from './BackOut'
import { AsideLine } from './InHistory'
import { laneOf } from './lanes'
import OptionsPage from './OptionsPage'
import { askText } from './ask-text'
import { versionState } from './undone'

const round = { at: 'x', items: [], counts: { new: 2, same: 5, fixed: 1, gone: 1, unknown: 0 }, model: { failure: 'no-file', detail: 'this', byKind: {}, changes: [], elements: { before: 0, after: 0 }, notCompared: {} } }
const { start } = vi.hoisted(() => ({ start: vi.fn() }))
vi.mock('../choosing', async (orig) => ({ ...(await orig<object>()), against: async () => round }))
vi.mock('../clash/session', async (orig) => { const m = await orig<typeof import('../clash/session')>(); return { ...m, clashes: { ...m.clashes, start } } })
vi.mock('../../../../covers/Cover', () => ({ default: () => null }))
let box: HTMLElement, root: Root
// The windows arrive late: on a busy computer, later than any fixed time.
const wait = async (): Promise<void> => { await act(async () => { await vi.dynamicImportSettled() }); for (let k = 0; k < 6; k++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) }) }
const open = async (p: Project = loadProjects()[0]): Promise<void> => { root = createRoot(box); await act(async () => { root.render(<ThemeProvider><RoundContext.Provider value><OptionsPage project={p} /></RoundContext.Provider></ThemeProvider>) }); await wait() }
/** As a reload: only what is kept in the browser is left. */
const reload = async (): Promise<void> => { await act(async () => root.unmount()); await open() }
const press = async (name: string | RegExp): Promise<void> => { const b = [...document.querySelectorAll('button')].filter((x) => (typeof name === 'string' ? x.textContent?.trim() === name : name.test(x.textContent ?? ''))).pop(); expect(b, String(name)).toBeTruthy(); await act(async () => b!.click()); await wait() }
const field = (label: string): HTMLInputElement => { const l = [...document.querySelectorAll('[role=dialog] label')].find((x) => x.textContent?.startsWith(label)); const f = l?.querySelector('input,textarea') ?? document.getElementById(l?.getAttribute('for') ?? ''); expect(f, label).toBeTruthy(); return f as HTMLInputElement }
const write = async (label: string, text: string): Promise<void> => { const f = field(label); await act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(f), 'value')!.set!.call(f, text); f.dispatchEvent(new Event('input', { bubbles: true })) }) }
beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear(); localStorage.setItem('ifc:workspace-person', 'Marta Vidal'); history.replaceState(null, '', '/workspace/projects/p/options/-'); start.mockReset(); changeProjects(() => [HOUSE]); box = document.body.appendChild(document.createElement('div')); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, scrollTo: () => undefined }) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); document.body.innerHTML = '' })

it.each([['What each one thinks', 'Say what I think', 'Why'], ['the reason', 'We keep the current one', 'Why (optional)'], ['what it tries', 'Change', 'In a few words']] as const)('%s: a reload keeps what was being written, and Cancel does not', async (_, button, label) => {
  await open(); await press(button); await write(label, 'The stairs get light'); await reload(); await press(button); expect(field(label).value).toBe('The stairs get light')
  const was = label === 'In a few words' ? 'patio' : ''; await press('Cancel'); await reload(); await press(button); expect(field(label).value).toBe(was)
})
const plain = (s: string, v: Record<string, unknown> = {}): string => s.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (k in v ? String(v[k]) : m))
const told = (): string => askText(plain, { base: 'v3', common: 5, commonText: '5 problems are in all of them.', solutions: [{ name: 'v3 (current version)', short: 'v3', tries: true, figures: { of: 'v3', label: 'v3', problems: 7 } }, { name: 'Option A «patio»', short: 'Option A', tries: true, figures: { of: 'a2', label: 'A2', only: 2, both: 5, without: 2, clashes: 9, loose: true }, touch: ['It leaves free: 7 pipes (Plumbing)'] }] }, 'en')
const asked = (who: string[]): void => { saveWork(createWork([], { title: 'Which one?', author: 'm1', assignees: who, projectId: 'p', ask: true, links: [{ type: 'options', id: 'a2', parent: 'p', label: 'See' }] })[0]) }
it('an opinion signed by another: he is not waited for any more, and the computer is still of who it was', async () => {
  asked(['Pau Costa', 'Iván']); await open(); await press('Say what I think'); await write('Why', 'More light'); await write('Who says it', 'Pau Costa')
  await act(async () => { [...document.querySelectorAll<HTMLElement>('[role=dialog] [role=radio], [role=dialog] input[type=radio]')].pop()!.click() }); await press('Say it')
  expect(document.querySelector('[role=dialog]')).toBeNull(); expect(document.querySelector('[data-testid=opinions]')!.textContent).toContain('Pau Costa'); expect(localStorage.getItem('ifc:workspace-person')).toBe('Marta Vidal'); expect(loadWork()![0]).toMatchObject({ state: 'open', assignees: ['Iván'] })
})
it('what somebody answered by mail is written down in two presses: signed by them, and it says who wrote it', async () => {
  asked(['Pau Costa']); await open(); const waits = (): Element | null => document.querySelector('[data-testid=opinions-waiting]'); expect(waits()!.textContent).toContain('Pau Costa')
  await act(async () => { [...waits()!.querySelectorAll<HTMLElement>('[role=group] button')].find((b) => b.textContent === 'Option A')!.click() }); await press('Write it down')
  expect(document.querySelector('[role=dialog]')).toBeNull(); expect(waits()).toBeNull(); const t = document.querySelector('[data-testid=opinions]')!.textContent!
  expect(t).toMatch(/Pau Costa \(Marta Vidal wrote it down\) · Option A/); expect(loadWork()![0].state).toBe('done'); expect(localStorage.getItem('ifc:workspace-person')).toBe('Marta Vidal')
  // It goes with the decision, as it was told.
  await press('We keep the current one'); await press('We keep the current one'); expect(lineOf(loadProjects()[0], '~oA')!.end!.opinions).toMatchObject([{ who: 'Pau Costa', by: 'Marta Vidal', label: 'A2' }])
})
it('what is asked can be answered without opening the link, and that it will not open is said before anything is copied', async () => {
  let copied = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { copied = t } } })
  await open(); await press('Ask somebody'); expect(document.querySelector('[role=dialog]')!.textContent).toContain('can only open the link if they have the project in their browser'); await press('Cancel')
  saveWork(createWork([], { title: 'Which one?', body: told(), author: 'm1', assignees: ['Pau Costa'], projectId: 'p', ask: true, links: [{ type: 'options', id: 'a2', parent: 'p', label: 'See' }] })[0]); await reload()
  expect(document.querySelector('[data-testid=opinions-waiting]')!.textContent).toContain('can only open the link if'); await press(/^Copy the message for Pau Costa$/)
  // By hand: every option with its name, what it tries and the figures of the page, and how to answer.
  for (const x of ['Option A «patio»', 'v3 (current version)', '- Clashes with the other disciplines: 9, to be confirmed', '- Problems: 2 that v3 does not have, 2 of v3 are not in it', '5 problems are in all of them', 'it is enough to say which one: v3 / Option A.']) expect(copied).toContain(x)
  expect(copied).not.toContain('Cost:'); expect(copied).not.toContain('5 that v3 has too')
})
it('once it is decided the question ends and what was compared is kept and can be read; taken back, it waits again', async () => {
  asked(['Pau Costa']); await open(); await press('We keep the current one'); await write('Why', 'Cheaper'); await press('We keep the current one')
  expect(loadWork()![0].state).toBe('done'); const end = lineOf(loadProjects()[0], '~oA')!.end!; expect(end).toMatchObject({ what: 'kept', why: 'Cheaper', figures: [{ label: 'v3' }, { label: 'A2', only: 2, both: 5, without: 2 }] }); expect(end.figures![1]).not.toHaveProperty('pieces')
  await reload(); const t = document.querySelector('[data-testid=then]')!.textContent!; expect(t).toContain('2 that v3 does not have'); expect(t).toContain('Pieces: not known that day')
  await act(async () => { await studyAgain('p', '~oA') }); expect(loadWork()![0].state).toBe('open'); expect(lineOf(loadProjects()[0], '~oA')).toMatchObject({ was: [{ what: 'kept', why: 'Cheaper', undoneBy: 'Marta Vidal' }] })
})
it('one button looks for the clashes of all of them, and it is not there when none is missing', async () => {
  const p = { ...HOUSE, deliveries: [...HOUSE.deliveries, { ...HOUSE.deliveries[0], id: 's1', label: 'v1', stream: 'S', fileId: 'f-s' }] } as Project; changeProjects(() => [p]); await open(p)
  expect(document.querySelector('[data-testid=look-all]')!.textContent).toContain('The clashes of v3 and Option A are not known yet.'); await press('Look for all of them'); expect(start.mock.calls.map((c) => c[1])).toEqual(['v3', 'a2'])
  await act(async () => root.unmount()); changeProjects(() => [HOUSE]); await open(HOUSE); expect(document.querySelector('[data-testid=look-all]')).toBeNull()
})
it('only the version that was chosen says so: the ones before it led to it', () => {
  const p = endLine([{ ...HOUSE, deliveries: HOUSE.deliveries.map((d) => (d.id === 'v3' ? { ...d, from: 'a2' } : d)) }], 'p', '~oA', { what: 'chosen', at: '2026-12-10T10:00:00.000Z', by: 'Ana', as: 'v3' })[0], l = laneOf(p, '~oA'), o = (s: string, v?: Record<string, unknown>): string => s.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(v?.[k]))
  expect(l.versions.map((d) => versionState(o, l, d))).toEqual(['A2 came after it', 'chosen: it is v3'])
})

it('a reason that one person left in a closed window is not offered to another, and it waits for its own', async () => {
  localStorage.setItem('ifc:workspace-person', 'Bruno'); await open(); await press('We keep the current one'); await write('Why', 'Bruno says so'); await reload()
  localStorage.setItem('ifc:workspace-person', 'Ana'); await reload(); await press('We keep the current one'); expect(field('Why').value).toBe('')
  await press('Cancel'); localStorage.setItem('ifc:workspace-person', 'Bruno'); await reload(); await press('We keep the current one'); expect(field('Why').value).toBe('Bruno says so')
})
it('who takes a decision back is written; and with no name it is asked for, and nothing is done without it', async () => {
  await open(); await press('We keep the current one'); await press('We keep the current one'); await act(async () => root.unmount()); localStorage.removeItem('ifc:workspace-person')
  root = createRoot(box); await act(async () => { root.render(<ThemeProvider><RoundContext.Provider value><AsideLine project={loadProjects()[0]} streams={['~oA']} open onOpen={() => undefined} /></RoundContext.Provider></ThemeProvider>) }); await wait()
  await press('Study it again'); await press('Study it again'); expect(lineOf(loadProjects()[0], '~oA')!.end).toMatchObject({ what: 'kept' })
  const name = [...document.querySelectorAll('input')].filter((x) => x.autocomplete === 'name').pop()!; await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Ivo'); name.dispatchEvent(new Event('input', { bubbles: true })) }); await press('Study it again')
  expect(lineOf(loadProjects()[0], '~oA')).toMatchObject({ was: [{ what: 'kept', by: 'Marta Vidal', undoneBy: 'Ivo' }] }); expect(lineOf(loadProjects()[0], '~oA')!.end).toBeUndefined()
})
it('when another tab decides first, the window that is open says it, with what was decided, and closes when they say so', async () => {
  await open(); await press('This is the one'); expect(document.querySelector('[role=dialog]')).toBeTruthy()
  await act(async () => { changeProjects((l) => endLine([...l], 'p', '~oA', { what: 'kept', at: '2026-12-27T11:02:00.000Z', by: 'Pau Costa', why: 'too dear' })) }); await act(async () => { root.render(<ThemeProvider><RoundContext.Provider value><OptionsPage project={loadProjects()[0]} /></RoundContext.Provider></ThemeProvider>) }); await wait()
  const t = document.querySelector('[role=dialog]')!.textContent!; expect(t).toContain('Pau Costa'); expect(t).toContain('too dear'); expect(lineOf(loadProjects()[0], '~oA')!.end).toMatchObject({ by: 'Pau Costa' })
})
it('undoing the choice says who does it before the yes, and keeps it', async () => {
  // The real way in of the yes is proved with the engines in choose.test; here, that the name goes with it.
  const p = loadProjects()[0]; await act(async () => { box.innerHTML = ''; root = createRoot(box); root.render(<ThemeProvider><RoundContext.Provider value><BackOut project={p} d={p.deliveries.find((x) => x.id === 'v3')!} /></RoundContext.Provider></ThemeProvider>) }); await wait()
  await press('Undo the choice'); expect(document.querySelector('[role=dialog]')!.textContent).toContain('It stays written that Marta Vidal undid it, and when.')
  await press('Undo the choice'); expect(lineOf(loadProjects()[0], '~oC')).toMatchObject({ was: [{ what: 'chosen', by: 'Ana', undoneBy: 'Marta Vidal' }] })
})
it('the name of an option that is changed is signed', async () => {
  await open(); await press('Change'); await write('In a few words', 'courtyard'); await press('Save'); expect(lineOf(loadProjects()[0], '~oA')).toMatchObject({ name: 'courtyard', named: [{ name: 'courtyard', was: 'patio', by: 'Marta Vidal' }] })
})
