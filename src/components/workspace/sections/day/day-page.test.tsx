import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The page with the made project of lib/workspace/memory: what a person reads on
// it, and that nothing of it can be changed. The records are given; how they
// are read from the disk has its own tests.
const has = vi.hoisted(() => ({ e: null as unknown, map: null as unknown, places: null as unknown, issues: null as unknown, blocked: false, log: null as unknown, snaps: new Map<string, unknown>() }))
vi.mock('../../../../lib/evidence/store', async (all) => ({ ...(await all<object>()), useEvidence: () => has.e, useMap: () => has.map, siteModelKept: async () => null }))
vi.mock('../../../../lib/evidence/rows', async (all) => ({ ...(await all<object>()), usePlaces: () => has.places }))
vi.mock('../../../../lib/workspace/issues/store', async (all) => ({ ...(await all<object>()), useIssues: () => has.issues, issuesBlocked: () => has.blocked }))
vi.mock('../../../../lib/workspace/decide/log', async (all) => ({ ...(await all<object>()), useLog: () => has.log }))
vi.mock('../../../../lib/workspace/round/store', async (all) => ({ ...(await all<object>()), getSnapshot: async (id: string) => has.snaps.get(id) ?? null }))
vi.mock('../../../covers/Cover', () => ({ default: () => null }))
vi.mock('../../../covers/WhatItDoes', () => ({ default: () => null }))

import { at, dayN, ISSUES, LOG, MAP, PAPERS, photo, PHOTOS, PROJECT, ROWS, said } from '../../../../lib/workspace/memory/made'
import type { Project } from '../../../../lib/workspace/projects/model'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'
import { RoundContext } from '../round/on'
import DayLink from './DayLink'
import DayPage from './DayPage'
import { dayAsked, isDayPath } from './path'

let box: HTMLDivElement, root: Root
const tz = process.env.TZ
const settle = async (): Promise<void> => { await act(async () => { await new Promise((r) => setTimeout(r, 80)) }) }
const show = async (on: string | null, project: Project = PROJECT): Promise<void> => { history.replaceState(null, '', `/workspace/projects/p/day${on === null ? '' : `?on=${on}`}`); await act(async () => root.render(<RoundContext.Provider value><DayPage key={on} project={project} /></RoundContext.Provider>)); await settle() }
const text = (id: string): string => document.querySelector(`[data-testid=${id}]`)?.textContent ?? ''
const button = (s: string): HTMLButtonElement => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === s || x.getAttribute('aria-label') === s); if (!b) throw new Error(`no button ${s}: ${document.body.textContent}`); return b }
const press = async (s: string): Promise<void> => { await act(async () => button(s).click()); await settle() }
const el = (id: number, g: string, storey: string): object => ({ expressId: id, globalId: g, ifcClass: 'IFCWALL', name: `Wall ${g}`, storey, typeName: null, attributes: {}, psets: {}, geo: null })
beforeEach(async () => {
  process.env.TZ = 'Europe/Lisbon'; vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(at(10, '12:00')) })
  Object.assign(has, { e: { proofs: PHOTOS, papers: PAPERS, notes: [], unread: 0, ok: true }, map: MAP, places: { rows: ROWS, unread: 0, ok: true }, issues: ISSUES, blocked: false, log: { lines: LOG, unread: 0, ok: true } })
  has.snaps.set('A-v2', { id: 'x', fileName: 'A.ifc', schema: 'IFC4', projectGid: null, capturedAt: 0, sourceBytes: 1, geometry: false, unreadable: 0, unit: 1, elements: [el(1, 'g1', 'Level 1'), el(2, 'g2', 'Level 1'), el(3, 'g3', 'Level 2'), el(4, 'g4', 'Level 2')] })
  box = document.body.appendChild(document.createElement('div')); root = createRoot(box)
})
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); process.env.TZ = tz })

describe('one day of a project', () => {
  it('without a day it opens on the last one with something, and says so', async () => {
    await show(null); expect(text('day-band')).toContain('Today, March 30'); expect(text('day-band')).toContain('The last day with something')
    has.issues = []; await show('x'); expect(text('day-band')).toContain('You are looking at: March 29'); expect(text('day-band')).toContain('The last day with something')
    await show('2030-01-01'); expect(text('day-band')).toContain('That day has not come yet'); expect(text('day-band')).toContain('March 29')
  })
  it('day 4: its photos, when they were brought, and the versions that counted', async () => {
    await show(dayN(4)); expect(text('day-band')).toContain('You are looking at: March 24')
    expect(document.querySelectorAll('[data-testid=day-photos] li')).toHaveLength(3); expect(text('day-brought')).toBe('Brought on March 27')
    expect(text('day-in-force')).toBe('That day the model was: Architecture v1 and Structure v1.')
    expect([...document.querySelectorAll('[data-testid=day-model]')].map((x) => x.textContent)).toEqual(['Architecturev1since March 21', 'Structurev1since March 21', expect.stringMatching(/none yet$/)])
    expect(text('day-notes')).toContain('1 photo with no date is not on any day.'); expect(text('day-notes')).toContain('1 has a date that has not come yet')
  })
  it('what was built, by floors, with the pieces when it is pressed', async () => {
    await show(dayN(4)); expect(text('day-done')).toContain('counted on v2'); const floor = [...document.querySelectorAll('[data-testid=day-done] button')].find((b) => b.textContent!.startsWith('Level 1'))!
    expect(floor.textContent).toContain('Built: 2'); await act(async () => (floor as HTMLButtonElement).click()); expect(text('day-done')).toContain('Built · March 22')
    // Two days later nobody had said yet that the third one was begun; on day 7, half done.
    expect(text('day-done')).not.toContain('Half done'); await show(dayN(7)); expect(text('day-done')).toContain('Half done: 1 of 2')
  })
  it('day 6: the version that was deleted is told, and it is the one that counted', async () => {
    await show(dayN(6)); expect([...document.querySelectorAll('[data-testid=day-model]')][1].textContent).toContain('then v2, deleted since'); expect(text('day-decisions')).toContain('1 accepted'); expect(text('day-decisions')).toContain('v2, deleted since')
    await press('1 open'); expect(text('day-state')).toContain('#2 Issue 2')
  })
  it('the arrows go to the days with something, and over what is turned off', async () => {
    await show(dayN(4)); await press('The day after with something: March 25'); expect(dayAsked()).toBe(dayN(5)); expect(text('day-band')).toContain('March 25')
    await press('The day before with something: March 24'); await press('Issues'); await press('Plans and documents'); await press('The day before with something: March 22'); expect(dayAsked()).toBe(dayN(2))
    expect(text('day-things')).toContain('1 more is turned off in the line.')
  })
  it('a day can be typed: half written it goes nowhere, and one that has not come does not either', async () => {
    await show(dayN(4)); const i = document.querySelector<HTMLInputElement>('input[type=date]')!, type = async (v: string): Promise<void> => { await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })) }) }
    await type('0002-03-22'); expect(i.value).toBe('0002-03-22'); expect(dayAsked()).toBe(dayN(4)); await type('2030-01-01'); expect(dayAsked()).toBe(dayN(4)); await type(dayN(2)); expect(dayAsked()).toBe(dayN(2)); expect(text('day-band')).toContain('March 22')
  })
  it('what happened cannot be changed: only the day is put, and a file is attached to it', async () => {
    for (const n of [0, 4, 6, 8, 10]) { await show(dayN(n)); expect([...document.querySelectorAll('input:not([data-testid=attach-input]),textarea,select,[contenteditable]')].map((x) => x.getAttribute('aria-label')), `${n}`).toEqual(['Go to a day']); expect(document.body.textContent!.replace('Or drop them here', '')).not.toMatch(/\b(Save|Delete|Add|Drop|Edit|Take back)\b/) }
  })
  it('a photo without a date, put on that day by hand, does not break the page', async () => {
    has.e = { proofs: [...PHOTOS, photo('wa', null, at(7, '10:00'), null, [said({ what: 'link', value: { to: 'day', id: dayN(4) } })])], papers: PAPERS, notes: [], unread: 0, ok: true }
    await show(dayN(4)); expect(text('day-band')).toContain('You are looking at: March 24'); expect(document.querySelectorAll('[aria-label^="Photo of"],[alt^="Photo of"],li button').length).toBeGreaterThan(3); expect(document.body.textContent).toMatch(/4 photos|Photos\D*4/)
  })
  it('what could not be read is said, and it is not "nothing"', async () => {
    Object.assign(has, { issues: [], blocked: true, e: { proofs: [], papers: [], notes: [], unread: 0, ok: false } }); await show(dayN(4))
    expect(document.body.textContent).toContain('Part of this could not be read in this browser'); expect(document.body.textContent).toContain('Not known: Photos, walks and scans, Plans and documents, and Issues.'); expect(text('day-things')).toContain('Of what could be read, nothing is of that day.')
  })
  it('only photos, only a model, and nothing at all', async () => {
    const empty = { ...PROJECT, deliveries: [] }, none = { places: { rows: [], unread: 0, ok: true }, issues: [], map: null, log: { lines: [], unread: 0, ok: true } }
    Object.assign(has, none, { e: { proofs: PHOTOS, papers: [], notes: [], unread: 0, ok: true } }); await show(dayN(4), empty); expect(document.querySelectorAll('[data-testid=day-photos] li')).toHaveLength(3); expect(document.querySelector('[data-testid=day-in-force]')).toBeNull(); expect(document.querySelector('[data-testid=day-model]')).toBeNull()
    has.e = { proofs: [], papers: [], notes: [], unread: 0, ok: true }; await show(null); expect(text('day-band')).toContain('March 29'); expect(text('day-notes')).toBe('')
    await show(null, empty); expect(document.querySelector('[data-testid=day-band]')).toBeNull(); expect(document.body.textContent).toContain('Nothing here has a day yet'); expect(button('Photos and plans')).toBeTruthy()
  })
  it('two photos that somebody linked go one over the other; one that nobody did, does not', async () => {
    const a = photo('a', `${dayN(1)}T10:00:00`, at(1, '10:00'), 'Level 1'), b = photo('b', `${dayN(6)}T10:00:00`, at(6, '10:00'), 'Level 1', [said({ what: 'link', value: { to: 'proof', id: 'a' }, from: 'person' })]), c = photo('c', `${dayN(6)}T11:00:00`, at(6, '11:00'), 'Level 1')
    has.e = { proofs: [a, b, c], papers: [], notes: [], unread: 0, ok: true }; await show(dayN(6)); const open = async (k: number): Promise<void> => { await act(async () => document.querySelectorAll<HTMLButtonElement>('[data-testid=day-photos] li button')[k].click()); await settle() }
    await open(1); expect(document.querySelector('[role=dialog]')!.textContent).not.toContain('The same place'); await press('Close')
    await open(0); await press('March 21'); expect(text('day-pair')).toContain('Somebody linked these two photos'); expect(document.querySelector('[data-testid=day-pair] input[type=range]')).toBeTruthy()
  })
})

describe('the address and the entries', () => {
  it('is only with the switch on', async () => {
    const seen = async (round: boolean): Promise<string> => { await act(async () => root.render(<RoundContext.Provider value={round}><DayLink projectId="p" className="x" /></RoundContext.Provider>)); return box.textContent! }
    history.replaceState(null, '', '/workspace/projects/p?site=1'); expect(await seen(true)).toBe('See another day'); expect(isDayPath('/workspace/projects/p/day')).toBe(true); expect(await seen(false)).toBe('')
    history.replaceState(null, '', '/workspace/projects/p?site=0'); expect(await seen(true)).toBe(''); expect(isDayPath('/workspace/projects/p/day')).toBe(false)
  })
  it('a day that is not in the calendar is not a day', () => { for (const x of ['2026-02-30', '2026-13-01', 'today', '']) expect(dayAsked(`?on=${x}`), x).toBeNull(); expect(dayAsked('?on=2028-02-29')).toBe('2028-02-29') })
})
