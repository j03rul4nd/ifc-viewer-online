// @vitest-environment jsdom
// Who only looks in a project: their week and what is built are read, and nothing
// that would stay in their computer alone can be pressed or written.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../../../lib/workspace/round/test-kit'
import { book } from '../../../lib/workspace/hours/book'
import { createProject, type Project } from '../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../lib/workspace/projects/store'
import { today } from '../../../lib/workspace/work/work-all'

const on = vi.hoisted(() => ({ may: true }))
vi.mock('../../../lib/workspace/live/together', async (real) => ({ ...(await real<object>()), mayChange: () => on.may, mayRaise: () => true, maySay: () => true }))
vi.mock('../../../lib/workspace/share/number', async (real) => ({ ...(await real<object>()), inCompany: () => true }))
vi.mock('../sections/round/on', () => ({ useRoundOn: () => true }))
vi.mock('../../../lib/workspace/issues/store', async (real) => ({ ...(await real<object>()), useIssues: () => [] }))
vi.mock('../../../lib/workspace/round/prepare', () => ({ modelOf: async (d: { id: string }) => ({ snapshot: { id: d.id, elements: [{ expressId: 1, globalId: 'g1', ifcClass: 'IfcWall', name: 'Wall 1', storey: 'Hall' }] } }) }))
vi.mock('../../../lib/workspace/round-built/check', () => ({ builtIn: async () => null }))
vi.mock('../../../lib/site/site-copy', () => ({ progressKept: async () => [] }))
vi.mock('../sections/site/ZonePick', () => ({ default: () => null }))
vi.mock('../sections/round/review/files', () => ({ useFiles: () => [] }))
vi.mock('../sections/round/review/ReviewViewer', () => ({ default: () => null }))
const { default: Week } = await import('./Week'), { useAll } = await import('../sections/all-work/data'), { useHours } = await import('./data'), { default: DonePage } = await import('../sections/site/DonePage')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root, box: HTMLElement, p = ''
const AT = { totals: false, who: '', day: '', thing: '', span: 'week' as const, from: '', to: '', by: 'person' as const }
const WeekOf = (): React.ReactNode => { const all = useAll(), hours = useHours(all); return createElement(Week, { all, hours, at: AT, go: () => undefined }) }
const draw = async (e: React.ReactNode, f: () => unknown): Promise<void> => { box = document.body.appendChild(document.createElement('div')); root = createRoot(box); await act(async () => root.render(e)); for (let n = 0; n < 200 && !f(); n++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) }); expect(!!f()).toBe(true) }
const $ = (s: string): HTMLElement | null => box.querySelector<HTMLElement>(s), says = (t: RegExp): HTMLButtonElement | undefined => [...box.querySelectorAll('button')].find((b) => t.test((b.textContent ?? '').trim()))
beforeEach(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear(); localStorage.setItem('ifc:workspace-person', 'Nil Roca')
  vi.stubGlobal('matchMedia', (media: string) => ({ matches: true, media, addEventListener: () => undefined, removeEventListener: () => undefined }))
  vi.stubGlobal('ResizeObserver', class { observe(): void { /* no size here */ } disconnect(): void { /* nor here */ } })
  changeProjects(() => []); changeProjects((l) => createProject(l, { name: 'Norte', client: '', discipline: '', check: { kind: 'health' } } as never)[0]); p = loadProjects()[0].id
})
afterEach(() => { act(() => root.unmount()); box.remove(); vi.unstubAllGlobals() })

it.each([[true], [false]])('hours, when they can change it: %s', async (may) => {
  on.may = may
  const put = (hours: number, by: string): Promise<unknown> => book('Nil Roca', by, [{ day: today(), project: p, thing: '', hours }], { projects: [p], today: today() })
  await put(6, 'Nil Roca'); await put(3, 'Dolors Pla')
  await draw(createElement(WeekOf), () => $('[data-cell]') && $('[data-testid=hours-by-others]')?.textContent)
  const cells = [...box.querySelectorAll<HTMLInputElement>('[data-cell]')], now = cells.find((x) => x.value === '3')!
  expect(now.disabled).toBe(!may); expect(cells.every((x) => x.disabled)).toBe(!may)
  expect(!!$('[data-testid=look-only]')).toBe(!may)
  // What there was before somebody else changed it is on the page of whoever had put it.
  expect($('[data-testid=hours-by-others]')!.textContent).toMatch(/3 h.*6 h.*Dolors Pla/)
})
it.each([[true], [false]])('what is built, when they can change it: %s', async (may) => {
  on.may = may
  const project = { id: p, name: 'Norte', discipline: 'A', created: '2026-12-01', updated: '2026-12-02', deliveries: [{ id: 'a1', label: 'v1', at: '2026-12-01T10:00:00Z', fileName: 'a.ifc' }] } as unknown as Project
  await draw(createElement(DonePage, { project }), () => $('[data-testid=done-floor] input'))
  await act(async () => { $('[data-testid=done-floor] input')!.click() })
  expect(!!says(/^Half done$/)).toBe(may); expect(!!says(/^Built$/)).toBe(may); expect(!!says(/^Choose nothing$/)).toBe(true); expect(!!$('[data-testid=look-only]')).toBe(!may)
})
