import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import Stray from './Stray'

const out = vi.hoisted(() => ({ photosOut: vi.fn() }))
vi.mock('./intake', () => out)
afterEach(() => { document.body.innerHTML = ''; localStorage.clear(); out.photosOut.mockClear() })

it('what is dropped with no project open begins one with only its name, and goes in it', async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const el = document.body.appendChild(document.createElement('div')), root = createRoot(el), end = vi.fn(), files = [new File(['x'], 'plan.svg')]
  await act(async () => root.render(createElement(Stray, { files, onEnd: end })))
  const press = (b: Element | null | undefined): Promise<void> => act(async () => { (b as HTMLElement).click() })
  await press([...el.querySelectorAll('button')].find((b) => b.textContent === 'In a new project'))
  const box = el.querySelector<HTMLInputElement>('[data-testid=site-stray-name]')!, go = el.querySelector<HTMLButtonElement>('button[type=submit]')!; expect(go.disabled).toBe(true)
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'Station'); box.dispatchEvent(new Event('input', { bubbles: true })) })
  await press(go)
  const made = loadProjects(); expect(made.map((p) => p.name)).toEqual(['Station']); expect(out.photosOut).toHaveBeenCalledWith(files, made[0].id); expect(end).toHaveBeenCalled()
  await act(async () => root.unmount())
})
