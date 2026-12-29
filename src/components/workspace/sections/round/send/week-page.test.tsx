import { act, Suspense } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// What a person reads and changes in the paper of some days, with the made
// project of lib/workspace/memory. What each number has to be is in week.test.ts.
const has = vi.hoisted(() => ({ e: null as unknown, issues: null as unknown, snaps: new Map<string, unknown>() }))
vi.mock('../../../../../lib/evidence/store', async (all) => ({ ...(await all<object>()), useEvidence: () => has.e, useMap: () => null, siteModelKept: async () => null, fileOf: async () => null }))
vi.mock('../../../../../lib/evidence/flag', async (all) => ({ ...(await all<object>()), isSiteOn: () => true }))
vi.mock('../../../../../lib/evidence/rows', async (all) => { const { ROWS } = await vi.importActual<typeof import('../../../../../lib/workspace/memory/made')>('../../../../../lib/workspace/memory/made'), places = { rows: ROWS, unread: 0, ok: true }; return { ...(await all<object>()), usePlaces: () => places } })
vi.mock('../../../../../lib/workspace/issues/store', async (all) => ({ ...(await all<object>()), useIssues: () => has.issues, issuesBlocked: () => false }))
vi.mock('../../../../../lib/workspace/decide/log', async (all) => { const log = { lines: [], unread: 0, ok: true }; return { ...(await all<object>()), useLog: () => log } })
vi.mock('../../../../../lib/workspace/round/store', async (all) => ({ ...(await all<object>()), getSnapshot: async (id: string) => has.snaps.get(id) ?? null }))

import { at, dayN, ISSUES, PAPERS, photo, PHOTOS, PROJECT, said } from '../../../../../lib/workspace/memory/made'
import { clearDbs, installBrowser } from '../../../../../lib/workspace/round/test-kit'
import { RoundContext } from '../on'
import { draft, keepDraft } from '../../../../../lib/workspace/keep/draft'
import ClientReport from './ProjectMinutes'
import { lastSeven, periodAsked, reportPath } from './period'

let box: HTMLDivElement, root: Root
const tz = process.env.TZ
const settle = async (): Promise<void> => { await act(async () => { await new Promise((r) => setTimeout(r, 120)) }) }
const show = async (search: string): Promise<void> => { history.replaceState(null, '', `/workspace/projects/p?tab=minutes${search}`); await act(async () => root.render(<RoundContext.Provider value><Suspense fallback={null}><ClientReport project={PROJECT} /></Suspense></RoundContext.Provider>)); for (let k = 0; k < 200 && !document.querySelector('[data-testid=week-paper]'); k++) await settle() }
const again = async (): Promise<void> => { const s = location.search.replace('?tab=minutes', ''); await act(async () => root.unmount()); root = createRoot(box); await show(s) }
const paper = (): string => document.querySelector('[data-testid=week-paper]')?.textContent ?? ''
const button = (s: string): HTMLButtonElement => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === s || x.getAttribute('aria-label') === s); if (!b) throw new Error(`no button ${s}`); return b }
const press = async (s: string): Promise<void> => { await act(async () => button(s).click()); await settle() }
const type = async (label: string, v: string, leave = true): Promise<void> => { const a = document.querySelector<HTMLTextAreaElement>(`textarea[aria-label="${label}"]`)!; await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(a, v); a.dispatchEvent(new Event('input', { bubbles: true })); if (leave) a.blur() }); await settle() }
const el = (id: number, g: string, storey: string): object => ({ expressId: id, globalId: g, ifcClass: 'IFCWALL', name: `Wall ${g}`, storey, typeName: null, attributes: {}, psets: {}, geo: null })
const KEY = `week:${PROJECT.id}|${dayN(3)}|${dayN(9)}|en`
const WEEK = `&from=${dayN(3)}&to=${dayN(9)}`

beforeEach(async () => {
  process.env.TZ = 'Europe/Lisbon'; vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); localStorage.clear()
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(at(10, '12:00')) })
  Object.assign(has, { e: { proofs: PHOTOS, papers: PAPERS, notes: [], unread: 0, ok: true }, issues: ISSUES })
  has.snaps.set('A-v2', { id: 'x', fileName: 'A.ifc', schema: 'IFC4', projectGid: null, capturedAt: 0, sourceBytes: 1, geometry: false, unreadable: 0, unit: 1, elements: [el(1, 'g1', 'Level 1'), el(2, 'g2', 'Level 1'), el(3, 'g3', 'Level 2'), el(4, 'g4', 'Level 2')] })
  box = document.body.appendChild(document.createElement('div')); root = createRoot(box)
})
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); process.env.TZ = tz; sessionStorage.clear() })

describe('the paper of some days', () => {
  it('is written already, and says of which days', async () => {
    await show(WEEK); const t = paper()
    expect(t).toContain('From March 23 to March 29'); expect(t).toContain('1 piece is half done: Wall g3.'); expect(t).toContain('Versions that arrived'); expect(t).toContain('2 issues are open at the end of these days.')
  })
  it('one sentence is changed, and it is there after a reload; what is new is said and does not write over it', async () => {
    await show(WEEK); await press('1 piece is half done: Wall g3.'); await type('This sentence', 'The wall of the toilet is half way.')
    expect(paper()).toContain('The wall of the toilet'); await again(); expect(paper()).toContain('The wall of the toilet'); expect(paper()).not.toContain('was begun')
    await press('2 issues are open at the end of these days.'); await type('This sentence', 'Two things are open.')
    has.issues = ISSUES.slice(1); await again(); expect(paper()).toContain('Two things are open.'); expect(paper()).toContain('It would say now: “1 issue is open at the end of these days.”')
    await press('Use that one'); expect(paper()).not.toContain('Two things')
  })
  it('what is half typed is there after a reload, and what another tab writes is not written over', async () => {
    await show(WEEK); await press('1 piece is half done: Wall g3.'); await type('This sentence', 'The wall of the', false); await again()
    expect(document.querySelector<HTMLTextAreaElement>('textarea[aria-label="This sentence"]')?.value).toBe('The wall of the'); expect(paper()).not.toContain('Half way')
    keepDraft(KEY, { ...draft<object>(KEY), first: 'From the other tab' })
    await act(async () => { dispatchEvent(new StorageEvent('storage', { key: `ifc:workspace-draft:${KEY}` })) }); expect(document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Something of yours to begin with"]')?.value).toBe('From the other tab')
  })
  it('a sentence of somebody whose fact is gone is not lost: it can go at the beginning', async () => {
    await show(WEEK); await press('1 piece is half done: Wall g3.'); await type('This sentence', 'Half way.')
    const kept = draft<{ edits: Record<string, unknown> }>(KEY)!; keepDraft(KEY, { ...kept, edits: { 'built:gone': kept.edits['built:part'] } }); await again()
    expect(document.querySelector('[data-testid=week-orphans]')?.textContent).toContain('Half way.'); await press('Put it at the beginning')
    expect(document.querySelector('[data-testid=week-orphans]')).toBeNull(); expect(document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Something of yours to begin with"]')?.value).toBe('Half way.')
  })
  it('Escape leaves it as it was, and an empty one is taken off', async () => {
    await show(WEEK); await press('1 piece is half done: Wall g3.')
    await act(async () => { document.querySelector('textarea[aria-label="This sentence"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) }); expect(paper()).toContain('1 piece is half')
    await press('1 piece is half done: Wall g3.'); await type('This sentence', ' '); expect(paper()).not.toContain('1 piece is half'); expect(document.body.textContent).toContain('1 thing is taken off')
  })
  it('a whole part is taken off, and comes back', async () => {
    await show(WEEK); await press('Take off this part: Versions that arrived'); expect(paper()).not.toContain('Versions that arrived'); expect(paper()).not.toContain('Structure'); expect(paper()).toContain('What was built'); expect(paper()).toContain('Issues')
    await press('Put all of them back'); expect(paper()).toContain('Versions that arrived'); expect(localStorage.length === 0 || !Object.keys(localStorage).some((k) => k.includes('week:'))).toBe(true)
  })
  it('a photo is taken off, and with none left nothing speaks of photos', async () => {
    has.e = { proofs: [photo('one', `${dayN(8)}T10:00:00`, at(8, '11:00'), 'Level 1', [said({ what: 'note', value: 'The new wall', from: 'person' })])], papers: [], notes: [], unread: 0, ok: true }
    await show(WEEK); expect(document.querySelectorAll('[data-testid=week-shot]')).toHaveLength(1); expect(paper()).toContain('people can be recognised'); await press('Take off this photo'); expect(paper()).not.toContain('people can be recognised'); expect(document.body.textContent).toContain('Photo of March 28')
  })
  it('the copied text is the one that is on the screen', async () => {
    const wrote = vi.fn(async (_: string) => undefined); vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText: wrote } }))
    await show(WEEK); await press('1 piece is half done: Wall g3.'); await type('This sentence', 'Half way.'); await type('Something of yours to begin with', 'Good week.', false); await press('Take off this part: Issues'); await press('Copy text')
    const t = wrote.mock.calls[0][0]; expect(t).toContain('Good week.'); expect(t).toContain('Half way.'); expect(t).not.toContain('ISSUES'); expect(t).toContain('WHAT WAITS FOR SOMEBODY')
  })
  it('an end before the beginning: the days that are looked at are others, and it is said', async () => {
    await show(WEEK); const to = document.querySelectorAll<HTMLInputElement>('input[type=date]')[1]
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(to, dayN(2)); to.dispatchEvent(new Event('input', { bubbles: true })) }); await settle()
    expect(location.search).toContain(`from=${dayN(-4)}&to=${dayN(2)}`); expect(document.querySelector('[data-testid=week-slid]')!.textContent).toMatch(/^It ended before it began, so it now begins on /)
    await press('The days after'); expect(document.querySelector('[data-testid=week-slid]')).toBeNull()
  })
  it('the week before is one press away', async () => { await show(WEEK); await press('The days before'); expect(location.search).toContain(`from=${dayN(-4)}&to=${dayN(2)}`) })
})

it('two days that are not in order are not two days', () => { expect(periodAsked(`?from=${dayN(5)}&to=${dayN(2)}`)).toBeNull(); expect(periodAsked('?from=2026-02-31&to=2026-03-03')).toBeNull(); expect(reportPath('p', lastSeven('2026-03-08'))).toBe('projects/p?tab=minutes&from=2026-03-02&to=2026-03-08') })
