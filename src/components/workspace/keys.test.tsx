// The keyboard in what every screen uses: the tabs, and the dialog of a new project.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { loadProjects } from '../../lib/workspace/projects/store'
import { ThemeProvider } from '../../theme'
import { NewProject } from './sections/projects/RealProjects'
import { RoundContext } from './sections/round/on'
import { Tabs } from './ui'

let at: HTMLElement, root: Root
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; localStorage.clear(); at = document.createElement('div'); document.body.append(at); root = createRoot(at) })
afterEach(() => { act(() => root.unmount()); at.remove() })
const show = (x: JSX.Element, round = true): void => act(() => root.render(<ThemeProvider><RoundContext.Provider value={round}>{x}</RoundContext.Provider></ThemeProvider>))
const key = (k: string): void => act(() => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })) })

it('the arrows go from tab to tab and open none of them; only one is in the way of Tab', () => {
  const open = vi.fn(), tabs = ['a', 'b', 'c'].map((id) => ({ id, label: id })), all = (): HTMLElement[] => [...at.querySelectorAll<HTMLElement>('[role=tab]')], on = (): string | null => document.activeElement!.textContent
  show(<Tabs label="x" value="b" onChange={open} tabs={tabs} />)
  expect(all().map((t) => t.tabIndex)).toEqual([-1, 0, -1])
  act(() => all()[1].focus()); key('ArrowRight'); expect(on()).toBe('c'); key('ArrowRight'); expect(on()).toBe('a'); key('ArrowLeft'); expect(on()).toBe('c'); key('Home'); expect(on()).toBe('a'); key('End'); expect(on()).toBe('c')
  expect(open).not.toHaveBeenCalled()
  // With the switch off, as always.
  show(<Tabs label="x" value="b" onChange={open} tabs={tabs} />, false); expect(all().map((t) => t.tabIndex)).toEqual([0, 0, 0]); act(() => all()[1].focus()); key('ArrowRight'); expect(on()).toBe('b')
})
it('Enter in the name creates the project, and not without a name', () => {
  const made = vi.fn(), name = (): HTMLInputElement => document.querySelector('[role=dialog] input')!
  show(<NewProject onClose={() => undefined} onCreated={made} />)
  act(() => name().focus()); key('Enter'); expect(made).not.toHaveBeenCalled()
  act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name(), 'Nave'); name().dispatchEvent(new Event('input', { bubbles: true })) })
  key('Enter'); expect(made).toHaveBeenCalledTimes(1); expect(loadProjects().map((p) => p.name)).toContain('Nave')
})
