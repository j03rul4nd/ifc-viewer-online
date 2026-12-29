// The meeting that prepares itself, as it is used (docs/MEETING_AND_CLIENT.md, A).
import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Sharing } from '../../../lib/workspace/share/live'
import { AGENDA_KEY, keptOf } from '../../../lib/workspace/meeting/kept'
import { goingOn, pastOf } from '../../../lib/workspace/meeting/past'
import { createProject } from '../../../lib/workspace/projects/model'
import { changeProjects } from '../../../lib/workspace/projects/store'
import { clearDbs, installBrowser } from '../../../lib/workspace/round/test-kit'
import { createWork, type WorkItem } from '../../../lib/workspace/work/model'
import { loadWork, saveWork } from '../../../lib/workspace/work/store'
import { addDays, today } from '../../../lib/workspace/work/work-all'

const on = vi.hoisted(() => ({ live: false, none: [] as never[], sharing: { company: '', list: null, mine: {}, how: {} } as unknown }))
vi.mock('../sections/round/on', () => ({ useRoundOn: () => true }))
vi.mock('../../covers/WhatItDoes', () => ({ default: () => null }))
vi.mock('../../covers/Cover', () => ({ default: () => null }))
vi.mock('../../../hooks/usePaidQuery', () => ({ usePaidLive: () => on.live }))
vi.mock('../../../lib/cloud/paid-client', async (real) => ({ ...(await real<object>()), paidApi: { members: async () => ({ ok: false }) } }))
vi.mock('../../../lib/workspace/share/live', () => ({ useSharing: () => on.sharing, sharingNow: () => on.sharing, againNow: () => undefined, shareNow: async () => 'fine', stopNow: async () => 'fine' }))
vi.mock('../../../lib/workspace/issues/store', async (real) => ({ ...(await real<object>()), useIssues: () => on.none }))
await import('./Decide') // Read before: it comes on its own, and what is tested is not how long that takes.
const { default: MeetingPage } = await import('./MeetingPage'), { default: WayBack } = await import('./WayBack')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root | null = null, P = '', written: string[] = []
const show = async (e: ReactElement): Promise<void> => { const box = document.createElement('div'); document.body.append(box); root = createRoot(box); await act(async () => { root!.render(e) }) }
const page = (): string => document.body.textContent ?? '', title = (): string => document.querySelector('h1')?.textContent ?? ''
const until = async (f: () => boolean): Promise<void> => { for (let n = 0; n < 200 && !f(); n++) await act(async () => { await new Promise((r) => setTimeout(r, 15)) }); expect(f(), page()).toBe(true) }
const press = async (name: RegExp): Promise<void> => { const find = (): HTMLElement | undefined => [...document.querySelectorAll<HTMLElement>('button')].find((b) => name.test(b.getAttribute('aria-label') ?? b.textContent ?? '')); await until(() => !!find()); await act(async () => { find()!.click() }) }
const key = async (k: string, at: Element = document.body): Promise<void> => { await act(async () => { at.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })) }) }
const now = new Date(), iso = (ms: number): string => new Date(now.getTime() + ms).toISOString(), HOUR = 3_600_000
const points = (): string[] => [...document.querySelectorAll('[data-point] span.min-w-0 > span:first-child')].map((x) => x.textContent!)
const type = async (sel: string, text: string): Promise<void> => { const box = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(sel)!; await act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box) as object, 'value')!.set!.call(box, text); box.dispatchEvent(new Event('input', { bubbles: true })) }) }
const again = async (): Promise<void> => { act(() => root?.unmount()); document.body.innerHTML = ''; await show(createElement(MeetingPage)); await until(() => !!document.querySelector('[data-testid=decide] h1')) }
beforeEach(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear(); sessionStorage.clear(); written = []; localStorage.setItem('ifc:workspace-person', 'Nuria')
  const [all, p] = createProject([], { name: 'Hospital', check: { kind: 'profile', id: 'quality' } }); P = p!.id; changeProjects(() => all); history.replaceState(null, '', `/workspace/meeting?project=${P}&by=points`)
  vi.stubGlobal('ClipboardItem', undefined); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { written.push(t) } } })
  let l: WorkItem[] = []; const add = (t: string, who: string[], o: object = {}): void => { l = createWork(l, { title: t, author: 'm1', assignees: who, projectId: P, ...o }, iso(-90 * HOUR + l.length * 1000))[0] }
  add('Paint', ['Marta']); add('Doors', ['Marta'], { due: addDays(today(), -3) }); add('Glass', ['Pau'], { due: addDays(today(), -1) }); add('Which tile', ['Luis'], { ask: true }); add('Elsewhere', ['Pau'], { projectId: 'other', due: addDays(today(), -9) }); saveWork(l)
})
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; vi.unstubAllGlobals() })

describe('the meeting that prepares itself', () => {
  it('opens with the agenda made, only of this project, and says what is not in it', async () => {
    await again(); expect(title()).toBe('What has to be decided'); expect(points()).toEqual(['Which tile', 'Doors', 'Glass']); expect(page()).toMatch(/One more thing does not need a meeting/); expect(page()).not.toMatch(/Elsewhere/)
  })
  it('one is left out, one goes up and one is written; closed and opened, all of it is there', async () => {
    await again(); await press(/^Leave “Doors” out/); await press(/^Move “Glass” up$/); await type('form input', 'Holidays'); await press(/^Add$/); expect(points()).toEqual(['Glass', 'Which tile', 'Holidays'])
    await again(); expect(points()).toEqual(['Glass', 'Which tile', 'Holidays']); await press(/^Bring back what you left out \(1\)$/); expect(points()).toContain('Doors')
  })
  it('what is decided is written where it always is; cut in the middle it goes on, and the end tells what came out', async () => {
    await again(); await type('form input', 'Holidays'); await press(/^Add$/); await press(/^Begin$/); expect(title()).toBe('Which tile'); await key('ArrowRight'); expect(title()).toBe('Doors')
    await press(/^Finish “Doors”$/); await until(() => loadWork()!.find((i) => i.title === 'Doors')!.state === 'done'); expect(title()).toBe('Doors')
    await again(); expect(title()).toBe('Doors'); await key('ArrowRight'); await key('ArrowRight'); expect(title()).toBe('Holidays'); await type('textarea', 'Two weeks in August'); await key('ArrowRight'); await until(() => title() === 'What came out of it')
    const [agreed, next] = [...document.querySelectorAll('section')].map((x) => x.textContent); expect(agreed).toMatch(/Doors.*Finished.*Holidays.*Two weeks in August/); expect(next).toMatch(/Which tile.*Glass/)
    await press(/^Copy the summary$/); await until(() => written.length > 0); expect(written[0]).toMatch(/Two weeks in August/); await press(/^End the meeting$/); expect(location.pathname).toBe(`/workspace/projects/${P}`); expect(keptOf(P)).toMatchObject({ going: null, touch: { lines: [] } })
  })
  it('undone, it is not something that came out', async () => {
    await again(); await press(/^Begin$/); await key('ArrowRight'); await press(/^Finish “Doors”$/); await until(() => loadWork()!.find((i) => i.title === 'Doors')!.state === 'done'); await press(/^Undo$/); await until(() => loadWork()!.find((i) => i.title === 'Doors')!.state === 'open')
    for (let i = 0; i < 3; i++) await key('ArrowRight'); expect(title()).toBe('What came out of it'); expect(page()).toMatch(/Nothing was agreed|For the next meeting/); expect(page()).not.toMatch(/Finished/)
  })
  it('what is written there and is not a point is agreed too, and what is half written waits in its place', async () => {
    await again(); await type('form input', 'Holi'); await again(); expect(document.querySelector<HTMLInputElement>('form input')!.value).toBe('Holi'); await type('form input', ''); await press(/^Begin$/); await type('form input', 'Call the glazier'); await key('ArrowRight'); expect(document.querySelector<HTMLInputElement>('form input')!.value).toBe('')
    await key('ArrowLeft'); await again(); expect(document.querySelector<HTMLInputElement>('form input')!.value).toBe('Call the glazier'); await press(/^Keep it$/); await until(() => loadWork()!.some((i) => i.title === 'Call the glazier')); await again()
    for (let i = 0; i < 6 && title() !== 'What came out of it'; i++) await key('ArrowRight'); const [agreed, next] = [...document.querySelectorAll('section')].map((x) => x.textContent); expect(agreed).toMatch(/^Agreed.*Call the glazier.*New · Nobody has it · Without a day/); expect(next).not.toMatch(/glazier/)
    await press(/^Copy the summary$/); await until(() => written.length > 0); expect(written[0].match(/Call the glazier/g)).toHaveLength(1)
  })
  it('two solutions are a point, decided on their own page; from there there is a way back, and what was chosen is told', async () => {
    const d = (id: string, o: object = {}): object => ({ id, label: 'v1', at: iso(-HOUR), fileName: `${id}.ifc`, size: 1, sha256: id, score: 90, total: 0, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0, checkKey: 'k', ...o })
    const put = (lines: object[]): void => { changeProjects((l) => l.map((p) => ({ ...p, deliveries: [d('one'), d('two', { stream: '~oB' })], lines }) as unknown as typeof p)) }
    put([{ id: '~oB', from: 'one', name: 'without columns', who: 'Ana', told: true }]); await again(); expect(page()).toMatch(/which one do we keep\?/i); await press(/^Begin$/); for (let i = 0; i < 9 && !/which one do we keep/i.test(title()); i++) await key('ArrowRight')
    expect(document.querySelector('[data-testid=option-turn]')!.textContent).toMatch(/v1.*Option B: without columns.*Ana.*made from v1/); await press(/^Compare them and decide$/); expect(location.pathname).toBe(`/workspace/projects/${P}/options/-`)
    act(() => root?.unmount()); document.body.innerHTML = ''; await show(createElement(WayBack, { project: P })); await press(/^Back to the meeting$/); expect(location.pathname + location.search).toBe(`/workspace/meeting?project=${P}&by=points`)
    put([{ id: '~oB', from: 'one', name: 'without columns', who: 'Ana', end: { what: 'kept', at: iso(0), by: 'Nuria', why: 'dear' } }]); await again(); await until(() => /Put away by Nuria/.test(page())); expect(keptOf(P).going!.seen.find((x) => x.key.startsWith('o:'))!.did).toMatch(/Option B «without columns»\. Put away by Nuria.*dear/)
    await press(/^Leave the meeting$/); act(() => root?.unmount()); document.body.innerHTML = ''; await show(createElement(WayBack, { project: 'other' })); expect(page()).toBe('')
  })
  it('the private notes are kept, and are in no summary', async () => {
    await again(); await type('details textarea', 'Marta is leaving'); expect(keptOf(P).notes).toBe('Marta is leaving'); await press(/^Begin$/); for (let i = 0; i < 4; i++) await key('ArrowRight'); await press(/^Copy the summary$/); await until(() => written.length > 0); expect(written.join()).not.toMatch(/leaving/); expect(page()).not.toMatch(/leaving/)
  })
  it('goes to the other meeting and back, and the address says which', async () => { await again(); await press(/^How we are$/); expect(location.search).not.toMatch(/by=/); await until(() => /Doors/.test(page())); await press(/^What to decide$/); expect(location.search).toMatch(/by=points/) })
})

/** Two solutions and the current one, decided or not. By hand: v1 has 30 problems, A1 adds none and B1 adds 2. */
const twoOf = (id: string, o: object = {}): object => ({ id, label: 'v1', at: iso(-HOUR), fileName: `${id}.ifc`, size: 1, sha256: id, score: 90, total: 0, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0, checkKey: 'k', ...o })
const lines = (ends: Record<string, object> = {}): void => { changeProjects((l) => l.map((p) => ({ ...p, deliveries: [twoOf('one'), twoOf('two', { stream: '~oA', label: 'A1' }), twoOf('three', { stream: '~oB', label: 'B1' })], lines: [{ id: '~oA', from: 'one', name: 'patio', told: true, ...ends.A }, { id: '~oB', from: 'one', name: 'no columns', told: true, ...ends.B }] }) as unknown as typeof p)) }
const FIGURES = [{ of: 'one', label: 'v1', problems: 30, clashes: 4 }, { of: 'two', label: 'A1', only: 0, both: 30, clashes: 4, pieces: 2 }, { of: 'three', label: 'B1', only: 2, both: 30, clashes: 5, pieces: 7 }]
/** B is chosen and A is put away in the same press. */
const chooseB = (at = iso(-1000)): void => lines({ B: { end: { what: 'chosen', at, by: 'Nuria', why: 'more light', figures: FIGURES, opinions: [{ who: 'Pau', by: 'Nuria', label: 'A1', why: 'it is cheaper to build', at }] } }, A: { end: { what: 'kept', at, by: 'Nuria', why: '', figures: FIGURES } } })
const chooseA = (): void => lines({ A: { end: { what: 'chosen', at: iso(0), by: 'Marta', why: 'changed our mind' } }, B: { end: { what: 'kept', at: iso(0), by: 'Marta', why: '' } } })
const toEnd = async (): Promise<void> => { if (title() === 'What has to be decided') await press(/^(Begin|Go on with the meeting)$/); for (let i = 0; i < 12 && title() !== 'What came out of it'; i++) await key('ArrowRight'); expect(title()).toBe('What came out of it') }
const over = async (): Promise<void> => {
  expect(keptOf(P).going).toBeNull(); expect(goingOn(P)).toBeNull(); expect(pastOf(P)).toHaveLength(1)
  act(() => root?.unmount()); document.body.innerHTML = ''; await show(createElement(WayBack, { project: P })); expect(page()).toBe('')
  history.replaceState(null, '', `/workspace/meeting?project=${P}&by=points`); await again(); expect(title()).toBe('What has to be decided'); await until(() => /Begin/.test(page()))
}

describe('ended, it is over everywhere', () => {
  it('without copying: not on the page of the project, not after a reload, not on the other page of the meeting', async () => { await again(); await press(/^How we are$/); await until(() => /Doors/.test(page())); await press(/^What to decide$/); await toEnd(); await press(/^End without copying$/); expect(location.pathname).toBe(`/workspace/projects/${P}`); await over() })
  it('and copied', async () => { await again(); await toEnd(); await press(/^Copy the summary$/); await press(/^End the meeting$/); await over() })
  it('ended on the other page, the points are over too and what was agreed in them is told there', async () => {
    await again(); await type('form input', 'Holidays'); await press(/^Add$/); await press(/^Begin$/); for (let i = 0; i < 9 && title() !== 'Holidays'; i++) await key('ArrowRight'); await type('textarea', 'Two weeks in August'); for (let i = 0; i < 9 && title() !== 'What has to be decided'; i++) await key('ArrowLeft')
    await press(/^How we are$/); await until(() => /Doors/.test(page())); for (let i = 0; i < 12 && title() !== 'That is all'; i++) await key('ArrowRight'); expect(page()).toMatch(/Holidays.*Two weeks in August/)
    await press(/^Copy the summary and finish$/); await until(() => written.length > 0); expect(written[0]).toMatch(/Decided on [^\n]*\n- Holidays · Two weeks in August/); expect(keptOf(P).touch.lines).toEqual([]); await over()
  })
  it('ended in another tab, it is over in this one', async () => { await again(); await press(/^Begin$/); localStorage.setItem(AGENDA_KEY, '{}'); await act(async () => { dispatchEvent(new StorageEvent('storage', { key: AGENDA_KEY })) }); expect(title()).toBe('What has to be decided'); expect(keptOf(P).going).toBeNull() })
})
describe('what was agreed about two solutions', () => {
  it('goes with its letter, its name, what was put away, the figures of each one, what each one thought and the day written out', async () => {
    lines(); await again(); await press(/^Begin$/); for (let i = 0; i < 9 && !/which one do we keep/i.test(title()); i++) await key('ArrowRight'); chooseB(); await again(); await toEnd(); await press(/^Copy the summary$/); await until(() => written.length > 0); const t = written[0]
    expect(t).toMatch(/Option B «no columns»\. Chosen by Nuria on .*«more light»\. Put away: Option A «patio»\./); expect(t).toMatch(/- v1 · Problems: 30 · Clashes: 4/); expect(t).toMatch(/- Option A «patio» · A1 · Problems: 30 · That v1 does not have: 0 · Clashes: 4 · Pieces that differ: 2/); expect(t).toMatch(/- Option B «no columns» · B1 · Problems: 32 · That v1 does not have: 2 · Clashes: 5 · Pieces that differ: 7/)
    expect(t).toMatch(/Pau \(Nuria wrote it down\): Option A «patio» · A1.*it is cheaper to build/); expect(t).toContain(String(now.getFullYear())); expect(t).not.toMatch(/today|yesterday|tomorrow/i)
  })
  it('what somebody writes in its turn came out of it, and says so', async () => {
    lines(); await again(); await press(/^Begin$/); for (let i = 0; i < 9 && !/which one do we keep/i.test(title()); i++) await key('ArrowRight'); await type('form input', 'Draw the door again'); await press(/^Keep it$/); await until(() => loadWork()!.some((i) => i.title === 'Draw the door again')); expect(loadWork()!.find((i) => i.title === 'Draw the door again')!.links).toMatchObject([{ type: 'options', id: 'one', parent: P }]); expect(loadWork()!.filter((i) => i.links.length)).toHaveLength(1)
  })
  it('of a meeting that nobody closed yesterday, it keeps what was agreed, and says below that it changed', async () => {
    lines(); await again(); await press(/^Begin$/); for (let i = 0; i < 9 && !/which one do we keep/i.test(title()); i++) await key('ArrowRight'); chooseB(); await again(); await until(() => !!keptOf(P).going!.seen.find((x) => x.key.startsWith('o:'))!.did)
    const v = JSON.parse(localStorage.getItem(AGENDA_KEY)!) as Record<string, { going: { start: number; last: number } }>; v[P].going.start -= 24 * HOUR; v[P].going.last -= 24 * HOUR; localStorage.setItem(AGENDA_KEY, JSON.stringify(v))
    chooseA(); await again(); await toEnd(); expect(page()).toMatch(/Decided before, in a meeting that nobody closed.*Option B «no columns»\. Chosen by Nuria.*Afterwards it changed: Option A «patio»\. Chosen by Marta/); expect(page()).not.toMatch(/^Agreed/)
  })
})
