import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { useRefreshWhile } from './usePaidQuery'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
afterEach(() => { vi.useRealTimers() })
it('asks again only while something is on its way, and not for ever', () => {
  vi.useFakeTimers()
  const reload = vi.fn()
  const Probe = ({ on }: { on: boolean }) => { useRefreshWhile(on, reload, 1000, 5); return null }
  const root = createRoot(document.createElement('div'))
  const show = (on: boolean) => act(() => root.render(createElement(Probe, { on })))
  show(false); vi.advanceTimersByTime(3000); expect(reload).toHaveBeenCalledTimes(0)
  show(true); vi.advanceTimersByTime(3000); expect(reload).toHaveBeenCalledTimes(3)
  show(false); vi.advanceTimersByTime(3000); expect(reload).toHaveBeenCalledTimes(3)
  show(true); vi.advanceTimersByTime(60_000); expect(reload).toHaveBeenCalledTimes(8)
  act(() => root.unmount())
})
