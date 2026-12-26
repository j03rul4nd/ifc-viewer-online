import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import '../i18n/config'
import { ShowAllPill } from './ShowAllPill'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('ShowAllPill', () => {
  it('shows only while something is hidden or isolated, and undoes it', async () => {
    const host = document.createElement('div')
    const root = createRoot(host)
    const onShowAll = vi.fn()
    const render = (hiddenCount: number, isolated: boolean): Promise<void> =>
      act(async () => { root.render(<ShowAllPill hiddenCount={hiddenCount} isolated={isolated} onShowAll={onShowAll} />) })
    await render(0, false)
    expect(host.querySelector('button')).toBeNull()
    await render(9, false)
    expect(host.textContent).toContain('9')
    await render(9, true)
    expect(host.textContent).toBe('Show full model')
    act(() => host.querySelector('button')!.click())
    expect(onShowAll).toHaveBeenCalledOnce()
    act(() => root.unmount())
  })
})
