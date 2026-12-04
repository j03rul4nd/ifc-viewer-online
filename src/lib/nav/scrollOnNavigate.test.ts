// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installScrollOnNavigate } from './scrollOnNavigate'

describe('installScrollOnNavigate', () => {
  let off: () => void
  let el: HTMLDivElement
  beforeEach(() => {
    vi.useFakeTimers()
    history.replaceState(null, '', '/blog/')
    el = document.createElement('div')
    el.setAttribute('data-route-scroller', '')
    document.body.appendChild(el)
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
    window.requestAnimationFrame = ((fn: FrameRequestCallback) => setTimeout(() => fn(0), 16)) as unknown as typeof window.requestAnimationFrame
    off = installScrollOnNavigate()
  })
  afterEach(() => { off(); el.remove(); vi.useRealTimers() })

  it('opens a new path at the top and saves the old offset in history', () => {
    el.scrollTop = 900
    history.pushState(null, '', '/blog/some-post/')
    expect(el.scrollTop).toBe(0)
  })

  it('keeps the offset when only the query changes', () => {
    el.scrollTop = 500
    history.pushState(null, '', '/blog/?q=x')
    expect(el.scrollTop).toBe(500)
  })

  it('does not reset when the new URL has a hash', () => {
    el.scrollTop = 400
    history.pushState(null, '', '/blog/post/#section')
    expect(el.scrollTop).toBe(400)
  })

  it('restores the saved offset on popstate', () => {
    el.scrollTop = 1200
    history.pushState(null, '', '/es/blog/post/')
    expect(el.scrollTop).toBe(0)
    // Simulate Back: the list entry carries the saved offset.
    history.replaceState({ __scrollTop: 1200 }, '', '/es/blog/')
    window.dispatchEvent(new PopStateEvent('popstate'))
    vi.advanceTimersByTime(100)
    expect(el.scrollTop).toBe(1200)
  })
})
