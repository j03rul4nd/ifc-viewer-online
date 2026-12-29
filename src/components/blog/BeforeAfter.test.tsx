// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { BeforeAfter } from './BeforeAfter'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('before and after', () => {
  it('shows both pictures, their words, and moves with the slider', () => {
    const host = document.createElement('div')
    act(() => createRoot(host).render(
      <BeforeAfter after={{ type: 'image', src: 'blog/images/b.jpg', alt: 'With the bridge', width: 1600, height: 900, caption: 'A river' }}
        before={{ src: 'blog/images/a.jpg', alt: 'The empty river', labels: ['Before', 'After'] }} />))
    const [after, before] = [...host.querySelectorAll('img')], input = host.querySelector('input')!
    expect([after.alt, before.alt]).toEqual(['With the bridge', 'The empty river'])
    expect(after.getAttribute('src')).toBe('/blog/images/b.jpg')
    expect(before.style.clipPath).toContain('50%')
    expect(input.getAttribute('aria-label')).toBe('Before / After')
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '20')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(before.style.clipPath).toContain('80%')
    expect(host.querySelector('figcaption')!.textContent).toBe('A river')
  })
})
