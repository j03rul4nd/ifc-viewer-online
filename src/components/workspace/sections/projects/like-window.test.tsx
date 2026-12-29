// A new project like another one, by the screen: what is unticked does not come, and a full browser leaves nothing half made.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createProject, updateProject, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects, useProjects } from '../../../../lib/workspace/projects/store'
import { createWork, type WorkItem } from '../../../../lib/workspace/work/model'
import { loadWork, saveWork } from '../../../../lib/workspace/work/store'
import * as keep from '../../../../lib/workspace/keep/keep'
import { ThemeProvider } from '../../../../theme'
import { RoundContext } from '../round/on'
import { NewProject, Settings } from './RealProjects'

let at: HTMLElement, root: Root, from = ''
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  localStorage.clear(); at = document.createElement('div'); document.body.append(at); root = createRoot(at)
  changeProjects(() => { const [l, p] = createProject([], { name: 'Campus', check: { kind: 'profile', id: 'quality' }, minScore: 80, discipline: 'MEP' }); from = p!.id; return updateProject(l, from, { onDelivery: { open: 'all', assignee: 'Leo', days: 3, sync: false } }) })
  let w: WorkItem[] = []
  for (const title of ['Ask for the files', 'Meet the client']) w = createWork(w, { title, author: 'me', projectId: from })[0]
  saveWork(w)
})
afterEach(() => { act(() => root.unmount()); at.remove(); vi.restoreAllMocks() })
const q = <T extends Element>(s: string): T => document.querySelector<T>(s)!
const put = (el: HTMLInputElement | HTMLSelectElement, v: string): void => act(() => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, v); el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })) })
const name = (): HTMLInputElement => [...document.querySelectorAll<HTMLInputElement>('[role=dialog] input')].find((i) => i.placeholder.startsWith('Hospital'))!
const show = (made: (id: string) => void, round = true): void => act(() => root.render(<ThemeProvider><RoundContext.Provider value={round}><NewProject onClose={() => undefined} onCreated={made} /></RoundContext.Provider></ThemeProvider>))
const main = (): void => act(() => { [...document.querySelectorAll<HTMLButtonElement>('[role=dialog] button')].filter((b) => /Create project/.test(b.textContent!)).pop()!.click() })

it('what is ticked comes, what is not does not, and the other one stays as it was', () => {
  const made = vi.fn(), before = JSON.stringify(loadProjects()[0])
  show(made); put(q<HTMLSelectElement>('[data-testid=like] select'), from); put(name(), 'Nave')
  const ticks = [...document.querySelectorAll<HTMLInputElement>('[data-testid=like-brings] input[type=checkbox]')]
  expect(ticks.map((t) => t.closest('label')!.textContent)).toEqual([expect.stringContaining('Leo'), 'Ask for the files', 'Meet the client'])
  act(() => ticks[2].click()); main()
  const p = loadProjects().find((x) => x.name === 'Nave')!
  expect(made).toHaveBeenCalledWith(p.id)
  expect([p.minScore, p.discipline, p.onDelivery?.assignee, p.deliveries.length]).toEqual([80, 'MEP', 'Leo', 0])
  expect(loadWork()!.filter((i) => i.projectId === p.id).map((i) => i.title)).toEqual(['Ask for the files'])
  expect(JSON.stringify(loadProjects().find((x) => x.id === from))).toBe(before)
})
it('the tasks do not fit: there is no project without them, and it says so', () => {
  const made = vi.fn(), real = keep.saveText
  show(made); put(q<HTMLSelectElement>('[data-testid=like] select'), from); put(name(), 'Nave')
  vi.spyOn(keep, 'saveText').mockImplementation((k, v) => { if (k.includes('work')) { if (k === 'ifc:workspace-work:v1') throw new Error('full') } return real(k, v) })
  main()
  expect(made).not.toHaveBeenCalled(); expect(q('[role=alert]')).toBeTruthy()
  expect(loadProjects().map((x) => x.name)).toEqual(['Campus'])
})
it('with the switch off the question is not there', () => { show(vi.fn(), false); expect(q('[data-testid=like]')).toBeNull() })

it('the settings of another project: what there is and what would come, only what is ticked, and undone', () => {
  let b = ''
  changeProjects((l) => { const [n, p] = createProject(l, { name: 'Nave', check: { kind: 'profile', id: 'quality' }, minScore: 60 }); b = p!.id; return n })
  const now = (): Project => loadProjects().find((p) => p.id === b)!, before = now()
  function Page(): JSX.Element { const p = useProjects().find((x) => x.id === b)!; return <Settings project={p} onDelete={() => undefined} /> }
  act(() => root.render(<ThemeProvider><RoundContext.Provider value><Page /></RoundContext.Provider></ThemeProvider>))
  const press = (t: string): void => act(() => { [...document.querySelectorAll<HTMLButtonElement>('button')].filter((x) => x.textContent === t).pop()!.click() })
  press('Choose project'); put(q<HTMLSelectElement>('[role=dialog] select'), from)
  const ticks = [...document.querySelectorAll<HTMLInputElement>('[data-testid=from-another] input')]
  // The rules are the same in both: they are not in the list.
  expect(ticks.map((t) => [t.closest('label')!.textContent, t.checked])).toEqual([['Lowest score accepted60 → 80', true], ['When a delivery arrivesNothing → Open an issue for each failing rule: Errors and warnings · For Leo · Days to fix it: 3', true]])
  act(() => ticks[1].click()); press('Use them here')
  expect([now().minScore, now().onDelivery]).toEqual([80, undefined])
  // The form above says it too: saving it afterwards does not take it back.
  expect([...document.querySelectorAll<HTMLInputElement>('input')].some((i) => i.value === '80')).toBe(true)
  press('Undo'); expect({ ...now(), updated: '' }).toEqual({ ...before, updated: '' })
})
