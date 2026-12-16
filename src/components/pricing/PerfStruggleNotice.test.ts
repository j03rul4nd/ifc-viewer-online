import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement as h } from 'react'
import { createRoot, type Root } from 'react-dom/client'

const subscribeEmail = vi.fn()
const trackEmailCaptured = vi.fn()
const trackPerfNotice = vi.fn()
vi.mock('../../lib/subscribe', () => ({ subscribeEmail: (...a: unknown[]) => subscribeEmail(...a) }))
vi.mock('../../lib/analytics', () => ({
  trackEmailCaptured: (...a: unknown[]) => trackEmailCaptured(...a),
  trackPerfNotice: (...a: unknown[]) => trackPerfNotice(...a),
}))

import PerfStruggleNotice, { perfObservationKey } from './PerfStruggleNotice'
import { PERF_NOTICE_OPT_OUT_KEY } from '../../lib/perf/perf-thresholds'
import type { StruggleReport } from '../../lib/perf/perf-monitor'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const report: StruggleReport = {
  trigger: 'low_fps', fps: 12, load_s: 30, size_mb: 240, heap_pct: 0.5, device_memory: 4, cores: 4, is_mobile: false,
}

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  subscribeEmail.mockReset(); trackEmailCaptured.mockReset(); trackPerfNotice.mockReset(); localStorage.clear()
  host = document.createElement('div'); document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('perfObservationKey', () => {
  it('picks the sentence from the trigger', () => {
    expect(perfObservationKey(report)).toBe('perfNotice.seen.fps')
    expect(perfObservationKey({ ...report, trigger: 'slow_load' })).toBe('perfNotice.seen.slowLoad')
    expect(perfObservationKey({ ...report, trigger: 'open_failure' })).toBe('perfNotice.seen.openFailure')
    expect(perfObservationKey({ ...report, trigger: 'long_tasks' })).toBe('perfNotice.seen.slow')
  })
})

describe('PerfStruggleNotice', () => {
  it('is a card, not a modal, and sends the lead with surface perf_struggle', async () => {
    subscribeEmail.mockResolvedValue({ ok: true })
    act(() => root.render(h(PerfStruggleNotice, { report, onClose: () => {} })))
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.querySelector('[data-testid="perf-struggle-notice"]')).not.toBeNull()
    const el = document.querySelector('input[type="email"]') as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    act(() => { setter.call(el, 'a@b.co'); el.dispatchEvent(new Event('input', { bubbles: true })) })
    await act(async () => { document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
    expect(subscribeEmail.mock.calls[0].slice(0, 2)).toEqual(['a@b.co', 'perf_struggle:low_fps'])
    expect(trackEmailCaptured.mock.calls[0][1]).toEqual({
      surface: 'perf_struggle', trigger: 'low_fps', fps: 12, load_s: 30, size_mb: 240, device_memory: 4,
    })
    expect(trackPerfNotice).toHaveBeenCalledWith('cta_clicked', { trigger: 'low_fps', action: 'email_left' })
  })

  it('closes, and remembers "don\'t show again"', () => {
    const onClose = vi.fn()
    act(() => root.render(h(PerfStruggleNotice, { report, onClose })))
    const box = document.querySelector('input[type="checkbox"]') as HTMLInputElement
    act(() => box.click())
    act(() => (document.querySelector('button[aria-label]') as HTMLButtonElement).click())
    expect(onClose).toHaveBeenCalled()
    expect(localStorage.getItem(PERF_NOTICE_OPT_OUT_KEY)).toBe('1')
    expect(trackPerfNotice).toHaveBeenCalledWith('dismissed', { trigger: 'low_fps', dont_show_again: true })
  })

  it('links the free tools when the scene is usable', () => {
    const onSectionBox = vi.fn()
    act(() => root.render(h(PerfStruggleNotice, { report, onClose: () => {}, onSectionBox, onHideCategories: () => {} })))
    const btn = Array.from(document.querySelectorAll('li button'))[1] as HTMLButtonElement
    act(() => btn.click())
    expect(onSectionBox).toHaveBeenCalled()
  })
})
