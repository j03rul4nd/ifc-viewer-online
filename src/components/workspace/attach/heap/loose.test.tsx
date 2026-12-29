// What is dropped with no project open: a copy of ours is known, a heap asks
// which project it is for, and models and photos go on by their own way.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { strToU8, zipSync } from 'fflate'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createProject } from '../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../../lib/workspace/projects/store'
import { ThemeProvider } from '../../../../theme'

const site = vi.hoisted(() => ({ on: true }))
vi.mock('../../../../lib/evidence/flag', () => ({ isSiteOn: () => site.on }))
const ran = vi.hoisted(() => vi.fn(async (_: unknown, __: string): Promise<void> => undefined))
vi.mock('./run', () => ({ bringHeap: ran }))
import LooseCard from './LooseCard'
import { bringLoose, looseNow, setLoose } from './loose'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLElement, root: Root
const f = (name: string, body: BlobPart = 'x'): File => new File([body], name), zip = (o: Record<string, string>): BlobPart => zipSync(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, strToU8(v)]))) as BlobPart
const always = vi.fn((_: File[]): void => undefined)
const wait = async (): Promise<void> => { for (let i = 0; i < 6; i++) await act(async () => { await vi.dynamicImportSettled(); await new Promise((r) => setTimeout(r, 5)) }) }
const give = async (...plain: File[]): Promise<void> => { bringLoose({ plain, entries: [] }, always); await wait() }
const show = (): void => { act(() => root.render(<ThemeProvider><LooseCard waits={looseNow()!} /></ThemeProvider>)) }
const button = (name: string): HTMLButtonElement => [...host.querySelectorAll('button')].find((b) => b.textContent === name)!
beforeEach(() => { localStorage.clear(); changeProjects(() => []); site.on = true; setLoose(null); always.mockClear(); ran.mockClear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })

it('models alone, photos alone, and all with the site off go on as always', async () => {
  await give(f('a.ifc'), f('b.ifc')); await give(f('a.jpg'), f('b.jpg')); await give(f('a.jpg'), f('plano.pdf'))
  expect(always).toHaveBeenCalledTimes(3); expect(looseNow()).toBeNull()
  site.on = false; await give(f('todo.zip', zip({ 'a.txt': 'x' }))); expect(always).toHaveBeenCalledTimes(4); expect(looseNow()).toBeNull()
})
it('a ZIP with no project yet: it offers one with its name, and brings it there', async () => {
  await give(f('De_la_obra.zip', zip({ 'a.txt': 'x' })))
  expect(always).not.toHaveBeenCalled(); show()
  const name = host.querySelector<HTMLInputElement>('[data-testid=heap-loose-name]')!
  expect(name.value).toBe('De la obra')
  await act(async () => { button('Create it').click() }); await wait()
  expect(loadProjects().map((p) => p.name)).toEqual(['De la obra']); expect(ran).toHaveBeenCalledTimes(1); expect(ran.mock.calls[0][1]).toBe(loadProjects()[0].id); expect(looseNow()).toBeNull()
})
it('with projects it asks which, and leaving it changes nothing', async () => {
  let id = ''; changeProjects((l) => { const [n, p] = createProject(l, { name: 'Casa', check: { kind: 'profile', id: 'quality' } }); id = p!.id; return n })
  await give(f('todo.zip', zip({ 'a.txt': 'x' }))); show()
  expect(host.querySelector('[data-testid=heap-loose-name]')).toBeNull()
  act(() => button('Leave it').click()); expect(looseNow()).toBeNull(); expect(ran).not.toHaveBeenCalled()
  await give(f('todo.zip', zip({ 'a.txt': 'x' }))); show(); act(() => button('Casa').click()); await wait()
  expect(ran.mock.calls[0][1]).toBe(id); expect(loadProjects()).toHaveLength(1)
})
it('a copy of ours is known by what is in it and not by its name, and is only brought when somebody says so', async () => {
  const copy = f('cualquiera.zip', zip({ 'projects.json': '{}', 'workspace.json': '{}' }))
  await give(copy); expect(looseNow()).toMatchObject({ is: 'copy' }); show()
  expect(host.textContent).toContain('cualquiera.zip is a copy of projects'); expect(loadProjects()).toHaveLength(0)
  await act(async () => { button('Bring it in').click() }); await wait()
  // An empty one is no copy of anything: it says so, and nothing is created.
  expect(host.querySelector('[role=status]')!.textContent).toMatch(/Nothing changed/); expect(loadProjects()).toHaveLength(0)
  // Together with another thing it is a heap, and asks.
  setLoose(null); await give(copy, f('a.pdf')); expect(looseNow()).toMatchObject({ is: 'heap' })
})
