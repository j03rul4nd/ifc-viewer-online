// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Delivery, Project } from '../../../lib/workspace/projects/model'
vi.mock('../../covers/Cover', () => ({ default: () => null }))
const read = vi.hoisted(() => ({ element: { is: 'here', name: 'Corridor wall', kind: 'IFCWALL', twins: 0, type: null, materials: ['Clay'], storey: 'Ground', tag: null, count: 0, classes: [], size: null, groups: [] } as unknown }))
vi.mock('../../../lib/workspace/what/read', async (old) => ({ ...(await old<object>()), readElement: async () => read.element, whereIs: async () => null, filesNow: async () => [], readData: async () => ({ is: 'no-copy' }) }))
const site = vi.hoisted(() => ({ on: false, built: null as unknown }))
vi.mock('../../../lib/evidence/flag', async (old) => ({ ...(await old<object>()), isSiteOn: () => site.on }))
vi.mock('../../../lib/workspace/round-built/check', () => ({ builtIn: async () => site.built }))
import { createWork } from '../../../lib/workspace/work/model'
import { saveWork } from '../../../lib/workspace/work/store'
import { RoundContext } from '../sections/round/on'
import { Dialog } from '../ui'
import What, { Told } from './What'
// Read here, and not while a test waits for it: a busy computer takes its time.
import './WhatCard'
import './Person'
import './OnSite'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const d = { id: 'd1', label: 'v1', fileName: 'A-P01.ifc', at: '2026-12-01', by: 'Ana', stream: '' } as unknown as Delivery
const project = { id: 'p1', name: 'House', client: '', deliveries: [d] } as unknown as Project
const wall = { kind: 'element', project, delivery: d, el: { g: 'g1', n: '', c: '' } } as const
let host: HTMLElement, root: Root
beforeEach(() => { host = document.createElement('div'); host.id = 'workspace-main'; document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })
const $ = (s: string): HTMLElement | null => document.querySelector(s)
const wait = async (): Promise<void> => { for (let i = 0; i < 3; i++) await act(async () => { await vi.dynamicImportSettled() }) }
const press = (key: string): void => act(() => { (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })) })
const show = (x: React.ReactNode, on = true): void => act(() => root.render(<RoundContext.Provider value={on}>{x}</RoundContext.Provider>))
const card = (): HTMLElement | null => $('[data-testid=what-card]')

describe('the name of a thing', () => {
  it('with the round off is only the name, and the mark is nothing', () => {
    show(<p><What of={wall}>Wall 3</What><What of={wall} mark="Wall 3" /></p>, false)
    expect(host.textContent).toBe('Wall 3'); expect($('button')).toBeNull()
  })
  it('of what nobody can say is only the name too', () => { show(<What of={null}>Wall 3</What>); expect(host.textContent).toBe('Wall 3'); expect($('button')).toBeNull() })
  it('opens its card, called as its file calls it, and Escape gives the focus back', async () => {
    show(<What of={wall}>g1</What>)
    const b = $('[data-what=element]') as HTMLButtonElement; b.focus(); act(() => b.click()); await wait()
    expect(card()!.textContent).toContain('Corridor wall'); expect(b.getAttribute('aria-expanded')).toBe('true')
    press('Escape'); expect(card()).toBeNull(); expect(document.activeElement).toBe(b)
  })
  it('over a window, Escape takes the card away and leaves the window', async () => {
    const shut = vi.fn(); show(<Dialog title="Issue 1" onClose={shut}><What of={wall}>g1</What></Dialog>)
    act(() => $('[data-what=element]')!.click()); await wait(); expect(card()!.closest('[aria-modal=true]')).toBeTruthy()
    press('Escape'); expect(card()).toBeNull(); expect(shut).not.toHaveBeenCalled(); press('Escape'); expect(shut).toHaveBeenCalledTimes(1)
  })
  it('inside a row that chooses something, asking what it is does not choose it', async () => {
    const row = vi.fn(); show(<div onClick={row}><What of={wall} mark="Wall 3" /></div>)
    act(() => $('[data-what=element]')!.click()); await wait(); act(() => card()!.click()); expect(row).not.toHaveBeenCalled()
  })
  it('goes on to where it is and comes back', async () => {
    show(<What of={wall}>g1</What>); act(() => $('[data-what=element]')!.click()); await wait()
    const find = (t: string): HTMLElement | undefined => [...card()!.querySelectorAll<HTMLElement>('button')].find((x) => x.textContent === t || x.getAttribute('aria-label') === t)
    act(() => find('House')!.click()); await wait(); expect(card()!.getAttribute('aria-label')).toBe('House')
    act(() => find('Back')!.click()); await wait(); expect(card()!.getAttribute('aria-label')).toBe('Corridor wall')
  })
  it('says if it is built, the day and who said it, and that a version changes it; nothing when nobody has said anything of the model', async () => {
    const open = async (): Promise<string> => { show(<What of={wall}>g1</What>); act(() => $('[data-what=element]')!.click()); await wait(); const t = card()!.textContent!; act(() => root.render(null)); return t }
    const one = { state: 'done', d: 'd1', s: '', day: '2026-12-12', row: 'r', at: '2026-12-13T10:00:00Z', by: 'Marta', g: 'g1', since: { day: '2026-12-12', by: 'Marta', at: '2026-12-13T10:00:00Z' }, told: [{ row: 'r', g: 'g1' }] }
    site.on = true
    try {
      site.built = null; expect(await open()).not.toContain('On the site')
      site.built = { of: new Map([['g1', one]]), changed: [] }; const t = await open(); expect(t).toContain('Already built on December 12, says Marta'); expect(t).not.toContain('it is not as'); expect(t).toMatch(/Written down on December 13/)
      site.built = { of: new Map([['g1', { ...one, state: 'none' }]]), changed: [{ el: { g: 'g1' }, built: { d: 'd0' } }] }; const u = await open(); expect(u).toContain('Not built on'); expect(u).toContain('it is not as it was in the version it was built with')
      site.built = { of: new Map([['g2', one]]), changed: [] }; expect(await open()).toContain('Nobody has said if it is built.')
      site.on = false; expect(await open()).not.toContain('On the site')
    } finally { site.on = false; site.built = null }
  })
})
describe('a person', () => {
  it('says what they have open and where, and nothing that measures them', async () => {
    const [work] = createWork([], { title: 'Order the doors', author: 'm1', assignees: ['Iván'], projectId: 'p1' }, '2026-06-01T10:00:00.001Z'); saveWork(work); localStorage.setItem('ifc:workspace-projects:v1', JSON.stringify({ projects: [project] }))
    show(<What of={{ kind: 'person', who: 'iván' }}>Iván</What>); act(() => $('[data-what=person]')!.click()); await wait()
    for (let n = 0; n < 40 && !/Order the doors/.test(card()!.textContent ?? ''); n++) await act(async () => { await new Promise((r) => setTimeout(r, 25)) })
    const said = card()!.textContent!; expect(said).toContain('Open now: 1'); expect(said).toContain('Order the doors'); expect(said).not.toMatch(/finished|done|score|%/i)
  })
})
describe('two windows', () => {
  it('the keys are of the one on top', () => {
    const under = vi.fn(), top = vi.fn(); show(<Dialog title="Under" onClose={under}><Dialog title="Top" onClose={top}>x</Dialog></Dialog>)
    press('Escape'); expect(top).toHaveBeenCalledTimes(1); expect(under).not.toHaveBeenCalled()
  })
})
describe('a sentence', () => {
  it('has the names it knows as buttons and says the same words', () => {
    show(<p><Told text="House has no FireRating" things={[['House', { kind: 'project', project }], ['FireRating', { kind: 'data', name: 'FireRating' }]]} /></p>)
    expect(host.textContent).toBe('House has no FireRating'); expect([...document.querySelectorAll('[data-what]')].map((x) => x.textContent)).toEqual(['House', 'FireRating'])
  })
})
it('a piece of data is called in words, with its name in the file under it', async () => {
  show(<What of={{ kind: 'data', name: 'IsExternal', set: 'Pset_WallCommon' }} mark="IsExternal" />); act(() => $('[data-what=data]')!.click()); await wait()
  expect(card()!.getAttribute('aria-label')).toBe('External'); expect(card()!.textContent).toContain('IsExternal · Pset_WallCommon')
})
