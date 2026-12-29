// The meeting as it is seen and used (docs/LINKS.md, M1–M8).
import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Sharing } from '../../../lib/workspace/share/live'
import { GOING_KEY, goingOn, pastOf } from '../../../lib/workspace/meeting/past'
import { createProject } from '../../../lib/workspace/projects/model'
import { changeProjects } from '../../../lib/workspace/projects/store'
import { clearDbs, installBrowser } from '../../../lib/workspace/round/test-kit'
import { createWork, setState, type WorkItem } from '../../../lib/workspace/work/model'
import { loadWork, saveWork } from '../../../lib/workspace/work/store'
import { addDays, today } from '../../../lib/workspace/work/work-all'

const on = vi.hoisted(() => ({ live: false, sharing: { company: '', list: null, mine: {}, how: {} } as unknown }))
vi.mock('../sections/round/on', () => ({ useRoundOn: () => true }))
vi.mock('../../covers/WhatItDoes', () => ({ default: () => null }))
vi.mock('../../covers/Cover', () => ({ default: () => null }))
vi.mock('../../../hooks/usePaidQuery', () => ({ usePaidLive: () => on.live }))
vi.mock('../../../lib/cloud/paid-client', async (real) => ({ ...(await real<object>()), paidApi: { members: async () => ({ ok: false }) } }))
vi.mock('../../../lib/workspace/share/live', () => ({ useSharing: () => on.sharing, sharingNow: () => on.sharing, againNow: () => undefined, shareNow: async () => 'fine', stopNow: async () => 'fine' }))
vi.mock('../../../lib/workspace/issues/store', async (real) => ({ ...(await real<object>()), useIssues: () => [] }))
const { default: MeetingPage } = await import('./MeetingPage')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root | null = null, P = '', written: string[] = []
const show = async (e: ReactElement): Promise<void> => { const box = document.createElement('div'); document.body.append(box); root = createRoot(box); await act(async () => { root!.render(e) }) }
const page = (): string => document.body.textContent ?? '', title = (): string => document.querySelector('h1')?.textContent ?? ''
const until = async (f: () => boolean): Promise<void> => { for (let n = 0; n < 200 && !f(); n++) await act(async () => { await new Promise((r) => setTimeout(r, 15)) }); expect(f(), page()).toBe(true) }
const press = async (name: RegExp): Promise<void> => { const find = (): HTMLElement | undefined => [...document.querySelectorAll<HTMLElement>('button')].find((b) => name.test(b.getAttribute('aria-label') ?? b.textContent ?? '')); await until(() => !!find()); await act(async () => { find()!.click() }) }
const key = async (k: string, at: Element = document.body): Promise<void> => { await act(async () => { at.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })) }) }
const part = (h: string): string => [...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent === h)?.textContent ?? ''
// At noon of today: half an hour more must not be tomorrow because somebody tests at half past eleven at night.
const now = new Date(new Date().setHours(12, 0, 0, 0)), iso = (ms: number): string => new Date(now.getTime() + ms).toISOString(), HOUR = 3_600_000
/** Marta has something late, Pau finished one and does another, and nobody has the last one. */
function seed(): void {
  let l: WorkItem[] = []; const add = (t: string, who: string[], o: object = {}): number => { const [next, i] = createWork(l, { title: t, author: 'm1', assignees: who, ...o }, iso(-90 * HOUR + l.length * 1000)); l = next; return i.n }
  add('Doors', ['Marta'], { due: addDays(today(), -3), projectId: P }); const done = add('Stairs', ['Pau']), doing = add('Roof', ['Pau'], { projectId: P }); add('Which paint', ['Marta'], { ask: true }); add('Windows', [], { due: addDays(today(), -1) })
  l = setState(l, done, 'done', 'm1', iso(-HOUR)); l = setState(l, doing, 'doing', 'm1', iso(-HOUR)); saveWork(l)
}
/** Read another day, "today" would be a lie. */
const DECIDED = `Decided on ${new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}`
const past = (...at: string[]): void => localStorage.setItem('ifc:workspace-meetings:v1', JSON.stringify({ past: { '': at } }))
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now })
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear(); sessionStorage.clear(); written = []; on.live = false; localStorage.setItem('ifc:workspace-person', 'Nuria')
  const [all, p] = createProject([], { name: 'Hospital', check: { kind: 'profile', id: 'quality' } }), [two] = createProject(all, { name: 'Aula', check: { kind: 'profile', id: 'quality' } }); P = p!.id; changeProjects(() => two); history.replaceState(null, '', '/workspace/meeting')
  vi.stubGlobal('ClipboardItem', undefined); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { written.push(t) } } })
})
afterEach(() => { vi.useRealTimers(); act(() => root?.unmount()); root = null; document.body.innerHTML = ''; vi.unstubAllGlobals() })
const open = async (): Promise<void> => { await show(createElement(MeetingPage)); await until(() => /How we are|nothing to talk/.test(page())) }

const type = async (text: string): Promise<void> => { const box = document.querySelector<HTMLInputElement>('form input')!; await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, text); box.dispatchEvent(new Event('input', { bubbles: true })) }) }
const line = (): string => document.querySelector<HTMLInputElement>('form input')!.value
/** The page is closed and opened again, in the same tab or, `other`, in another. */
const reload = async (other = false): Promise<void> => { act(() => root?.unmount()); document.body.innerHTML = ''; if (other) sessionStorage.clear(); await show(createElement(MeetingPage)); await until(() => !!document.querySelector('[data-testid=meeting] h1')) }
const toEnd = async (): Promise<void> => { while (title() !== 'That is all') await key('ArrowRight') }
const find = (t: string): WorkItem => loadWork()!.find((i) => i.title === t)!
/** Gives it to the first one of the list whose name is this. */
const give = async (t: string, who: string): Promise<void> => { const row = [...document.querySelectorAll('[data-row]')].find((r) => r.textContent?.includes(t))!, b = [...row.querySelectorAll<HTMLElement>('button')].find((x) => /^Who/.test(x.getAttribute('aria-label') ?? ''))!; await act(async () => { b.click() }); const o = (): HTMLElement | undefined => [...document.querySelectorAll<HTMLElement>('ul[aria-label="People"] li > button:first-child')].find((x) => x.textContent?.includes(who)); await until(() => !!o()); await act(async () => { o()!.click() }) }

describe('what is decided in it', () => {
  it('is in the summary and in both copies, first, with who and when; also after a reload in the middle, and in another tab', async () => {
    const rich: string[] = []; vi.stubGlobal('ClipboardItem', class { constructor(readonly d: Record<string, Blob>) {} }); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: async ([i]: Array<{ d: Record<string, Blob> }>) => { for (const t of ['text/plain', 'text/html']) (t === 'text/html' ? rich : written).push(await new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(String(f.result)); f.readAsText(i.d[t]) })) } } })
    seed(); await open(); await key('ArrowRight'); expect(title()).toBe('Marta'); await type('Call the glazier'); await press(/^Keep it$/); await until(() => !!find('Call the glazier'))
    await give('Doors', 'Pau'); await until(() => find('Doors').assignees.includes('Pau')); await reload(); expect(title()).toBe('Marta'); await reload(true); await toEnd()
    expect(part(DECIDED)).toMatch(/Call the glazier · New · Marta · Without a day/); expect(part(DECIDED)).toMatch(/Doors · .*Pau.* \(before: Marta\)/); expect(document.querySelector('[data-testid=meeting-end] h2')!.textContent).toBe(DECIDED)
    await press(/Copy the summary and finish/); await until(() => /Copied/.test(page())); for (const t of [written[0], rich[0]]) { expect(t).toMatch(/Decided on[^]*Call the glazier · New · Marta[^]*Doors[^]*before: Marta[^]*Finished/); expect(t.match(/Call the glazier/g)).toHaveLength(1) }
  })
  it('undone it is not there, nor what was finished, that is told as finished', async () => {
    seed(); await open(); await key('ArrowRight'); await type('Call the glazier'); await press(/^Keep it$/); await until(() => !!find('Call the glazier')); await press(/^Undo$/); await until(() => !find('Call the glazier')); await press(/^Finish “Doors”$/); await until(() => find('Doors').state === 'done'); await toEnd(); expect(page()).not.toMatch(/Decided|glazier/); expect(part('Finished')).toMatch(/Doors/)
  })
  it('of one that nobody closed the day before, it is told apart', async () => {
    seed(); await open(); await key('ArrowRight'); await give('Doors', 'Pau'); await until(() => find('Doors').assignees.includes('Pau')); act(() => root?.unmount())
    const v = JSON.parse(localStorage.getItem(GOING_KEY)!) as Record<string, { start: number; last: number; decided: Array<{ at: string }> }>, g = v['']; g.start -= 24 * HOUR; g.last -= 24 * HOUR; g.decided[0].at = iso(-24 * HOUR); localStorage.setItem(GOING_KEY, JSON.stringify(v))
    await reload(); expect(title()).toBe('How we are'); expect(page()).toMatch(/0 min/); await toEnd(); expect(part('Decided before, in a meeting that nobody closed')).toMatch(/Doors/); expect(page()).not.toMatch(/Decided on/)
  })
})
describe('two in one day', () => {
  const later = (min: number): void => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(now.getTime() + min * 60_000) }
  it('closed, the next one counts from there though it is twenty minutes later, and its clock begins at zero', async () => {
    past(iso(-26 * HOUR)); seed(); await open(); expect(part('Finished')).toMatch(/Stairs/); await toEnd(); later(10); await press(/Copy the summary and finish/); await until(() => /Copied/.test(page()))
    later(30); await reload(true); expect(title()).toBe('How we are'); expect(part('Finished')).toBe(''); expect(part('Late')).toMatch(/Doors/); expect(page()).toMatch(/Since the last meeting, today \d/); expect(page()).toMatch(/(?<!\d)0 min/)
  })
  it('closed, going back with the arrow begins another, and what was decided stays in the one it was of', async () => {
    seed(); await open(); await key('ArrowRight'); await type('Call the glazier'); await press(/^Keep it$/); await until(() => !!find('Call the glazier')); await toEnd(); await press(/Copy the summary and finish/); await until(() => /Copied/.test(page())); expect(part(DECIDED)).toMatch(/glazier/); expect(goingOn('')).toBeNull()
    later(30); await key('ArrowLeft'); expect(goingOn('')?.decided).toEqual([]); expect(page()).toMatch(/(?<!\d)0 min/); await toEnd(); expect(page()).not.toMatch(/Decided on/)
  })
  it('not closed, a while after it is the same one, and at six in the evening it is another that loses nothing', async () => {
    seed(); await open(); await key('ArrowRight'); await type('Call the glazier'); await press(/^Keep it$/); await until(() => !!find('Call the glazier')); later(25); await reload(true); expect(title()).toBe('Marta'); expect(page()).toMatch(/2[45] min/)
    later(520); await reload(); expect(page()).not.toMatch(/520/); expect(page()).toMatch(/(?<!\d)0 min/); expect(goingOn('')?.decided).toHaveLength(1)
  })
})
describe('what is half written', () => {
  it('waits for its person, is in no other field, and goes when it is saved or emptied', async () => {
    seed(); await open(); await key('ArrowRight'); expect(title()).toBe('Marta'); await type('Call the gla'); await key('ArrowRight'); expect(title()).not.toBe('Marta'); expect(line()).toBe(''); await key('ArrowLeft'); expect(line()).toBe('Call the gla')
    await reload(true); expect(title()).toBe('Marta'); expect(line()).toBe('Call the gla'); await key('ArrowLeft'); expect(line()).toBe(''); await key('ArrowRight'); await press(/^Keep it$/); await until(() => !!find('Call the gla')); await reload(); expect(line()).toBe('')
    await type('Other'); await type(''); await reload(); expect(line()).toBe(''); expect(Object.keys(localStorage).filter((k) => /draft/.test(k))).toEqual([])
  })
  it('of somebody who has nothing any more, they still have their turn; and the line of the list is another', async () => {
    seed(); await open(); while (title() !== 'Marta') await key('ArrowRight'); await type('Call the gla'); saveWork(loadWork()!.filter((i) => !i.assignees.includes('Marta'))); await reload(); expect(title()).toBe('Marta'); expect(line()).toBe('Call the gla'); expect(localStorage.getItem('ifc:workspace-draft:line')).toBeNull()
  })
})
describe('the meeting', () => {
  it('with nothing in the list it says what to do', async () => { await open(); expect(page()).toMatch(/Write down who does what/); await press(/Write the first one/); expect(location.pathname).toBe('/workspace/work/new') })
  it('M1, M2: first everything: finished since the last one, late and waiting', async () => {
    past(iso(-26 * HOUR)); seed(); await open(); expect(page()).toMatch(/Since the last meeting/); expect(part('Finished')).toMatch(/Stairs/); expect(part('Late')).toMatch(/Doors.*Windows/); expect(part('Waiting for somebody')).toMatch(/Which paint.*Marta has to answer/); expect(page()).not.toMatch(/Roof/)
  })
  it('M1: what was finished before the last one is not told again', async () => { past(iso(-26 * HOUR)); seed(); await open(); expect(part('Finished')).toMatch(/Stairs/); act(() => root?.unmount()); document.body.innerHTML = ''; sessionStorage.clear(); past(iso(-2.5 * HOUR)); saveWork(setState(loadWork()!, 2, 'done', 'm1', iso(-5 * HOUR)).map((i) => (i.n === 2 ? { ...i, events: i.events.map((e) => (e.what === 'state' ? { ...e, at: iso(-5 * HOUR) } : e)) } : i))); await open(); expect(part('Finished')).toBe('') })
  it('M3, M7: the arrows go one by one, by name, and what is of nobody is last', async () => {
    seed(); await open(); const seen: string[] = []; for (let i = 0; i < 6; i++) { await key(i % 2 ? 'PageDown' : 'ArrowRight'); seen.push(title()) }
    expect(seen).toEqual(['Marta', 'Nuria', 'Pau', 'Nobody has this yet', 'That is all', 'That is all']); await key('ArrowLeft'); await key('ArrowLeft'); expect(title()).toBe('Pau'); expect(part('Doing now')).toMatch(/Roof/); expect(document.activeElement).toBe(document.querySelector('h1'))
    await key('ArrowLeft', document.querySelector('input')!); expect(title()).toBe('Pau'); expect(goingOn('')?.at).toBe('Pau')
  })
  it('M3: no number next to anybody, however much they have, and what has no hurry is seen without leaving', async () => {
    let l: WorkItem[] = []; for (let i = 0; i < 4; i++) l = createWork(l, { title: 'Door', author: 'm1', assignees: ['Marta'] }, iso(-90 * HOUR + i * 1000))[0]; saveWork(l); await open(); await key('ArrowRight')
    expect(title()).toBe('Marta'); expect(part('With no hurry')).toMatch(/Door/); expect(page()).not.toMatch(/Nothing new to say/); document.querySelectorAll('style').forEach((x) => x.remove()); expect(document.querySelector('h1')!.parentElement!.textContent).not.toMatch(/\d/); expect(location.pathname).toBe('/workspace/meeting')
  })
  it('next to something with hurry, the rest opens with a press, and one is still in the meeting', async () => {
    let l: WorkItem[] = []; [l] = createWork(l, { title: 'Door', author: 'm1', assignees: ['Marta'], due: today() }, iso(-9 * HOUR)); [l] = createWork(l, { title: 'Attic', author: 'm1', assignees: ['Marta'] }, iso(-8 * HOUR)); saveWork(l); await open(); await key('ArrowRight')
    expect(page()).not.toMatch(/Attic/); await press(/^The rest/); expect(part('With no hurry')).toMatch(/Attic/); expect(location.pathname).toBe('/workspace/meeting')
  })
  it('by project, and it is remembered', async () => {
    seed(); await open(); await press(/^By project$/); const seen: string[] = []; for (let i = 0; i < 2; i++) { await key('ArrowRight'); seen.push(title()) } expect(seen).toEqual(['Hospital', 'Without a project'])
    act(() => root?.unmount()); document.body.innerHTML = ''; localStorage.removeItem(GOING_KEY); await open(); await key('ArrowRight'); expect(title()).toBe('Hospital')
  })
  it('of one project, only what is of it', async () => { history.replaceState(null, '', `/workspace/meeting?project=${P}`); seed(); await open(); expect(page()).toMatch(/Doors/); expect(page()).not.toMatch(/Windows|Which paint|Stairs|By project/) })
  it('M5: finishing one is undone, and whoever is left with nothing keeps the turn', async () => {
    seed(); await open(); await key('ArrowRight'); await press(/^Finish “Doors”$/); await until(() => /Doors/.test(part('Finished'))); expect(title()).toBe('Marta'); expect(loadWork()!.find((i) => i.title === 'Doors')!.state).toBe('done')
    await press(/^Undo$/); await until(() => /Doors/.test(part('Late'))); expect(loadWork()!.find((i) => i.title === 'Doors')!.state).toBe('open')
  })
  it('M5: what is written there is of who has the turn, and is undone too', async () => {
    seed(); await open(); await key('ArrowRight'); const box = document.querySelector<HTMLInputElement>('form input')!
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'Call the glazier'); box.dispatchEvent(new Event('input', { bubbles: true })) }); await press(/^Keep it$/)
    await until(() => loadWork()!.some((i) => i.title === 'Call the glazier')); expect(loadWork()!.find((i) => i.title === 'Call the glazier')).toMatchObject({ assignees: ['Marta'], state: 'open' }); await press(/^Undo$/); await until(() => !loadWork()!.some((i) => i.title === 'Call the glazier')); expect(loadWork()).toHaveLength(5)
  })
  it('M6, M8: the end copies it all, says how many have no link, and only then there was a meeting', async () => {
    seed(); await open(); expect(pastOf('')).toEqual([]); while (title() !== 'That is all') await key('ArrowRight'); expect(pastOf('')).toEqual([]); await press(/Copy the summary and finish/); await until(() => /Copied/.test(page()))
    expect(pastOf('')).toHaveLength(1); expect(goingOn('')).toBeNull(); expect(written[0]).toMatch(/Finished\n- Stairs · Pau/); expect(written[0]).toMatch(/Late\n- Doors · Marta · Hospital/); expect(written[0]).toMatch(/Which paint.*Marta has to answer/); expect(written[0]).not.toMatch(/https?:/); expect(written[0]).toMatch(/They have no link: 4/)
  })
  it('M8: what the company has goes with its link, and the rest without one', async () => {
    on.live = true; on.sharing = { company: 'org_2abcDEF345ghi', list: [{ id: P }], mine: { [P]: {} }, how: { [P]: { now: 'fine', pct: 100 } } } as unknown as Sharing; seed(); await open(); await key('ArrowRight'); await give('Doors', 'Pau'); await until(() => find('Doors').assignees.includes('Pau')); await toEnd(); await press(/Copy the summary and finish/); await until(() => written.length > 0)
    expect(written[0].match(/https?:\/\/\S+/g)).toHaveLength(2); expect(written[0]).toMatch(/Decided on [^\n]*\n- Doors[^\n]*\n {2}https?:\S+\/go\/t\//); expect(written[0]).toMatch(/- Doors[^\n]*\n {2}https?:\S+\/go\/t\//); expect(written[0]).toMatch(/They have no link: 3/)
  })
})
