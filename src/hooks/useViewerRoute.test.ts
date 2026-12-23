// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
let settle: { ok: () => void; no: () => void }
let ready = false
vi.mock('../lib/viewer-engine', () => ({
  viewerEngine: () => (ready ? {} : null),
  loadViewerEngine: () => new Promise<void>((ok, no) => { settle = { ok: () => { ready = true; ok() }, no: () => no(new Error('offline')) } }),
}))
import { useViewerRoute } from './useViewerRoute'

type R = 'landing' | 'viewer' | 'blog'
const start = (fail?: () => void): { current: ReturnType<typeof useViewerRoute<R>> } => {
  const out = { current: null as unknown as ReturnType<typeof useViewerRoute<R>> }
  const Probe = (): null => { out.current = useViewerRoute<R>(() => 'landing', fail); return null }
  act(() => createRoot(document.createElement('div')).render(createElement(Probe)))
  return out
}

describe('useViewerRoute', () => {
  beforeEach(() => { ready = false })

  it('opens the viewer only once the engine is here', async () => {
    const r = start()
    act(() => r.current.setRoute('viewer'))
    expect([r.current.route, r.current.opening]).toEqual(['landing', true])
    await act(async () => settle.ok())
    expect([r.current.route, r.current.opening]).toEqual(['viewer', false])
  })
  it('is immediate when the engine has loaded', () => {
    ready = true
    const r = start()
    act(() => r.current.setRoute('viewer'))
    expect(r.current.route).toBe('viewer')
  })
  it('another page asked for meanwhile wins', async () => {
    const r = start()
    act(() => { r.current.setRoute('viewer'); r.current.setRoute('blog') })
    await act(async () => settle.ok())
    expect([r.current.route, r.current.opening]).toEqual(['blog', false])
  })
  it('"stay in the viewer" holds while it is opening', async () => {
    const r = start()
    act(() => { r.current.setRoute('viewer'); r.current.setRoute((c) => (c === 'viewer' ? c : 'landing')) })
    await act(async () => settle.ok())
    expect(r.current.route).toBe('viewer')
  })
  it('a failed load stays on the page, says so, and can be tried again', async () => {
    const fail = vi.fn()
    const r = start(fail)
    act(() => r.current.setRoute('viewer'))
    await act(async () => settle.no())
    expect([r.current.route, r.current.opening, fail.mock.calls.length]).toEqual(['landing', false, 1])
    act(() => r.current.setRoute('viewer'))
    await act(async () => settle.ok())
    expect(r.current.route).toBe('viewer')
  })
})
