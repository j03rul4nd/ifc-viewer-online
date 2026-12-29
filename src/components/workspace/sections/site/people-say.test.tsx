// @vitest-environment jsdom
import { createElement } from 'react'
import { act } from 'react-dom/test-utils'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const has = vi.hoisted(() => ({ of: new Map<string, unknown>(), away: [] as unknown[] }))
vi.mock('../../../../lib/workspace/round-built/check', async (all) => ({ ...(await all<object>()), builtIn: async () => ({ of: has.of, away: has.away }) }))
import type { Compared } from './Built'
import PeopleSay from './PeopleSay'

let box: HTMLDivElement, root: Root
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove(); vi.unstubAllGlobals() })
const project = { id: 'p', deliveries: [{ id: 'v1' }] } as never, scan = (g: string, unsure = false): Compared => ({ o: { id: 's', name: 'Casa.e57', at: '2026-12-22T10:00:00Z' }, unsure, model: true, list: [{ g }], more: [], was: null }) as unknown as Compared
const said = async (state: string, scans: Compared[]): Promise<string> => { has.of = new Map([['w', { state, since: { day: '2026-12-09', by: 'Diego' } }]]); await act(async () => { root.render(createElement(PeopleSay, { key: Math.random(), project, d: 'v1', g: 'w', scans, lang: 'en' })); await new Promise((r) => setTimeout(r, 20)) }); return box.textContent! }

it('what somebody said of the wall, and that a scan finds the opposite', async () => {
  expect(await said('none', [scan('w')])).toMatch(/^Diego said that on .*9.* it was not built\. But the scan Casa\.e57, of .*22.*, finds it standing/)
  // Nobody knows where a scan with two points is, and one that does not see the wall says nothing of it.
  for (const l of [[scan('w', true)], [scan('other')], []]) expect(await said('none', l)).not.toContain('standing')
  expect(await said('done', [scan('w')])).toMatch(/it was built\.$/)
  has.of = new Map(); await act(async () => { root.render(createElement(PeopleSay, { key: 'z', project, d: 'v1', g: 'w', scans: [], lang: 'en' })); await new Promise((r) => setTimeout(r, 20)) }); expect(box.textContent).toBe('')
})
it('beside the list of the scan: what somebody denied and stands, and what was built and is not drawn any more', async () => {
  const { SaidAgainst } = await import('./PeopleSay')
  has.of = new Map([['w', { state: 'none', since: { day: '2026-12-11', by: 'Pilar' } }], ['ok', { state: 'done', since: { day: '2026-12-09', by: 'Omar' } }], ['t', { state: 'done', since: { day: '2026-12-03', by: 'Omar' } }]])
  const plan = { storey: { name: 'L1' }, elements: [{ g: 'w', n: 'Kitchen wall', c: 'IFCWALL', d: 'v1' }, { g: 'ok', n: 'East wall', c: 'IFCWALL', d: 'v1' }] } as never
  const show = async (s: Compared[]): Promise<string> => { await act(async () => { root.render(createElement(SaidAgainst, { key: Math.random(), project, list: s, plan, lang: 'en', onSee: () => undefined })); await new Promise((r) => setTimeout(r, 20)) }); return box.textContent! }
  const both = { ...scan('w'), list: [{ g: 'w' }, { g: 'ok' }], more: [{ x: 0, y: 0, long: 2 }] } as unknown as Compared; has.away = [{ g: 't', ids: ['t'], n: 'Storage wall', c: 'IFCWALL', floor: 'L1' }, { g: 'u', ids: ['u'], n: 'Upstairs', c: 'IFCWALL', floor: 'L2' }]
  const text = await show([both]); expect(text).toMatch(/^It stands, though somebody said that it is not built: Kitchen wall \(Pilar, .*11.*\)/); expect(text).toContain('Storage wall (Omar)'); expect(text).not.toMatch(/East|Upstairs/)
  expect(await show([{ ...both, more: [] } as never])).not.toContain('Storage'); expect(await show([scan('w', true)])).toBe('')
})
