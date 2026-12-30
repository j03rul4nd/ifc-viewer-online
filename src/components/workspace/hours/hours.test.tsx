import { act, createElement, type ReactElement, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../../../lib/workspace/round/test-kit'
import { placesOf } from '../../../lib/evidence/rows'
import { book, bookingsOf, sayFirm, type Put } from '../../../lib/workspace/hours/book'
import { stillAsks } from '../../../lib/workspace/hours/took'
import { sayWork } from '../../../lib/workspace/work/extra'
import { createProject } from '../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../lib/workspace/projects/store'
import { createWork, setState, type WorkItem } from '../../../lib/workspace/work/model'
import { addDays, today, workKeys } from '../../../lib/workspace/work/work-all'
import { saveWork } from '../../../lib/workspace/work/store'
import { weekDays } from '../../../lib/workspace/hours/period'

const { on, saved } = vi.hoisted(() => ({ on: { issues: [] as never[] }, saved: [] as Array<[string, Blob]> }))
vi.mock('../sections/round/on', () => ({ useRoundOn: () => true }))
vi.mock('../../covers/WhatItDoes', () => ({ default: () => null }))
vi.mock('../../covers/Cover', () => ({ default: () => null }))
vi.mock('../../../lib/workspace/issues/store', async (real) => ({ ...(await real<object>()), useIssues: () => on.issues }))
vi.mock('../sections/issues/shared', async (real) => ({ ...(await real<object>()), saveBlob: (n: string, b: Blob) => { saved.push([n, b]) } }))
const { default: TeamPage } = await import('../sections/round/TeamPage'), { default: HoursPage } = await import('./HoursPage'), { default: Took } = await import('./Took'), { useAll } = await import('../sections/all-work/data')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root | null = null, wide = true
const T = today(), week = weekDays(T), last = weekDays(addDays(T, -7))
const show = async (e: ReactElement): Promise<void> => { act(() => root?.unmount()); document.body.innerHTML = ''; const box = document.createElement('div'); document.body.append(box); root = createRoot(box); await act(async () => { root!.render(e) }) }
const page = (): string => document.body.textContent ?? '', $ = <E extends HTMLElement>(s: string): E | null => document.querySelector<E>(s)
const until = async (f: () => unknown): Promise<void> => { for (let n = 0; n < 200 && !f(); n++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) }); expect(!!f()).toBe(true) }
const button = (name: RegExp): HTMLButtonElement | undefined => [...document.querySelectorAll('button')].find((b) => name.test(b.getAttribute('aria-label') ?? '') || name.test((b.textContent ?? '').trim()))
const press = async (name: RegExp): Promise<void> => { await until(() => button(name)); await act(async () => { button(name)!.click() }) }
const cell = (label: RegExp): HTMLInputElement => [...document.querySelectorAll<HTMLInputElement>('[data-cell]')].find((x) => label.test(x.getAttribute('aria-label') ?? ''))!
const write = async (x: HTMLInputElement | HTMLSelectElement, v: string): Promise<void> => { await act(async () => { x.focus(); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(x), 'value')!.set!.call(x, v); x.dispatchEvent(new Event(x instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })) }) }
const key = async (k: string, o: KeyboardEventInit = {}): Promise<void> => { await act(async () => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o })) }) }
const stored = async (): Promise<string[]> => bookingsOf((await Promise.all(['-', ...loadProjects().map((p) => p.id)].map(async (p) => (await placesOf(p)).rows))).flat()).map((b) => `${b.who} ${b.day} ${b.title || '-'} ${b.hours}`).sort()
const label = (d: string): string => new Intl.DateTimeFormat('en', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d))
let p = '', q = '', keys: string[] = []
const put = (day: string, hours: number, o: Partial<Put> = {}): Put => ({ day, project: p, thing: '', hours, ...o })
const has = async (who: string, ...l: Put[]): Promise<void> => { const r = await book(who, 'Marta Vidal', l, { projects: [p, q], today: T }); if (!r.ok) throw new Error(r.why) }

beforeEach(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear(); saved.length = 0; wide = true; on.issues = []
  vi.stubGlobal('matchMedia', (media: string) => ({ matches: wide, media, addEventListener: () => undefined, removeEventListener: () => undefined }))
  localStorage.setItem('ifc:workspace-person', 'Marta Vidal'); history.replaceState(null, '', '/workspace/team/hours')
  changeProjects(() => []); changeProjects((l) => createProject(createProject(l, { name: 'Norte', client: '', discipline: '', check: { kind: 'health' } } as never)[0], { name: 'Sur', client: '', discipline: '', check: { kind: 'health' } } as never)[0])
  p = loadProjects().find((x) => x.name === 'Norte')!.id; q = loadProjects().find((x) => x.name === 'Sur')!.id
  let w: WorkItem[] = []; const add = (title: string, o: object): void => { [w] = createWork(w, { title, author: 'm1', projectId: p, ...o }, `2026-01-01T10:00:00.${String(w.length + 1).padStart(3, '0')}Z`) }
  add('Slab', { assignees: ['m1'] }); add('Wall', { assignees: ['m1'] }); add('Roof', { assignees: ['Iván'] })
  w = setState(setState(w, 1, 'doing', 'm1'), 2, 'doing', 'm1'); saveWork(w); const k = workKeys(w); keys = [1, 2, 3].map((n) => k.get(n)!)
})
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; vi.unstubAllGlobals() })

describe('the week', () => {
  it('is a tab of Team, with the lines of what this person has now, and it says what it is not', async () => {
    history.replaceState(null, '', '/workspace/team'); await show(createElement(TeamPage)); await press(/^Hours$/); await until(() => $('[data-testid=hours-week] table'))
    expect(location.pathname).toBe('/workspace/team/hours'); expect([...document.querySelectorAll('tbody th')].map((x) => x.textContent)).toEqual(['SlabNorte', 'WallNorte'])
    expect(page()).toContain('This is not the legal record of the working day.'); expect(page()).toContain('sees the hours booked in it'); expect(page()).not.toMatch(/%|best|saved hours/)
  })
  it('is written with the keyboard: a number, Enter goes down, the arrows go around, and all is kept', async () => {
    await show(createElement(HoursPage)); await until(() => $('table')); const slab = cell(new RegExp(`^Slab, Norte, ${label(week[0])}`))
    await write(slab, '1:30'); await key('Enter'); expect(document.activeElement!.getAttribute('aria-label')).toMatch(/^Wall/)
    await until(() => slab.value === '1.5'); expect(await stored()).toEqual([`Marta Vidal ${week[0]} Slab 1.5`]); expect($('[data-testid=hours-total]')!.textContent).toBe('1.5 h')
    await key('ArrowUp'); expect(document.activeElement).toBe(slab); await write(slab, '9'); await key('Escape'); expect(slab.value).toBe('1.5'); expect(await stored()).toHaveLength(1)
  })
  it('what another window writes in the same cell does not take away what is being typed', async () => {
    await show(createElement(HoursPage)); await until(() => $('table')); const slab = cell(new RegExp(`^Slab, Norte, ${label(week[0])}`)), wall = cell(new RegExp(`^Wall, Norte, ${label(week[0])}`))
    await write(slab, '6'); await act(async () => { await has('Marta Vidal', put(week[0], 5, { thing: keys[0], title: 'Slab' })) }); await until(() => /it was changed to 5 h in another window/.test(page())); expect(slab.value).toBe('6')
    await act(async () => { wall.focus() }); await until(() => !/in another window/.test(page())); expect(slab.value).toBe('6'); expect(await stored()).toEqual([`Marta Vidal ${week[0]} Slab 6`])
  })
  it('what is wrong stays as it was typed, says why, and is not kept', async () => {
    await show(createElement(HoursPage)); await until(() => $('table')); const slab = cell(new RegExp(`^Slab, Norte, ${label(week[0])}`)), wall = cell(new RegExp(`^Wall, Norte, ${label(week[0])}`))
    await write(slab, '1.3'); await act(async () => { wall.focus() }); await until(() => /In quarters of an hour/.test(page())); expect([slab.value, slab.getAttribute('aria-invalid')]).toEqual(['1.3', 'true'])
    await write(slab, '20'); await act(async () => { wall.focus() }); await until(() => slab.value === '20' && !slab.hasAttribute('aria-invalid')); expect(page()).not.toMatch(/In quarters/)
    await write(wall, '5'); await act(async () => { slab.focus() }); await until(() => /would have 25 h: a day has 24/.test(page())); expect(wall.value).toBe('5'); expect(await stored()).toEqual([`Marta Vidal ${week[0]} Slab 20`])
  })
  it('changing what was there is said with what it was, and Undo brings it back', async () => {
    await has('Marta Vidal', put(week[0], 4, { thing: keys[0], title: 'Slab' })); await show(createElement(HoursPage)); await until(() => $('table')); const slab = cell(new RegExp(`^Slab, Norte, ${label(week[0])}`)); await until(() => slab.value === '4')
    await write(slab, ''); await act(async () => { slab.blur() }); await until(() => /0 h, and it was 4 h/.test(page())); expect(await stored()).toEqual([]); await press(/^Undo$/); await until(() => slab.value === '4'); expect(await stored()).toHaveLength(1)
  })
  it('Ctrl+Z takes back a number that was just written, also from its cell, and not while one is half typed', async () => {
    await show(createElement(HoursPage)); await until(() => $('table')); const slab = cell(new RegExp(`^Slab, Norte, ${label(week[0])}`)), z = (): Promise<void> => act(async () => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 20)) })
    await write(slab, '3'); await key('Enter'); await until(() => slab.value === '3'); await act(async () => { slab.focus() }); await write(slab, '4'); await z(); expect(slab.value).toBe('4'); expect(await stored()).toHaveLength(1)
    await key('Escape'); expect(slab.value).toBe('3'); await z(); await until(() => slab.value === ''); expect(await stored()).toEqual([])
  })
  it('the same as last week is one tap, and it can be undone', async () => {
    await has('Marta Vidal', put(last[0], 6, { project: q }), put(last[0], 2, { thing: keys[0], title: 'Slab' })); await show(createElement(HoursPage)); await press(/^The same as last week$/); await until(() => /8 h, as last week/.test(page()))
    expect((await stored()).filter((s) => s.includes(week[0]))).toEqual([`Marta Vidal ${week[0]} - 6`, `Marta Vidal ${week[0]} Slab 2`]); expect(button(/^The same as last week$/)).toBeUndefined()
    await press(/^Undo$/); await until(() => button(/^The same as last week$/)); expect(await stored()).toHaveLength(2)
  })
  it('a day that has not come cannot be written', async () => { await show(createElement(HoursPage)); await until(() => $('table')); for (const d of week) expect(cell(new RegExp(`^Slab, Norte, ${label(d)}`)).disabled, d).toBe(d > T) })
  it('says it once to who has to book: last week has none, when there were hours before', async () => {
    await show(createElement(HoursPage)); await until(() => $('table')); expect(page()).not.toContain('no hours last week')
    await has('Marta Vidal', put(addDays(last[0], -7), 6)); await until(() => /You have no hours last week/.test(page())); await press(/^Go to last week$/); expect(location.search).toContain(`day=${addDays(week[0], -7)}`)
  })
  it('on a phone it is a list of days, and only one is open', async () => {
    wide = false; await has('Marta Vidal', put(T, 3, { thing: keys[1], title: 'Wall' })); await show(createElement(HoursPage)); await until(() => $('[data-testid=hours-days]')); expect($('table')).toBeNull()
    const days = [...document.querySelectorAll('[data-testid=hours-days] > li')]; expect(days).toHaveLength(7); expect(document.querySelectorAll('[data-cell]')).toHaveLength(2); expect($('[aria-expanded=true]')!.textContent).toContain('3 h')
    const slab = cell(/^Slab/); await write(slab, '2'); await key('Enter'); await until(() => $('[data-testid=hours-total]')!.textContent === 'Total5 h')
  })
  it('of somebody else, with their company: who wrote it is kept', async () => {
    history.replaceState(null, '', '/workspace/team/hours?who=Iv%C3%A1n'); await show(createElement(HoursPage)); await until(() => $('input[list=hours-companies]'))
    const firm = $<HTMLInputElement>('input[list=hours-companies]')!; await write(firm, 'Montajes Sur'); await act(async () => { firm.blur() }); await until(() => /Iván is of Montajes Sur/.test(page()))
    const x = document.querySelector<HTMLInputElement>('[data-cell]')!; await write(x, '2'); await act(async () => { x.blur() }); await until(async () => (await stored()).length === 1 || x.value === '2'); expect(await stored()).toEqual([`Iván ${week[0]} - 2`])
  })
  it('one more line: a project and a task', async () => {
    await show(createElement(HoursPage)); await press(/^Another project or task$/); const [project] = [...document.querySelectorAll('form select')] as HTMLSelectElement[]; await write(project, p)
    const task = document.querySelectorAll<HTMLSelectElement>('form select')[1]; expect([...task.options].map((o) => o.textContent)).toEqual(['Without a task', 'Roof']); await write(task, keys[2]); await press(/^Add$/); await until(() => cell(/^Roof, Norte/))
  })
})

describe('the totals', () => {
  const start = async (): Promise<void> => {
    await sayWork(p, 'Marta Vidal', keys[0], { hours: 8 }); await has('Marta Vidal', put(week[0], 4, { thing: keys[0], title: 'Slab', note: 'North side' })); await has('Iván', put(week[0], 3, { thing: keys[0], title: 'Slab' }), put(week[0], 2, { project: q })); await sayFirm('Iván', 'Montajes Sur', 'Marta Vidal', [p]); await has('Ana', put(last[0], 1))
    history.replaceState(null, '', '/workspace/team/hours?see=totals'); await show(createElement(HoursPage)); await until(() => $('[data-testid=hours-totals] ul'))
  }
  const names = (): Array<string | null> => [...document.querySelectorAll('[data-testid=hours-totals] > ul > li > div:first-child > p')].map((x) => x.textContent)
  it('each number opens what it counts and says what it is, by name and without order of who has more', async () => {
    await start(); expect(names()).toEqual(['All', 'Iván', 'Marta Vidal']); expect(button(/^Booked, All: 9 h$/)).toBeTruthy(); expect(button(/^Planned, All: 8 h$/)).toBeTruthy(); expect(button(/^In progress, Iván: 3 h$/)).toBeTruthy(); expect(button(/^Without a task, Iván: 2 h$/)).toBeTruthy(); expect(button(/^Effective, All: 0 h$/)!.disabled).toBe(true)
    await press(/^Booked, Marta Vidal: 4 h$/); const box = $('[data-testid=hours-counted]')!; expect(box.textContent).toContain('What each person says they worked.'); expect(box.textContent).toContain('North side'); expect(box.querySelectorAll('li')).toHaveLength(1)
    expect(page()).toContain('No hours in these days: Ana.')
    await press(/^Slab$/); expect(location.pathname + location.search).toContain(`/workspace/work?`); expect(new URLSearchParams(location.search).get('open')).toBe(keys[0])
  })
  it('by project and by company, and the table takes the same', async () => {
    await start(); const by = [...document.querySelectorAll<HTMLSelectElement>('select')].find((s) => [...s.options].some((o) => o.value === 'firm'))!
    await write(by, 'project'); expect(names()).toEqual(['All', 'Norte', 'Sur']); await write(by, 'firm'); expect(names()).toEqual(['All', 'Your team', 'Montajes Sur']); expect(location.search).toContain('by=firm')
    await press(/^Take it to Excel$/); expect(saved[0][0]).toBe(`hours-${week[0]}-${week[6]}.csv`); const text = await new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(String(f.result)); f.readAsText(saved[0][1]) })
    expect(text.trim().split('\r\n')).toHaveLength(4); expect(text).toContain('Iván,Montajes Sur,Norte,Slab,3,In progress,,Marta Vidal')
  })
  it('with nothing booked it says what to do', async () => { history.replaceState(null, '', '/workspace/team/hours?see=totals'); await show(createElement(HoursPage)); await until(() => /Nobody has booked hours yet/.test(page())); await press(/^Write the hours of this week$/); await until(() => $('[data-testid=hours-week]')) })
})

describe('how long did it take', () => {
  function Notice({ k }: { k: string }) { const all = useAll(), e = all.by.get(k); useEffect(() => { all.quiet() }, []); /* what the page before was saying */ return createElement('div', null, all.said ? createElement('p', { 'data-testid': 'said' }, all.said.text) : e && createElement(Took, { entry: e, all })) }
  const ask = async (k = keys[0]): Promise<void> => { await show(createElement(Notice, { k, key: Math.random() })); await until(() => $('[data-testid=took]')) }
  it('one tap books what was planned, today', async () => {
    await sayWork(p, 'Marta Vidal', keys[0], { hours: 2 }); await ask(); await press(/^2 h planned$/); await until(() => /“Slab”: 2 h today/.test($('[data-testid=said]')?.textContent ?? '')); expect(await stored()).toEqual([`Marta Vidal ${T} Slab 2`]); expect(stillAsks()).toBe(true)
  })
  it('what was already booked is taken off: it asks how long in all', async () => {
    await sayWork(p, 'Marta Vidal', keys[0], { hours: 6 }); await has('Marta Vidal', put(last[0], 4, { thing: keys[0], title: 'Slab' })); await ask(); expect(page()).toContain('How long did it take in all? You already have 4 h in it.')
    await press(/^6 h planned$/); await until(() => $('[data-testid=said]')); expect(await stored()).toContain(`Marta Vidal ${T} Slab 2`)
  })
  it('more than a day is not cut: it goes to the week', async () => { await sayWork(p, 'Marta Vidal', keys[0], { hours: 40 }); await ask(); await press(/^40 h planned$/); await until(() => /does not fit in one day/.test(page())); expect(await stored()).toEqual([]); await press(/^Open the week$/); expect(location.search).toContain('thing=') })
  it('without anything known there are round numbers, and any other is written', async () => { await ask(); expect([...document.querySelectorAll('[data-testid=took] button')].map((b) => b.textContent)).toEqual(['0.5 h', '1 h', '2 h', '4 h', 'Another']); await press(/^Another$/); const x = $<HTMLInputElement>('[data-testid=took] input')!; await write(x, '1,25'); await press(/^Save$/); await until(() => $('[data-testid=said]')); expect(await stored()).toEqual([`Marta Vidal ${T} Slab 1.25`]) })
  it('three times without an answer and it is not asked any more', async () => {
    for (let n = 0; n < 3; n++) { await ask(); act(() => root!.unmount()); root = null; await new Promise((r) => setTimeout(r, 5)) }
    expect(stillAsks()).toBe(false); await show(createElement(Notice, { k: keys[0] })); await act(async () => { await new Promise((r) => setTimeout(r, 200)) }); expect($('[data-testid=took]')).toBeNull()
  })
  it('who closes the work of another is asked how long that person took, and it goes to their hours', async () => {
    await ask(keys[2]); expect(page()).toContain('How long did it take Iván?'); await press(/^2 h$/); await until(() => $('[data-testid=said]')); expect(page()).toContain('“Roof”: 2 h today, of Iván.'); expect(await stored()).toEqual([`Iván ${T} Roof 2`])
  })
})

it('what is half written in a day is there after a reload, and is saved', async () => {
  await show(createElement(HoursPage)); await until(() => $('table')); await write(cell(new RegExp(`^Slab, Norte, ${label(T)}`)), '3'); expect(await stored()).toEqual([])
  // A reload: nobody left the box.
  document.body.innerHTML = ''; root = null; await show(createElement(HoursPage)); await until(() => $('table')); let l: string[] = []; for (let n = 0; n < 60 && !l.length; n++) { await act(async () => { await new Promise((r) => setTimeout(r, 20)) }); l = await stored() }
  expect(l).toEqual([`Marta Vidal ${T} Slab 3`]); expect(Object.keys(localStorage).filter((k) => k.startsWith('ifc:workspace-draft:hours'))).toEqual([])
})
