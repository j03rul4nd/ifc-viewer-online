// @vitest-environment jsdom
// The menu, from a page inside of the same section, goes to the first one of it.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../../theme'
import { createProject } from '../../lib/workspace/projects/model'
import { changeProjects } from '../../lib/workspace/projects/store'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
vi.mock('../../lib/workspace/round/flag', () => ({ isRoundOn: () => true }))
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} })) as unknown as typeof window.matchMedia
Element.prototype.scrollIntoView ??= () => {}
const { default: WorkspacePreview } = await import('./WorkspacePreview')
let box: HTMLElement, root: Root
beforeEach(() => { localStorage.clear(); box = document.createElement('div'); document.body.append(box); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove() })
const until = async (ok: () => boolean): Promise<void> => { for (let i = 0; i < 100 && !ok(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 50)) }) }

it('from inside a project, Projects is the list', async () => {
  let id = ''; changeProjects((l) => { const [next, p] = createProject(l, { name: 'Library', client: '', discipline: '', check: { kind: 'health' } } as unknown as Parameters<typeof createProject>[1]); id = (p as { id?: string })?.id ?? next[0].id; return next })
  history.replaceState(null, '', `/workspace/projects/${id}`)
  await act(async () => { root.render(<ThemeProvider><WorkspacePreview onNavigateHome={() => {}} /></ThemeProvider>) })
  const h1 = (): string => box.querySelector('main h1')?.textContent ?? ''
  await until(() => h1() === 'Library'); expect(h1()).toBe('Library')
  const menu = [...box.querySelectorAll<HTMLElement>('nav button, nav a, aside button, aside a')].find((b) => b.textContent === 'Projects')!
  await act(async () => { menu.click() }); await until(() => h1() === 'Projects')
  expect([location.pathname, h1()]).toEqual(['/workspace/projects', 'Projects'])
  await act(async () => { history.replaceState(null, '', `/workspace/projects/${id}`); dispatchEvent(new PopStateEvent('popstate')) }); await until(() => h1() === 'Library'); expect(h1()).toBe('Library')
})
