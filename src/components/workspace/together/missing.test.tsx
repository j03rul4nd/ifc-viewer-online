// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const on = vi.hoisted(() => ({ away: [] as Array<{ id: string; name: string }>, asked: [] as string[], ends: 'fine' }))
vi.mock('./NotHere', async (real) => ({ ...(await real<object>()), useNotHere: () => on.away }))
vi.mock('../../../lib/workspace/share/live', async (real) => ({ ...(await real<object>()), bringNow: async (id: string) => { on.asked.push(id); return on.ends } }))
const { MissingThing, TheirProject } = await import('./Missing')
let box: HTMLElement, root: Root
const show = (e: React.ReactElement): Promise<void> => act(async () => root.render(e)), press = (): Promise<void> => act(async () => { box.querySelector('button')!.click() })
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; box = document.body.appendChild(document.createElement('div')); root = createRoot(box); on.away = [{ id: 'p_1', name: 'Casa Ivo' }]; on.asked = []; on.ends = 'fine' })
afterEach(async () => { await act(async () => root.unmount()); box.remove() })

it('the address of a project that the company shares does not say that nobody shares it: it is brought with one press', async () => {
  await show(createElement(TheirProject, { id: 'p_1', children: 'nobody' })); expect(box.textContent).toMatch(/Casa Ivo is not on this computer yet/); expect(box.textContent).not.toMatch(/nobody/)
  await press(); expect(on.asked).toEqual(['p_1'])
  await show(createElement(TheirProject, { id: 'p_9', children: 'nobody' })); expect(box.textContent).toBe('nobody')
})
it('a thing that is not here is said, with what is missing; one that was here and is deleted says nothing', async () => {
  await show(createElement(MissingThing, { asked: 't-1', found: false })); expect(box.textContent).toMatch(/not on this computer.*Casa Ivo/)
  on.ends = 'no-net'; await press(); expect(box.textContent).toMatch(/could not be brought/)
  await show(createElement(MissingThing, { asked: 't-1', found: true })); expect(box.textContent).toBe('')
  await show(createElement(MissingThing, { asked: 't-1', found: false })); expect(box.textContent).toBe('')
  on.away = []; await show(createElement(MissingThing, { asked: 't-2', found: false })); expect(box.textContent).toMatch(/may have been deleted/); expect(box.querySelector('button')).toBeNull()
})
