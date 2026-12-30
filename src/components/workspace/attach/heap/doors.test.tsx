// The doors of a project: its page, its area to drop and its button. A heap is
// taken once, whichever it is, and models alone go to the queue once too.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createProject } from '../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../../lib/workspace/projects/store'
import { ThemeProvider } from '../../../../theme'

vi.mock('../../../../lib/evidence/flag', () => ({ isSiteOn: () => true }))
const ran = vi.hoisted(() => vi.fn(async (_: { files?: Array<{ path: string }> }, __: string): Promise<void> => undefined))
vi.mock('./run', () => ({ bringHeap: ran }))
import { RoundContext } from '../../sections/round/on'
import { session } from '../../sections/round/session'
import ProjectPage from '../../sections/round/ProjectPage'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLElement, root: Root, P = ''
const take = vi.spyOn(session, 'take').mockImplementation(() => undefined)
const wait = async (): Promise<void> => { for (let i = 0; i < 4; i++) await act(async () => { await vi.dynamicImportSettled(); await new Promise((r) => setTimeout(r, 5)) }) }
beforeEach(async () => {
  localStorage.clear(); changeProjects((l) => { const [next, p] = createProject(l, { name: 'Casa', check: { kind: 'profile', id: 'quality' } }); P = p!.id; return next })
  history.replaceState(null, '', `/workspace/projects/${P}`); take.mockClear(); ran.mockClear()
  host = document.createElement('div'); host.id = 'workspace-main'; document.body.append(host); root = createRoot(host)
  act(() => root.render(<ThemeProvider><RoundContext.Provider value><ProjectPage project={loadProjects()[0]} onBack={() => undefined} /></RoundContext.Provider></ThemeProvider>)); await wait()
})
afterEach(() => { act(() => root.unmount()); host.remove() })
const drop = async (on: Element, ...names: string[]): Promise<void> => {
  const files = names.map((n) => new File(['x'], n)), e = new Event('drop', { bubbles: true, cancelable: true })
  Object.assign(e, { dataTransfer: { types: ['Files'], files, items: [] } }); act(() => { on.dispatchEvent(e) }); await wait()
}
const area = (): Element => document.querySelector('[data-testid=real-project] input[type=file]')!.parentElement!.querySelector('button')!

it('dropped on the page, or on its area, a heap is taken once', async () => {
  for (const on of [document.querySelector('[data-testid=real-project]')!, area()]) { ran.mockClear(); await drop(on, 'todo.zip'); expect(ran).toHaveBeenCalledTimes(1); expect(ran.mock.calls[0][1]).toBe(P) }
  expect(take).not.toHaveBeenCalled()
})
it('models alone go to the queue once, and to this project', async () => {
  for (const on of [document.querySelector('[data-testid=real-project]')!, area()]) { take.mockClear(); await drop(on, 'a.ifc', 'b.ifc'); expect(take).toHaveBeenCalledTimes(1); expect(take.mock.calls[0][0].map((f) => f.name)).toEqual(['a.ifc', 'b.ifc']); expect(take.mock.calls[0][1]).toEqual({ into: P }) }
  expect(ran).not.toHaveBeenCalled()
})
it('its choosers let a ZIP be chosen', () => { for (const i of document.querySelectorAll<HTMLInputElement>('[data-testid=real-project] input[type=file]')) expect(i.accept).toBe('.ifc,.zip') })
