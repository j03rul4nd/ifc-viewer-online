// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { Pop } from './Pop'

vi.mock('./sections/round/on', () => ({ useRoundOn: () => true }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
it('a long list that opens upwards ends under the bar of the top, and not behind it', () => {
  const rect = (top: number, height: number, width = 300): DOMRect => ({ top, bottom: top + height, left: 900, right: 900 + width, width, height, x: 900, y: top, toJSON: () => '' })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) { return this.hasAttribute('data-top-bar') ? rect(0, 48) : this.getAttribute('role') === 'dialog' ? rect(0, 700) : rect(586, 32) })
  Object.assign(window, { innerWidth: 1440, innerHeight: 900 })
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box)
  act(() => root.render(<><header data-top-bar /><Pop label="Waits for" button={({ toggle, ref }) => <button ref={ref} onClick={toggle}>Choose</button>}>{() => <input />}</Pop></>))
  act(() => [...box.querySelectorAll('button')].find((b) => b.textContent === 'Choose')!.click())
  const s = box.querySelector<HTMLElement>('[role=dialog]')!.style; expect(s.bottom).toBe('320px')
  // Its top: 900 - 320 - 524 = 56, eight under the bar.
  expect(900 - 320 - parseFloat(s.maxHeight)).toBeGreaterThanOrEqual(48 + 8); act(() => root.unmount())
})
