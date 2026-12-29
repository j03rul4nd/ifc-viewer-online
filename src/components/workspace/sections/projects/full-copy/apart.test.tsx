// The window after a copy came in, when each one had decided: both decisions are
// read whole, and one button makes the other one stand. If it cannot, it says why.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ThemeProvider } from '../../../../../theme'
import { HOUSE } from '../../../../../lib/workspace/round/options-truth'
import { decidedApart } from '../../../../../lib/workspace/projects/decided'
import { endLine } from '../../../../../lib/workspace/projects/lines'
import { mergeLines } from '../../../../../lib/workspace/projects/lines-join'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { changeProjects } from '../../../../../lib/workspace/projects/store'
import Changed from './Changed'

const { standAgain, fileHere } = vi.hoisted(() => ({ standAgain: vi.fn(), fileHere: vi.fn() }))
vi.mock('../../round/options/stand', () => ({ standAgain, fileHere }))
let box: HTMLElement, root: Root
const at = (h: number): string => `2026-12-27T${String(h).padStart(2, '0')}:14:00.000Z`
const START = { ...HOUSE, lines: HOUSE.lines!.map(({ end: _, ...l }) => l), deliveries: HOUSE.deliveries.filter((d) => d.id !== 'v3') } as Project
const kept = (by: string, h: number, why: string): Project => ['~oA', '~oB', '~oC'].reduce((l, s) => endLine(l, 'p', s, { what: 'kept', at: at(h), by, why, there: { file: 'f.ifc', current: { id: 'v2', label: 'v2' } } } as never), [START] as Project[])[0]
const press = async (name: string): Promise<void> => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === name); expect(b, name).toBeTruthy(); await act(async () => b!.click()) }
beforeEach(() => { localStorage.clear(); localStorage.setItem('ifc:workspace-person', 'Clara'); standAgain.mockReset(); fileHere.mockReset().mockResolvedValue(true); box = document.body.appendChild(document.createElement('div')); root = createRoot(box); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); document.body.innerHTML = '' })
const show = async (): Promise<string> => {
  const mine = kept('Ana', 9, 'the client wants it'), both = { ...mine, lines: mergeLines(mine.lines, kept('Berta', 11, 'cheaper').lines) } as Project, apart = decidedApart([mine], [both]); expect(apart).toHaveLength(1)
  changeProjects(() => [both]); await act(async () => { root.render(<ThemeProvider><Changed list={[]} aside={{ unkept: [], renumbered: [], apart } as never} onClose={() => undefined} /></ThemeProvider>) }); return document.querySelector('[data-testid=copy-apart]')!.textContent!
}
it('says both, whole, and which one stands; and the button makes a decision of now, signed', async () => {
  await show(); const [stands, other] = ['apart-stands', 'apart-other'].map((x) => document.querySelector(`[data-testid=${x}]`)!.textContent!)
  expect(stands).toMatch(/^It stands.*v2 stays as the current one.*Option A «patio» was put away.*Berta.*«cheaper»/); expect(other).toMatch(/^It was replaced.*Ana.*«the client wants it»/)
  standAgain.mockResolvedValue({ ok: true }); await press('Make this one stand'); expect(standAgain.mock.calls[0].slice(0, 4)).toMatchObject(['p', '', { by: 'Ana', why: 'the client wants it' }, 'Clara'])
  expect(document.querySelector('[data-testid=copy-apart]')!.textContent).toContain('The other one stands now, signed by Clara')
})
it('without the file it says so, and does not pretend', async () => {
  await show(); standAgain.mockResolvedValue({ ok: false, no: 'no-file', half: false }); await press('Make this one stand')
  expect(document.querySelector('[data-testid=copy-apart] [role=alert]')!.textContent).toMatch(/file/); expect(document.querySelector('[data-testid=copy-apart]')!.textContent).not.toContain('stands now')
})
