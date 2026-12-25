import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import LevelsDialog from './LevelsDialog'

let box: HTMLDivElement, root: Root
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove(); vi.unstubAllGlobals() })
const press = async (label: string): Promise<void> => { await act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent === label)!.click() }) }
const write = (i: number, v: string): void => { const el = document.querySelectorAll<HTMLInputElement>('form input')[i]; act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }) }
const show = (ok = true) => { const onSay = vi.fn(async () => ok), onClose = vi.fn(); act(() => root.render(<LevelsDialog floors={[]} held={() => false} waits="Hall.svg" said={null} onSay={onSay} onClose={onClose} />)); return { onSay, onClose } }

it('a dropped plan is named, and what is written goes in with Done', async () => {
  const { onSay, onClose } = show(); expect(document.body.textContent).toContain('Which level is Hall.svg of?')
  write(0, 'Hall'); await press('Done'); expect(onSay).toHaveBeenCalledTimes(1); expect((onSay.mock.calls[0] as unknown as [Array<{ set: { name: string } }>])[0][0].set.name).toBe('Hall'); expect(onClose).toHaveBeenCalledWith(true)
})
it('a height that is not a number, or a disk that does not keep it, leave the box open', async () => {
  const a = show(); write(0, 'Hall'); write(1, 'low'); await press('Done'); expect([a.onSay.mock.calls.length, a.onClose.mock.calls.length]).toEqual([0, 0])
  const b = show(false); write(1, ''); await press('Done'); expect([b.onSay.mock.calls.length, b.onClose.mock.calls.length]).toEqual([1, 0])
})
it('with nothing written it only closes, and nobody says that there is a level', async () => { const { onSay, onClose } = show(); await press('Done'); expect(onSay).not.toHaveBeenCalled(); expect(onClose).toHaveBeenCalledWith() })
