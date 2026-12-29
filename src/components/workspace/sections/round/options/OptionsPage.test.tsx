// The page to decide with the real screens and what is kept in this browser, but
// for what reads models. What it must never do is say a zero that nobody measured,
// or that one of them is the good one.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, Fragment, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ThemeProvider } from '../../../../../theme'
import { HOUSE } from '../../../../../lib/workspace/round/options-truth'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { changeProjects } from '../../../../../lib/workspace/projects/store'
import { clearDbs, installBrowser } from '../../../../../lib/workspace/round/test-kit'
import { RoundContext } from '../on'
import OptionsPage from './OptionsPage'

const round = { at: 'x', items: [], counts: { new: 2, same: 5, fixed: 1, gone: 1, unknown: 0 }, model: { failure: 'no-file', detail: 'this', byKind: {}, changes: [], elements: { before: 0, after: 0 }, notCompared: {} } }
const { against } = vi.hoisted(() => ({ against: vi.fn() }))
vi.mock('../choosing', async (orig) => ({ ...(await orig<object>()), against }))
vi.mock('../../../../covers/Cover', () => ({ default: () => null }))
let box: HTMLElement, root: Root
const show = async (p: Project, path = '/workspace/projects/p/options/-', Twice = Fragment): Promise<string> => {
  history.replaceState(null, '', path); changeProjects(() => [p])
  await act(async () => { root.render(<Twice><ThemeProvider><RoundContext.Provider value><OptionsPage key={path} project={p} /></RoundContext.Provider></ThemeProvider></Twice>) })
  await act(async () => { await vi.dynamicImportSettled() }); for (let k = 0; k < 5; k++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
  return box.textContent ?? ''
}
beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); against.mockReset().mockResolvedValue(round); box = document.body.appendChild(document.createElement('div')); root = createRoot(box); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, scrollTo: () => undefined }) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); localStorage.clear() })

it('the current one first, then the option that waits: the ones that were decided are not there', async () => {
  const t = await show(HOUSE)
  expect([...box.querySelectorAll('article')].map((a) => a.getAttribute('aria-label'))).toEqual(['v3', 'Option A']); expect(t).toContain('«patio»'); expect(t).toContain('made from v1')
  expect(against).toHaveBeenCalledTimes(1); expect(against.mock.calls[0].slice(0, 3)).toEqual(['p', 'a2', 'v3'])
})
it('what could not be measured says why, and there is no zero for it', async () => {
  await show(HOUSE); const row = (id: string): string => box.querySelector(`[data-testid="solution-option"] [data-row="${id}"]`)!.textContent!
  expect(row('problems')).toContain('2 that v3 does not have'); expect(row('problems')).toContain('2 of v3 are not in it')
  for (const id of ['pieces', 'amounts']) { expect(row(id)).toContain('the model of A2 is not in this browser'); expect(row(id)).not.toMatch(/\b0\b/) }
  expect(row('cost')).toContain('there are no prices'); expect(row('clashes')).toContain('no other discipline')
})
it('nobody says which one is better: all the buttons that decide are the same', async () => {
  await show(HOUSE); const b = [...box.querySelectorAll('article')].map((a) => [...a.querySelectorAll('button')].slice(-1)[0])
  expect(b.map((x) => x.textContent)).toEqual(['We keep the current one', 'This is the one']); expect(b[0].className).toBe(b[1].className)
})
it('it could not be compared: it says so and can be tried again', async () => { against.mockRejectedValue(new Error('x')); expect(await show({ ...HOUSE, id: 'q' }, '/workspace/projects/q/options/-')).toContain('It could not be compared.') })
it('with nothing to decide it says what was decided, and who', async () => {
  const t = await show({ ...HOUSE, deliveries: HOUSE.deliveries.filter((d) => d.stream !== '~oA') })
  expect(t).toContain('Nothing is waiting for a decision here'); expect(t).toContain('Option C «two storeys» · it is v3'); expect(t).toContain('Put away by Ana'); expect(box.querySelector('article')).toBeNull()
})
it('the problems that all of them have are said once, and not again in each column', async () => {
  const same = { state: 'same', rule: 'R', el: { g: 'w' }, m: '', q: '' }; against.mockResolvedValue({ ...round, items: [same], counts: { ...round.counts, same: 1 }, model: { ...round.model, failure: null } })
  const t = await show({ ...HOUSE, id: 'once' }, '/workspace/projects/once/options/-'); expect(t).toContain('1 problem is in all of them'); expect(t).not.toContain('that v3 has too'); expect(t).toContain('2 that v3 does not have')
})
it('who draws it is not guessed: with nobody named, it says so', async () => { const p = { ...HOUSE, id: 'nobody', lines: HOUSE.lines!.map(({ who: _, ...l }) => l) } as Project; expect(await show(p, '/workspace/projects/nobody/options/-')).toContain('Nobody has said who draws it') })
it('the window to choose starts at what will happen, and not at its first field', async () => {
  // Effects that run again give the focus back to the window: it has to end at the top all the same.
  let seen: Element | null = null; Element.prototype.scrollIntoView = function (this: Element) { seen = this }
  await show({ ...HOUSE, id: 'top', deliveries: HOUSE.deliveries.map((d) => ({ ...d, checkKey: 'profile:quality' })) }, '/workspace/projects/top/options/-', StrictMode as typeof Fragment); await act(async () => { [...box.querySelectorAll('button')].filter((b) => b.textContent === 'This is the one').pop()!.click() }); await act(async () => { await vi.dynamicImportSettled() }); for (let k = 0; k < 6; k++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
  const top = document.activeElement as HTMLElement; expect(top.dataset.testid).toBe('choose-top'); expect(seen).toBe(top); expect(top.textContent).toMatch(/^What will happen/)
})
it('a link says one of its versions, and the address is left as the one of the page', async () => { await show(HOUSE, '/workspace/projects/p/options/of/a1'); expect(location.pathname).toBe('/workspace/projects/p/options/-'); expect(box.querySelectorAll('article')).toHaveLength(2) })
it('from an old copy that does not say where the option comes from: it says that it is not known, and it can be decided all the same', async () => {
  const { lines: _, ...old } = HOUSE, t = await show({ ...old, id: 'old', deliveries: HOUSE.deliveries.filter((d) => d.stream !== '~oB' && d.stream !== '~oC') } as Project, '/workspace/projects/old/options/-')
  expect(t.toLowerCase()).toContain('it is not known which version it was made from'); expect(t).toContain('Nobody has said what it tries.'); expect(t).toContain('This is the one')
})
it('building 2 taken for an option: it is not compared piece by piece, and it says why', async () => {
  against.mockResolvedValue({ ...round, model: { ...round.model, failure: 'other-model', detail: undefined } }); await show({ ...HOUSE, id: 'two' }, '/workspace/projects/two/options/-')
  expect(box.querySelector('[data-testid="solution-option"] [data-row="pieces"]')!.textContent).toContain('it does not look like the same building as v3')
})
it('with more than three it shows the last three, and lets others be seen', async () => {
  const extra = ['D', 'E', 'F'].map((x, i) => ({ ...HOUSE.deliveries[6], id: x, label: `${x}1`, stream: `~o${x}`, at: `2026-12-1${i}T10:00:00.000Z` }))
  await show({ ...HOUSE, id: 'many', deliveries: [...HOUSE.deliveries, ...extra] }, '/workspace/projects/many/options/-')
  expect(box.querySelectorAll('article')).toHaveLength(4); expect(box.querySelectorAll('fieldset input')).toHaveLength(4)
})
