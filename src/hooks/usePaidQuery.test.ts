import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { PaidResult } from '../lib/cloud/paid-client'
import { usePaidQuery, useRefreshWhile, type PaidQuery } from './usePaidQuery'

vi.mock('../lib/pricing/pricing-preview', () => ({ isPricingPreview: () => true }))
vi.mock('../lib/cloud/paid-client', () => ({ paidDataSource: () => 'cloud' }))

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

it('keeps the real list through a failed refresh, and drops it when access is lost', async () => {
  const answers: PaidResult<string>[] = [
    { ok: false, error: { code: 'network' } },
    { ok: true, value: 'real' },
    { ok: false, error: { code: 'network' } },
    { ok: true, value: 'real 2' },
    { ok: false, error: { code: 'forbidden' } },
  ]
  let q!: PaidQuery<string>
  const Probe = () => { q = usePaidQuery(() => Promise.resolve(answers.shift()!), 'sample'); return null }
  const root = createRoot(document.createElement('div'))
  const seen = () => [q.source, q.data, q.error?.code]
  await act(async () => { root.render(createElement(Probe)) })
  expect(seen()).toEqual(['error', 'sample', 'network'])
  const again = () => act(async () => { q.reload() })
  await again(); expect(seen()).toEqual(['live', 'real', undefined])
  await again(); expect(seen()).toEqual(['live', 'real', 'network'])
  await again(); expect(seen()).toEqual(['live', 'real 2', undefined])
  await again(); expect(seen()).toEqual(['error', 'sample', 'forbidden'])
  act(() => root.unmount())
})
