import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import type { Entry } from '../../../../lib/workspace/work/work-all'
import type { All } from './data'
import { useFinish } from './finish'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
/** The hook in a page, drawn again when asked. */
function renderHook<T>(f: () => T): { result: { current: T }; rerender: () => void } {
  const result = {} as { current: T }, root = createRoot(document.createElement('div')), Now = (): null => { result.current = f(); return null }, rerender = (): void => act(() => root.render(<Now />))
  rerender(); return { result, rerender }
}
const wait = (ms: number): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, ms)) })
/** A list that takes its time to write, as a big one does. */
function setup(ok = true, col: Entry['col'] = 'doing') {
  let e = { key: 'w1', title: 'Medir', col } as Entry, last = 0
  const writes: string[] = [], all = { now: { current: { by: { get: () => e } } }, act: vi.fn(async ([[, c]]: Array<[Entry, { col: Entry['col'] }]>) => { await new Promise((r) => setTimeout(r, 15)); if (!ok) return false; writes.push(c.col); e = { ...e, col: c.col }; last++; return true }) } as unknown as All
  const h = renderHook(() => useFinish(e, all, e.col === 'done'))
  return { h, writes, all, col: () => e.col, n: () => last }
}
describe('finishing answers to the hand', () => {
  it('it seems done before anything is written', async () => { const { h, writes } = setup(); act(() => h.result.current.press()); expect(h.result.current.done).toBe(true); expect(h.result.current.col).toBe('done'); expect(writes).toEqual([]); await wait(40); h.rerender(); expect(h.result.current.done).toBe(true) })
  it.each([[20, false], [21, true]])('%i presses in a second end where the last one says', async (n, done) => { const s = setup(); for (let i = 0; i < n; i++) { act(() => s.h.result.current.press()); await wait(12); if (i % 3 === 0) s.h.rerender() } await wait(120); s.h.rerender(); expect(s.col() === 'done').toBe(done); expect(s.h.result.current.done).toBe(done) })
  it('pressed again, it goes back to being done by somebody, and not to the start', async () => { const s = setup(); act(() => s.h.result.current.press()); await wait(40); s.h.rerender(); act(() => s.h.result.current.press()); await wait(40); s.h.rerender(); expect(s.col()).toBe('doing') })
  it('what could not be written does not seem done', async () => { const s = setup(false); act(() => s.h.result.current.press()); expect(s.h.result.current.done).toBe(true); await wait(60); expect(s.h.result.current.done).toBe(false); expect(s.col()).toBe('doing') })
})
