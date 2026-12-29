import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWork, type WorkItem } from '../../../../lib/workspace/work/model'
import { WORK_KEY, loadWork, saveWork, WORK_CAME } from '../../../../lib/workspace/work/store'
import { lastTaken, lookKey } from '../../../../lib/workspace/round-send/copied'
import { changeProjects } from '../../../../lib/workspace/projects/store'
import { noExtras, sayHandover, sayWork } from '../../../../lib/workspace/work/extra'
import { entriesOf, NO_FILTER, type Entry } from '../../../../lib/workspace/work/work-all'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'
import { scenarioData } from '../../sample-data'
import type { SectionProps } from '../../registry'
import { readPlace, workPath, writePlace, workOfIssues } from './address'
import Body from './Body'
import { exampleAway, withoutSamples } from './data'
import { tableOf } from './Files'
import { make } from './make'

const on = vi.hoisted(() => ({ round: true, issues: [] as never[] }))
vi.mock('./make', async (real) => { const m = await real<typeof import('./make')>(); return { ...m, make: vi.fn(m.make) } })
vi.mock('../round/on', () => ({ useRoundOn: () => on.round }))
vi.mock('../../../covers/WhatItDoes', () => ({ default: () => null }))
vi.mock('../../../covers/Cover', () => ({ default: () => null }))
vi.mock('../../../../lib/workspace/issues/store', async (real) => ({ ...(await real<object>()), useIssues: () => on.issues }))
const { default: Work } = await import('../Work'), { default: AllWork } = await import('./AllWork'), { default: TeamPage } = await import('../round/TeamPage'), { chained, dragged } = { ...(await import('./Time')), ...(await import('./TimeRow')) }
const props = { data: scenarioData('active'), actions: {} } as unknown as SectionProps

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root | null = null
const show = async (e: ReactElement): Promise<void> => { const box = document.createElement('div'); document.body.append(box); root = createRoot(box); await act(async () => { root!.render(e) }) }
const page = (): string => document.body.textContent ?? ''
const until = async (f: () => boolean): Promise<void> => { for (let n = 0; n < 200 && !f(); n++) await act(async () => { await new Promise((r) => setTimeout(r, 25)) }); expect(f()).toBe(true) }
const see = (s: string): Promise<void> => until(() => new RegExp(s).test(page()))
/** By what it says, or what it is called. */
const press = async (name: RegExp): Promise<void> => { const find = (): HTMLElement | undefined => [...document.querySelectorAll<HTMLElement>('button')].find((b) => name.test(b.getAttribute('aria-label') ?? '') || name.test([...b.querySelectorAll('.truncate')].map((x) => x.textContent).join('') || (b.textContent ?? '').trim())); await until(() => !!find()); await act(async () => { find()!.click() }) }
beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear(); localStorage.setItem('ifc:workspace-person', 'Marta Vidal'); history.replaceState(null, '', '/workspace/work') })
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; on.round = true })
const seed = (...l: Array<{ title: string; assignees?: string[]; due?: string; labels?: string[] }>): void => { let w: WorkItem[] = []; l.forEach((x, k) => { [w] = createWork(w, { author: 'm1', ...x }, `2026-06-01T10:00:00.${String(k + 1).padStart(3, '0')}Z`) }); saveWork(w) }

describe('with the switch off', () => {
  it('Tasks is the page of before, and nothing of the new one is in it', () => {
    on.round = false
    const html = renderToStaticMarkup(createElement(Work, props))
    expect(html).toContain('data-testid="quick-add"'); expect(html).toContain('data-tour="work-filter"'); expect(html).toContain('is:open'); expect(html).not.toContain('work-bar')
  })
})

describe('the addresses', () => {
  it('the ones of before open the same', () => {
    expect(readPlace('/workspace/work/12', '')).toMatchObject({ tab: 'work', n: 12 }); expect(readPlace('/workspace/work/new', '')).toMatchObject({ isNew: true })
    expect(readPlace('/workspace/work', '?q=is%3Alate')).toMatchObject({ whose: true, filter: { late: true, state: 'open', mine: false } }); expect(readPlace('/workspace/work', '?q=is:open%20assignee:@me')).toMatchObject({ filter: { mine: true } })
  })
  it('what is on the screen comes back from its address, with what was there of others', () => {
    const at = { tab: 'work' as const, view: 'board' as const, filter: { ...NO_FILTER, kind: 'problem' as const, project: 'p1' }, whose: true, open: 'i-1', n: null, isNew: false, these: ['3', '9'] }, url = writePlace(at, readPlace('/workspace/work', ''), '?round=1&find=old')
    expect(url).toContain('round=1'); expect(url).not.toContain('old')
    expect(readPlace(`/${url.split('?')[0]}`, `?${url.split('?')[1]}`)).toEqual(at)
    expect(workPath({ open: 'd-1' })).toBe('work?open=d-1')
  })
  it('the list of issues of before is this one', () => {
    const at = (s: string, open?: string) => { const u = workOfIssues(s, open); return readPlace('/workspace/work', `?${u.split('?')[1]}`) }
    expect(at('?tab=overdue&project=p1&preview=pricing')).toMatchObject({ whose: true, filter: { kind: 'problem', project: 'p1', late: true, state: 'open', mine: false } })
    expect(at('?tab=done', 'i-7')).toMatchObject({ open: 'i-7', filter: { state: 'done' } }); expect(at('?these=3,9')).toMatchObject({ these: ['3', '9'] }); expect(at('?tab=mine')).toMatchObject({ filter: { mine: true } })
  })
})

it('the example is in the lists while there is nothing else, or when somebody comes to see it', () => {
  type P = Parameters<typeof exampleAway>; const ex = { id: 'e', example: true, deliveries: [{ id: 'd' }] }, own = { id: 'p', deliveries: [] }, issues = [{ guid: 'g', projectId: 'e' }, { guid: 'h', projectId: 'p' }] as unknown as P[2]
  const [work] = createWork([], { title: 'x', author: 'm1', projectId: 'e' }, '2026-06-01T10:00:00.001Z'), away = (l: unknown[], asked: P[1] = {}): string[] => [...exampleAway(l as P[0], asked, issues, work)]
  expect([away([ex]), away([own]), away([ex, own]), away([ex, own], { project: 'p' }), away([ex, own], { open: 'i-h' })]).toEqual([[], [], ['e'], ['e'], ['e']])
  for (const asked of [{ project: 'e' }, { open: 'i-g' }, { open: 'd-d' }, { n: work[0].n }]) expect(away([ex, own], asked)).toEqual([])
})

describe('the list', () => {
  it('opens on what is of this person, and the rest is one tap away', async () => {
    seed({ title: 'Mine', assignees: ['m1'] }, { title: 'Of another', assignees: ['Iván'] }); await show(createElement(AllWork))
    await see('Stairs|Mine'); expect(page()).not.toContain('Of another')
    await press(/Everybody’s/); await see('Of another'); expect(location.search).toContain('mine=0')
  })
  it('empty because it is all done says so, also with a filter on, and empty for another reason does not', async () => {
    seed({ title: 'Doors', labels: ['fire'] }, { title: 'Stairs', labels: ['steel'] }); saveWork(loadWork()!.map((i) => (i.title === 'Doors' ? { ...i, state: 'done' as const } : i)))
    history.replaceState(null, '', '/workspace/work?mine=0&label=fire'); await show(createElement(AllWork)); await see('Everything is finished: 1')
    act(() => root!.unmount()); document.body.innerHTML = ''; history.replaceState(null, '', '/workspace/work?mine=0&label=glass'); await show(createElement(AllWork)); await see('Nothing here with this filter')
  })
  it('writing one for me, or finishing the last, does not change whose list it is', async () => {
    seed({ title: 'Of another', assignees: ['Iván'] }); await show(createElement(AllWork)); await see('Of another')
    await act(async () => { saveWork([...loadWork()!, ...createWork(loadWork()!, { title: 'Mine', author: 'm1', assignees: ['m1'] }, '2026-06-01T11:00:00.000Z')[0].filter((i) => i.title === 'Mine')]) }); await see('Mine'); expect(page()).toContain('Of another')
  })
  it('with no room left a line is not said to be written down, and it stays', async () => {
    seed({ title: 'Doors', assignees: ['m1'] }); await show(createElement(AllWork)); await see('Doors')
    const box = document.querySelector<HTMLInputElement>('[data-testid=quick-line] input')!, real = localStorage.setItem.bind(localStorage); localStorage.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
    try {
      await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'Call the crane'); box.dispatchEvent(new Event('input', { bubbles: true })) }); await act(async () => { box.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
      await see('no room left'); expect(page()).not.toContain('is written down'); expect(box.value).toBe('Call the crane')
    } finally { localStorage.setItem = real }
    expect(loadWork()!.map((i) => i.title)).toEqual(['Doors'])
  })
  it('a title that somebody else changes while it is being written is asked about', async () => {
    seed({ title: 'Doors', assignees: ['m1'] }); history.replaceState(null, '', '/workspace/work?open=t-2026-06-01T10:00:00.001Z'); await show(createElement(AllWork)); await until(() => !!document.querySelector('[data-testid=work-sheet] textarea'))
    const box = (): HTMLTextAreaElement => document.querySelector<HTMLTextAreaElement>('[data-testid=work-sheet] textarea[aria-label=Title]')!
    await act(async () => { box().focus(); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box(), 'Doors of the first floor'); box().dispatchEvent(new Event('input', { bubbles: true })) })
    await act(async () => { saveWork(loadWork()!.map((i) => ({ ...i, title: 'Fire doors' }))) }); await until(() => !!document.querySelector('[data-testid=text-twice]')); expect(box().value).toBe('Doors of the first floor'); expect(document.querySelector('[data-testid=text-twice]')!.textContent).toContain('Fire doors')
    await press(/^Keep mine$/); await until(() => loadWork()![0].title === 'Doors of the first floor')
  })
  it('two windows that save the title or the text in the same instant: the second one is asked, and nothing is lost', async () => {
    seed({ title: 'Doors', assignees: ['m1'] }); history.replaceState(null, '', '/workspace/work?open=t-2026-06-01T10:00:00.001Z'); await show(createElement(AllWork)); await until(() => !!document.querySelector('[data-testid=work-sheet] textarea'))
    for (const [label, field, theirs, mine] of [['Title', 'title', 'Fire doors', 'Doors of the first floor'], ['What it is about', 'body', 'From the other window', 'From this one']] as const) {
      const box = (): HTMLTextAreaElement => document.querySelector<HTMLTextAreaElement>(`[data-testid=work-sheet] textarea[aria-label="${label}"]`)!
      await act(async () => { box().focus(); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box(), mine); box().dispatchEvent(new Event('input', { bubbles: true })) })
      // Saved by the other window just now: this one has not heard of it yet.
      localStorage.setItem(WORK_KEY, JSON.stringify(loadWork()!.map((i) => ({ ...i, [field]: theirs }))))
      await act(async () => { box().blur(); await new Promise((r) => setTimeout(r, 60)) }); expect(loadWork()![0][field]).toBe(theirs)
      await act(async () => { dispatchEvent(new Event('storage')) }); await until(() => !!document.querySelector('[data-testid=text-twice]')); expect(box().value).toBe(mine); expect(document.querySelector('[data-testid=text-twice]')!.textContent).toContain(theirs)
      await press(/^Keep mine$/); await until(() => loadWork()![0][field] === mine); expect(JSON.stringify(loadWork()![0].events)).toContain(theirs)
    }
  })
  it('what one person wrote in two windows is not said to be of two people', async () => {
    localStorage.setItem('ifc:workspace-person', 'Nil Roca'); seed({ title: 'Doors', assignees: ['m1'] }); saveWork(loadWork()!.map((i) => ({ ...i, events: [...i.events, { at: '2026-06-01T11:00:00.000Z', who: 'm1', what: 'title' as const, was: 'Gates', of: 'Nil Roca' }] })))
    history.replaceState(null, '', '/workspace/work?open=t-2026-06-01T10:00:00.001Z'); await show(createElement(AllWork)); await until(() => !!document.querySelector('[data-testid=work-sheet] textarea')); await press(/^What has happened$/)
    await until(() => /Gates/.test(document.querySelector('[data-testid=work-sheet]')!.textContent!)); expect(document.querySelector('[data-testid=work-sheet]')!.textContent).toMatch(/changed the title. Before: “Gates”/); expect(document.querySelector('[data-testid=work-sheet]')!.textContent).not.toMatch(/at the same time/)
  })
  it('a small task does not say what it lacks to be given, until somebody asks', async () => {
    seed({ title: 'Buy tape', assignees: ['m1'] }); history.replaceState(null, '', '/workspace/work?open=t-2026-06-01T10:00:00.001Z'); await show(createElement(AllWork)); await until(() => !!document.querySelector('[data-testid=work-sheet] textarea'))
    await act(async () => { await new Promise((r) => setTimeout(r, 200)) }); expect(document.querySelector('[data-testid=given]')).toBeNull(); expect(page()).not.toMatch(/left to say/)
    await press(/^Prepare it for somebody else or for Claude$/); await until(() => !!document.querySelector('[data-testid=given] textarea'))
  })
  it('what was written by mistake goes from its panel, says so, and comes back', async () => {
    seed({ title: 'Doors', assignees: ['m1'] }, { title: 'Stairs', assignees: ['m1'] }); history.replaceState(null, '', '/workspace/work?open=t-2026-06-01T10:00:00.001Z'); await show(createElement(AllWork)); await until(() => !!document.querySelector('[data-testid=work-sheet]'))
    await press(/^Delete$/); await see('“Doors” is deleted'); expect(document.querySelector('[data-testid=work-sheet]')).toBeNull(); expect(loadWork()!.map((i) => i.title)).toEqual(['Stairs'])
    await press(/^Undo$/); await until(() => loadWork()!.length === 2)
  })
  it('a link to what another has shows it among everybody’s, and one to what is mine leaves the list as it was', async () => {
    seed({ title: 'Mine', assignees: ['m1'] }, { title: 'Of another', assignees: ['Iván'] }, { title: 'Of another too', assignees: ['Iván'] })
    const come = async (k: number): Promise<void> => { history.replaceState(null, '', `/workspace/work?open=t-2026-06-01T10:00:00.00${k}Z`); await show(createElement(AllWork)); await until(() => !!document.querySelector('[data-testid=work-sheet]')) }
    await come(1); expect(page()).not.toContain('Of another too'); await act(async () => root!.unmount()); document.body.innerHTML = ''
    await come(2); await see('Of another too')
  })
  it('the first delivery of a project opens to be written, with nothing else in the list, and who is asked gets a message', async () => {
    let said = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { said = t } } })
    const v = (id: string, label: string): unknown => ({ id, label, at: `2026-12-0${label.slice(1)}T10:00:00.000Z`, fileName: 'casa.ifc', checkKey: 'k', score: 80, total: 1 })
    changeProjects(() => [{ id: 'p', name: 'Casa', discipline: '', created: '2026-12-01', updated: '2026-12-02', deliveries: [v('a', 'v1'), v('b', 'v2')] }] as never)
    history.replaceState(null, '', '/workspace/work?open=d-b'); await show(createElement(AllWork)); await until(() => !!document.querySelector('[data-testid=handover-form]')); expect(page()).not.toContain('Nothing to do yet')
    await act(async () => { await sayHandover('p', 'Marta Vidal', 'b', { by: 'Marta Vidal', what: 'The wall moved', why: '', type: 'fixes', who: ['Iván'], due: '', fixes: [], state: 'ready' }) }); await press(/^Copy the message: Iván$/); await until(() => !!said)
    expect(said).toMatch(/Look at Casa.* v2 and say if it is right\nThe wall moved/); expect(lastTaken([lookKey('b')], 'Iván')).not.toBe(''); act(() => changeProjects(() => []))
  })
  it('the message of a question about the options has no link where it would open nothing for whoever gets it', async () => {
    let said = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { said = t } } })
    const id = `p_${Date.parse('2026-12-01T10:00:00Z').toString(36)}abc`, of = '0b9f3c1e-6a1d-4c57-9c2e-3f6a2b1d4e5f', v = (x: string, label: string, stream: string): unknown => ({ id: x, label, stream, at: '2026-12-01T10:00:00.000Z', fileName: 'casa.ifc', checkKey: 'k', score: 80, total: 1 })
    changeProjects(() => [{ id, name: 'Casa', discipline: '', created: '2026-12-01', updated: '2026-12-02', deliveries: [v('a', 'v1', 'A'), v(of, 'B1', 'A~oB')] }] as never)
    saveWork(createWork([], { title: 'Which one?', body: 'Look at them side by side', author: 'm1', assignees: ['Iván'], projectId: id, ask: true, links: [{ type: 'options', id: of, parent: id, label: 'See them side by side' }] })[0])
    await show(createElement(TeamPage)); await until(() => !!document.querySelector('button[aria-label^="Write to them: Iván"]')); await press(/^Write to them: Iván$/); await see('Message for Iván'); await act(async () => { [...document.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent === 'Copy the message')!.click() }); await until(() => !!said)
    expect(said).toContain('Look at them side by side'); expect(said).not.toMatch(/https?:/); act(() => changeProjects(() => []))
  })
  it('two who write the same text at once: the second one is asked, and nothing is lost', async () => {
    const saved: string[] = [], at = (text: string) => createElement(Body, { id: 'x', text, className: '', onSave: async (t: string) => { saved.push(t); return true } }), box = (): HTMLTextAreaElement => document.querySelector('textarea')!
    await show(at('Before')); await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box(), 'Mine'); box().dispatchEvent(new Event('input', { bubbles: true })) })
    await act(async () => { root!.render(at('Theirs')) }); expect(box().value).toBe('Mine'); await see('Now it says:Theirs')
    await act(async () => { box().dispatchEvent(new FocusEvent('focusout', { bubbles: true })) }); expect(saved).toEqual([]); await press(/^Keep both$/); expect(saved).toEqual(['Theirs\n\nMine'])
  })
  it('nobody is made up, and with nothing it asks for the first one', async () => { await show(createElement(AllWork)); await see('Nothing to do yet'); expect(page()).not.toMatch(/Pau|Soler/) })
  it('with nothing the line is already there, and its button goes to it', async () => {
    await show(createElement(AllWork)); await see('Nothing to do yet'); await press(/^Write the first one$/)
    const box = document.activeElement as HTMLInputElement; expect(box.tagName).toBe('INPUT'); expect(box.placeholder).toMatch(/tomorrow Ana”$/)
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'Check the slab tomorrow Olga'); box.dispatchEvent(new Event('input', { bubbles: true })) })
    // Nobody knows Olga yet: it is asked, and only then she has it.
    await press(/^Give it to Olga$/); await act(async () => { box.form ? box.form.requestSubmit() : box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
    await until(() => loadWork()!.some((i) => i.title === 'Check the slab')); expect(loadWork()!.find((i) => i.title === 'Check the slab')).toMatchObject({ assignees: ['Olga'] }); expect(loadWork()!.find((i) => i.title === 'Check the slab')!.due).toBeTruthy()
  })
  it('is given to somebody and put on a day from the row, and it can be undone', async () => {
    const stairs = (): WorkItem => loadWork()!.find((i) => i.title === 'Stairs')!
    seed({ title: 'Stairs', assignees: ['m1'] }, { title: 'x', assignees: ['Iván'] }); await show(createElement(AllWork)); await see('Stairs')
    await press(/^Who has “Stairs”/); await press(/^Iván/); await until(() => stairs().assignees[0] === 'Iván'); expect(stairs().assignees).toEqual(['Iván'])
    await press(/^Undo$/); await until(() => stairs().assignees[0] === 'm1'); await press(/^Who has “Stairs”/); await press(/^Iván too$/); await until(() => stairs().assignees.length === 2); expect(stairs().assignees).toEqual(['m1', 'Iván'])
    await press(/^Undo$/); await until(() => stairs().assignees.length === 1); expect(stairs().assignees).toEqual(['m1'])
  })
  it('the keyboard goes through the list, and undoes one thing after another when the notice is gone', async () => {
    const of = (t: string): WorkItem => loadWork()!.find((i) => i.title === t)!, key = (k: string, o = {}): Promise<void> => act(async () => { (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o })) })
    seed({ title: 'Stairs', assignees: ['m1'] }, { title: 'Doors', assignees: ['m1', 'Iván'] }); await show(createElement(AllWork)); await see('Stairs')
    const rows = [...document.querySelectorAll<HTMLElement>('[data-row]')]; await key('j'); expect(document.activeElement).toBe(rows[0]); await key('j'); expect(document.activeElement).toBe(rows[1]); await key('j'); expect(document.activeElement).toBe(rows[1]); await key('k'); expect(document.activeElement).toBe(rows[0])
    await press(/^Who has “Stairs”/); await press(/^Iván too$/); await until(() => of('Stairs').assignees.length === 2)
    await press(/^Who has “Doors”/); await press(/^Take Iván off$/); await until(() => of('Doors').assignees.length === 1)
    ;(document.activeElement as HTMLElement | null)?.blur()
    await key('z', { ctrlKey: true }); await until(() => of('Doors').assignees.length === 2); expect(of('Stairs').assignees).toHaveLength(2)
    await key('z', { ctrlKey: true }); await until(() => of('Stairs').assignees.length === 1); expect(of('Stairs').assignees).toEqual(['m1'])
  })
  it('several are chosen, given and finished together, and undone with one tap', async () => {
    const of = (t: string): WorkItem => loadWork()!.find((i) => i.title === t)!, box = (t: string): HTMLInputElement => [...document.querySelectorAll<HTMLInputElement>('[data-testid=work-list] input[type=checkbox]')].find((x) => x.getAttribute('aria-label') === t)!
    seed({ title: 'Stairs', assignees: ['m1'] }, { title: 'Roof', assignees: ['Iván'] }, { title: 'Doors' }); history.replaceState(null, '', '/workspace/work?mine=0&view=board'); await show(createElement(AllWork))
    await press(/^More$/); await press(/^Choose several$/); await until(() => !!box('Stairs')); expect(document.querySelector('[data-testid=several]')!.textContent).toContain('Tap the ones')
    await act(async () => { box('Stairs').click(); box('Doors').click() }); await see('2 chosen')
    await press(/^Who: Who$/); await press(/^Iván/); await until(() => of('Doors').assignees.length === 1); expect([of('Stairs').assignees, of('Doors').assignees, of('Roof').assignees]).toEqual([['Iván'], ['Iván'], ['Iván']]); await see('Iván has 2 more now')
    await press(/^Undo$/); await until(() => of('Doors').assignees.length === 0); expect(of('Stairs').assignees).toEqual(['m1'])
    await act(async () => { document.querySelector<HTMLInputElement>('[data-testid=several] input[type=checkbox]')!.click() }); await see('3 chosen'); await press(/^Status$/); await press(/^Done$/); await until(() => loadWork()!.every((i) => i.state === 'done'))
    await act(async () => { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) }); await until(() => !document.querySelector('[data-testid=several]'))
  })
  it('several get a label together, keep the ones they had, and it is seen in the row', async () => {
    const of = (t: string): WorkItem => loadWork()!.find((i) => i.title === t)!, box = (t: string): HTMLInputElement => [...document.querySelectorAll<HTMLInputElement>('[data-testid=work-list] input[type=checkbox]')].find((x) => x.getAttribute('aria-label') === t)!
    seed({ title: 'Stairs', labels: ['fire'] }, { title: 'Doors' }); history.replaceState(null, '', '/workspace/work?mine=0'); await show(createElement(AllWork)); await see('Stairs')
    await press(/^More$/); await press(/^Choose several$/); await until(() => !!box('Stairs')); await act(async () => { box('Stairs').click(); box('Doors').click() }); await see('2 chosen')
    await press(/^Label$/); const field = document.querySelector<HTMLInputElement>('input[placeholder=Label]')!
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, '#June'); field.dispatchEvent(new Event('input', { bubbles: true })) }); await press(/^Put it$/)
    await until(() => of('Doors').labels.length === 1); expect([of('Stairs').labels, of('Doors').labels]).toEqual([['fire', 'june'], ['june']]); expect([...document.querySelectorAll('[data-label]')].map((x) => x.textContent)).toContain('june')
    await press(/^Undo$/); await until(() => of('Doors').labels.length === 0); expect(of('Stairs').labels).toEqual(['fire'])
  })
  it('a name that nobody knows here is not lost: it is said, and given with one press', async () => {
    history.replaceState(null, '', '/workspace/work?mine=0'); seed({ title: 'Stairs', assignees: ['m1'] }); await show(createElement(AllWork)); await until(() => !!document.querySelector('[data-testid=quick-line] input')); const line = document.querySelector<HTMLInputElement>('[data-testid=quick-line] input')
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(line, 'Order the concrete tomorrow Paco'); line!.dispatchEvent(new Event('input', { bubbles: true })) }); await act(async () => { line!.closest('form')!.requestSubmit() })
    await see('Nobody has it yet.'); await press(/^Give it to Paco$/); await until(() => loadWork()!.some((i) => i.assignees.includes('Paco'))); expect(loadWork()!.filter((i) => /concrete/.test(i.title)).map((i) => [i.title, i.assignees])).toEqual([['Order the concrete', ['Paco']]])
  })
  it('the table says each thing in the words of the screen, and no cell is a formula', () => {
    seed({ title: '=1+1', assignees: ['Iván'], due: '2026-07-01' }); const l = entriesOf({ issues: [], work: loadWork()!, projects: [], extras: noExtras(), me: '' }), rows = tableOf(l, (t) => t, (x) => x).split('\r\n')
    expect(rows[0]).toContain('Kind,Title,Status,Who,Starts,Day,Project'); expect(rows[1]).toMatch(/Task,.*1\+1.*,To do,Iván,[^,]*,2026-07-01/); expect(rows[1]).not.toMatch(/,=1/)
    expect(tableOf(l, (t) => t, (x) => x, 'es').split('\r\n')[0]).toContain('Kind;Title;Status;Who')
  })
  it('the sheet opens and closes with the keyboard, and what is said in it stays in the task', async () => {
    seed({ title: 'Stairs', assignees: ['m1'] }); await show(createElement(AllWork)); await see('Stairs')
    await act(async () => { document.querySelector<HTMLElement>('[data-row]')!.click() }); await until(() => !!document.querySelector('[data-testid=work-sheet]')); expect(document.activeElement).toBe(document.querySelector('[data-testid=work-sheet]'))
    const box = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Write a comment"]')!
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, 'Which side?'); box.dispatchEvent(new Event('input', { bubbles: true })) }); await press(/^Send$/)
    await until(() => loadWork()![0].events.some((e) => e.body === 'Which side?')); expect(loadWork()![0].events.slice(-1)[0]).toMatchObject({ what: 'comment', who: 'm1' }); await see('Which side?')
    await act(async () => { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) }); await until(() => !document.querySelector('[data-testid=work-sheet]')); expect(location.search).not.toContain('open=')
  })
  it('what is half written is there after a reload: a comment, and something new until it is cancelled', async () => {
    const again = async (): Promise<void> => { act(() => root?.unmount()); document.body.innerHTML = ''; await show(createElement(AllWork)) }
    const type = async (el: HTMLInputElement | HTMLTextAreaElement, v: string): Promise<void> => { await act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }) }
    const comment = (): HTMLTextAreaElement => document.querySelector('textarea[aria-label="Write a comment"]')!, line = (): HTMLInputElement => document.querySelector('[role=dialog] form input')!
    seed({ title: 'Stairs', assignees: ['m1'] }); await show(createElement(AllWork)); await see('Stairs')
    await press(/^Stairs/); await until(() => !!comment()); await type(comment(), 'They told me by phone'); await again(); await until(() => !!comment()); expect(comment().value).toBe('They told me by phone')
    await type(comment(), ''); await again(); await until(() => !!comment()); expect(comment().value).toBe('')
    history.replaceState(null, '', '/workspace/work/new'); await again(); await until(() => !!line()); await type(line(), 'Ask for the soil report'); history.replaceState(null, '', '/workspace/work/new'); await again(); await until(() => !!line()); expect(line().value).toBe('Ask for the soil report'); await see('This is what you were writing')
    await press(/^Cancel$/); expect(Object.keys(localStorage).filter((x) => x.startsWith('ifc:workspace-draft:'))).toEqual([])
  })
  it('what somebody else did is seen when it comes, without reloading', async () => {
    seed({ title: 'Stairs' }); history.replaceState(null, '', '/workspace/work?mine=0'); await show(createElement(AllWork)); await see('Stairs')
    // As a shared project leaves it (lib/workspace/projects/full-backup).
    const [l] = createWork(loadWork()!, { title: 'Roof', author: 'Iván' }, '2026-06-09T10:00:00.123Z'); localStorage.setItem('ifc:workspace-work:v1', JSON.stringify(l))
    await act(async () => { dispatchEvent(new Event(WORK_CAME)) }); await see('Roof')
  })
  it('what the sample studio left is not next to real work', () => {
    const [l] = createWork([], { title: 'sample', author: 'm1', projectId: 'school' }, '2026-06-01T10:00:00.000Z'), [m] = createWork(l, { title: 'own', author: 'm1', projectId: 'school' }, '2026-06-01T10:00:00.123Z')
    expect(withoutSamples(m, []).map((i) => i.title)).toEqual(['own']); expect(withoutSamples(m, [{ id: 'school' }])).toHaveLength(2)
  })
})

describe('one line is one task', () => {
  const line = (): HTMLInputElement => document.querySelector('[data-testid=quick-line] input')!, chips = (): string[] => [...document.querySelectorAll('[data-hints] button[aria-label^="Take off"]')].map((x) => x.getAttribute('aria-label')!)
  const type = (v: string): Promise<void> => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(line(), v); line().dispatchEvent(new Event('input', { bubbles: true })) }), enter = (): Promise<void> => act(async () => { line().form!.requestSubmit(); await new Promise((r) => setTimeout(r, 20)) })
  it('says what it understood, keeps it with Enter, is ready for the next one, and is undone', async () => {
    seed({ title: 'Stairs', assignees: ['Iván'] }); history.replaceState(null, '', '/workspace/work?mine=0'); await show(createElement(AllWork)); await see('Stairs')
    await type('Order the doors Iván tomorrow'); expect(chips()).toEqual(['Take off “Iván”', expect.stringMatching(/Tomorrow/i)]); await enter()
    const doors = (): WorkItem | undefined => loadWork()!.find((i) => i.title === 'Order the doors'); expect(doors()).toMatchObject({ assignees: ['Iván'], author: 'm1' }); expect(doors()!.due).toMatch(/^2/); expect(line().value).toBe(''); expect(document.activeElement).toBe(line()); await see('is written down')
    await press(/^Undo$/); await until(() => !doors()); expect(loadWork()).toHaveLength(1)
  })
  it('what is taken off is text again, and the list of what is mine gives it to me', async () => {
    seed({ title: 'Stairs', assignees: ['m1', 'Iván'] }); await show(createElement(AllWork)); await see('Stairs')
    await type('Call about the crane Iván'); await press(/^Take off “Iván”$/); expect(chips()).toEqual(['Take off “Marta Vidal”']); await enter(); expect(loadWork()!.find((i) => i.title === 'Call about the crane Iván')).toMatchObject({ assignees: ['m1'] })
  })
  it('hours are kept as what it takes, and what could be the time of the day is asked first', async () => {
    seed({ title: 'Stairs', assignees: ['Iván'] }); history.replaceState(null, '', '/workspace/work?mine=0'); await show(createElement(AllWork)); await see('Stairs')
    await type('Order the doors 2h tomorrow'); expect(chips()).toEqual([expect.stringMatching(/Tomorrow/i), 'Take off “2 h”']); await enter()
    await until(() => !!loadWork()!.find((i) => i.title === 'Order the doors')); expect(vi.mocked(make).mock.lastCall![1]).toMatchObject({ title: 'Order the doors', hours: 2 })
    await type('Meeting 9h'); expect(chips()).toEqual([]); await press(/^It takes 9 h$/); expect(chips()).toEqual(['Take off “9 h”']); await press(/^With more detail$/); await see('It takes 9 h'); expect(document.querySelector<HTMLInputElement>('[role=dialog] input')!.value).toBe('Meeting 9 h')
  })
  it('what comes back is written again when it is finished, once, and Undo takes both back', async () => {
    seed({ title: 'Stairs', assignees: ['m1'] }); await show(createElement(AllWork)); await see('Stairs'); await type('Send the report every monday'); expect(chips()).toContain('Take off “every week”'); await enter()
    const all = (): WorkItem[] => loadWork()!.filter((i) => i.title === 'Send the report'); await until(() => all().length === 1); await until(() => /every week/.test(document.querySelector('[data-testid=work-list]')?.textContent ?? '')); const first = all()[0].due!; expect(new Date(`${first}T12:00:00Z`).getUTCDay()).toBe(1)
    await press(/^Finish “Send the report”$/); await until(() => all().length === 2); const [next] = all().filter((i) => i.state === 'open'); expect(next.due! > first).toBe(true); expect(new Date(`${next.due}T12:00:00Z`).getUTCDay()).toBe(1); expect(next.assignees).toEqual(['m1']); await see('The next one is for')
    await press(/^Undo$/); await until(() => all().length === 1); expect(all()[0]).toMatchObject({ state: 'open', due: first })
    await press(/^Finish “Send the report”$/); await until(() => all().length === 2)
  })
  it('a name after @ that nobody knows here does not make it mine', async () => {
    seed({ title: 'Stairs', assignees: ['m1'] }); await show(createElement(AllWork)); await see('Stairs'); await type('Measure the gap @Berta tomorrow'); expect(chips().join()).not.toContain('Marta'); await enter()
    await press(/^Give it to Berta$/); await until(() => loadWork()!.some((i) => i.title === 'Measure the gap' && i.assignees.join() === 'Berta'))
  })
  it('is finished with one tap, and opened again with another', async () => {
    seed({ title: 'Stairs', assignees: ['m1'] }, { title: 'Doors', assignees: ['m1'] }); await show(createElement(AllWork)); await see('Stairs')
    await press(/^Finish “Stairs”$/); await until(() => loadWork()!.find((i) => i.title === 'Stairs')!.state === 'done'); await see('is finished'); await until(() => document.querySelectorAll('[data-testid=work-list] [data-glide]').length === 1)
    await press(/^Undo$/); await until(() => loadWork()!.find((i) => i.title === 'Stairs')!.state === 'open')
  })
  it('asks how long it took beside what was finished, and the answer is booked with a way back', async () => {
    seed({ title: 'Stairs' }, { title: 'Doors' }); history.replaceState(null, '', '/workspace/work?mine=0'); await show(<AllWork />); await see('Stairs')
    await press(/^Finish “Stairs”$/); await see('How long did it take')
    const box = (): HTMLInputElement | null => document.querySelector('[data-testid=took] input')
    if (!box()) await press(/^Another$/)
    await until(() => !!box()); await act(async () => { box()!.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box()!, '1:30'); box()!.dispatchEvent(new Event('input', { bubbles: true })) })
    await act(async () => { box()!.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
    await see('1.5|1:30|1 h 30'); await until(() => !document.querySelector('[data-testid=took]')); expect([...document.querySelectorAll('button')].some((b) => b.textContent === 'Undo')).toBe(true)
  })
  it('what this team usually does is offered with how many times, and is never put in by itself', async () => {
    seed(...['Wall A', 'Wall B', 'Wall C', 'Wall D'].map((title, k) => ({ title, assignees: [k === 3 ? 'Ana' : 'Iván'] })))
    localStorage.setItem('ifc:workspace-work:v1', JSON.stringify(loadWork()!.map((i) => ({ ...i, created: new Date(Date.now() - i.n * 86_400_000).toISOString() })))); history.replaceState(null, '', '/workspace/work?mine=0'); await show(createElement(AllWork)); await see('Wall A')
    await type('Paint the door'); expect(chips()).toEqual([]); await press(/^Iván\. Usual here: 3 of the last 4/); expect(chips()).toEqual(['Take off “Iván”']); await enter(); expect(loadWork()!.find((i) => i.title === 'Paint the door')!.assignees).toEqual(['Iván'])
  })
})

describe('the calendar', () => {
  it('a bar is moved whole, made longer or shorter, and never turned round', () => {
    const b = { from: '2026-06-10', to: '2026-06-12' }
    expect(dragged(b, 'move', 3)).toEqual({ from: '2026-06-13', to: '2026-06-15' }); expect(dragged(b, 'to', 2)).toEqual({ from: '2026-06-10', to: '2026-06-14' }); expect(dragged(b, 'to', -9)).toEqual({ from: '2026-06-10', to: '2026-06-10' }); expect(dragged(b, 'from', 9)).toEqual({ from: '2026-06-12', to: '2026-06-12' })
  })
  it('what waits is under what it waits for, and nothing is lost in a circle', () => {
    const e = (key: string, due: string, after: string[] = []): Entry => ({ key, due, start: '', after }) as unknown as Entry
    expect(chained([e('c', '2026-06-09', ['a']), e('b', '2026-06-02'), e('a', '2026-06-01')]).map((x) => x.key)).toEqual(['a', 'c', 'b']); expect(chained([e('a', '2026-06-01', ['b']), e('b', '2026-06-02', ['a'])])).toHaveLength(2)
  })
  it('the address of the dates of the projects opens every one, closed, and each opens what there is to say of it', async () => {
    changeProjects(() => [{ id: 'p', name: 'Casa', discipline: '', created: '2026-12-01', updated: '2026-12-02', deliveries: [] }, { id: 'q', name: 'Nave', discipline: '', created: '2026-12-01', updated: '2026-12-02', deliveries: [] }] as never)
    seed({ title: 'Structure', due: '2099-06-10' }); saveWork(loadWork()!.map((i) => ({ ...i, projectId: 'p' }))); history.replaceState(null, '', '/workspace/work/projects'); await show(createElement(AllWork))
    await until(() => document.querySelectorAll('[data-band]').length === 2); expect(document.querySelectorAll('[data-bar]')).toHaveLength(0)
    await press(/^Open Casa$/); await until(() => document.querySelectorAll('[data-bar]').length === 1); await act(async () => { document.querySelector<HTMLElement>('[data-band=p] button[title=Casa]')!.click() }); await see('Nobody has said when it has to end'); act(() => changeProjects(() => []))
  })
  it('Shift and an arrow move a day, and what waits goes behind; it is undone at once', async () => {
    seed({ title: 'Structure', due: '2099-06-10' }, { title: 'Ducts', due: '2099-06-11' }); const [a, b] = entriesOf({ issues: [], work: loadWork()!, projects: [], extras: noExtras(), me: '' }).sort((x) => (x.title === 'Structure' ? -1 : 1))
    await sayWork('', 'Marta', b.key, { after: [a.key] }); history.replaceState(null, '', '/workspace/work?view=calendar&mine=0'); await show(createElement(AllWork)); const due = (t: string): string | undefined => loadWork()!.find((i) => i.title === t)!.due
    await until(() => !!document.querySelector('[data-bar]')); const bar = [...document.querySelectorAll<HTMLElement>('[data-bar]')].find((x) => /^Structure/.test(x.getAttribute('aria-label')!))!
    await act(async () => { bar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true })) }); await until(() => due('Structure') === '2099-06-11'); expect(due('Ducts')).toBe('2099-06-12')
    await press(/^Undo$/); await until(() => due('Structure') === '2099-06-10'); expect(due('Ducts')).toBe('2099-06-11')
  })
})

describe('the board', () => {
  it('a card goes to the next column with the keyboard, and keeps it', async () => {
    seed({ title: 'Stairs' }); history.replaceState(null, '', '/workspace/work?view=board&mine=0'); await show(createElement(AllWork)); await until(() => !!document.querySelector('[data-card]'))
    await act(async () => { document.querySelector<HTMLElement>('[data-card] [data-row]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true })) })
    await until(() => loadWork()![0].state === 'doing'); await until(() => !!document.activeElement?.closest('[data-col=doing]'))
  })
})

describe('people and projects', () => {
  it('by name, with links to the work itself, and without any mark', async () => {
    seed({ title: 'Stairs', assignees: ['Zoe'], due: '2020-01-01' }, { title: 'Roof', assignees: ['Ana'] }); history.replaceState(null, '', '/workspace/work/people'); await show(createElement(AllWork)); await until(() => /workspace\/team$/.test(location.pathname)); await show(createElement(TeamPage)); await until(() => document.querySelectorAll('[data-testid=work-people] li').length === 2)
    expect(page().indexOf('Ana')).toBeLessThan(page().indexOf('Zoe')); expect(page()).not.toMatch(/score|ranking|best|%/i)
    await press(/^Late 1$/); await act(async () => { [...document.querySelectorAll<HTMLElement>('[data-testid=work-people] button')].find((b) => /Stairs/.test(b.textContent!))!.click() }); await until(() => /workspace\/work$/.test(location.pathname)); expect(location.search).toContain('open=t-')
  })
  it('a task counts in Team, its message is copied and says what it is, and hours nobody knows are not free', async () => {
    let said = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { said = t } } })
    seed({ title: 'Ask for the plan', assignees: ['Luis'], due: '2099-01-01' }, { title: 'Order the doors', assignees: ['Luis'] }, { title: 'Mine', assignees: ['m1'] }); history.replaceState(null, '', '/workspace/team'); await show(createElement(TeamPage)); await until(() => document.querySelectorAll('[data-testid=work-people] > li').length === 2)
    expect(page()).not.toMatch(/Nobody has work/); expect(document.querySelectorAll('button[aria-label^="Write to them"]').length).toBe(1); await press(/^Write to them: Luis$/); await see('Message for Luis')
    expect(document.querySelector<HTMLTextAreaElement>('[data-testid=write-text]')!.value).toMatch(/^Hello, Luis:/)
    await act(async () => { [...document.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent === 'Copy the message')!.click() }); await until(() => !!said)
    expect(said).toMatch(/^Hello, Luis:/); expect(said).toContain('1. Ask for the plan'); expect(said).toContain('2. Order the doors'); expect(said).not.toContain('Mine'); expect(said).toMatch(/Marta Vidal$/); await see('Nothing has been sent')
    expect(document.querySelector('input[aria-label^="Hours a week"]')).toBeNull(); await press(/^See who has room for more$/); const box = document.querySelector<HTMLInputElement>('input[aria-label="Hours a week of Luis"]')!; await act(async () => { box.focus(); box.value = '20'; box.dispatchEvent(new FocusEvent('focusout', { bubbles: true })) }); await see('is not known: nobody said how long'); expect(page()).not.toMatch(/hours free/)
  })
})
