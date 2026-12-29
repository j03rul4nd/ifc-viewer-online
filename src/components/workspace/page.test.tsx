// @vitest-environment jsdom
// Without network, a page that does not arrive does not break the app: it says so, and it can be asked for again.
import { act, createRef, forwardRef, Suspense, useImperativeHandle } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { bringAhead, didNotArrive, page } from './page'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const gone = new TypeError('Failed to fetch dynamically imported module: http://x/assets/SitePage-a1.js')
const show = async (C: React.ComponentType): Promise<HTMLElement> => { const at = document.body.appendChild(document.createElement('div')); await act(async () => { createRoot(at).render(<Suspense fallback="…"><C /></Suspense>) }); return at }
const press = async (at: HTMLElement, i: number): Promise<void> => { await act(async () => { at.querySelectorAll('button')[i].click() }) }

it('says it, asks again, and the page appears; the second time it also offers to reload', async () => {
  const load = vi.fn<() => Promise<{ default: () => JSX.Element }>>().mockRejectedValueOnce(gone).mockRejectedValueOnce(gone).mockResolvedValue({ default: () => <p>the site</p> })
  const at = await show(page(load, true))
  expect([at.querySelector('[role=alert]') !== null, at.querySelectorAll('button').length]).toEqual([true, 1])
  await press(at, 0); expect(at.querySelectorAll('button').length).toBe(2)
  await press(at, 0); expect(at.innerHTML).toBe('<p>the site</p>')
})
it('comes by itself when the network is back', async () => {
  const at = await show(page(vi.fn<() => Promise<{ default: () => JSX.Element }>>().mockRejectedValueOnce(gone).mockResolvedValue({ default: () => <p>here</p> }), true))
  await act(async () => { dispatchEvent(new Event('online')) }); expect(at.innerHTML).toBe('<p>here</p>')
})
it('knows the words of each browser, and a fault of ours is not one of them', () => {
  expect([gone, new TypeError('error loading dynamically imported module: x'), new TypeError('Importing a module script failed.'), new Error('Unable to preload CSS for /assets/a.css')].every(didNotArrive)).toBe(true)
  expect(didNotArrive(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(false)
})
it('brings the pages ahead one at a time, one that fails does not stop the rest, and the heavy ones wait', async () => {
  const a = vi.fn().mockRejectedValue(gone), b = vi.fn().mockResolvedValue({ default: () => null }), heavy = vi.fn()
  page(a); page(b); page(heavy, true)
  bringAhead((f) => { f() }); await vi.waitFor(() => expect(b).toHaveBeenCalledTimes(1))
  expect([a.mock.calls.length, heavy.mock.calls.length]).toEqual([1, 0])
})
it('a viewer can still be asked for its picture', async () => {
  const Viewer = forwardRef<{ picture(): string }>(function Viewer(_, ref) { useImperativeHandle(ref, () => ({ picture: () => 'taken' })); return <p>3D</p> }), P = page(async () => ({ default: Viewer }), true), ref = createRef<{ picture(): string }>()
  await show(() => <P ref={ref} />); expect(ref.current?.picture()).toBe('taken')
})

it('nobody in the workspace uses the plain lazy: one part that does not arrive would take the whole page away', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), { join } = await import('node:path')
  const all = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(join(d, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [join(d, e.name)] : []))
  expect(all(__dirname).filter((f) => !f.endsWith('page.tsx') && /\blazy\s*(<[^>]*>)?\(\s*\(\)\s*=>\s*import/.test(readFileSync(f, 'utf8'))).map((f) => f.slice(__dirname.length))).toEqual([])
  // And with no network the page does not reload itself: there would be nothing to come back to.
  expect(readFileSync(join(__dirname, '../../../index.html'), 'utf8')).toMatch(/preloadError', \(\) => \{\s*if \(navigator\.onLine === false\) return/)
})
