import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { start, type Message } from '../../lib/workspace/threads/model'
import { draft } from '../../lib/workspace/keep/draft'
import { Threads } from './Threads'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root, box: HTMLElement
beforeEach(() => { localStorage.clear(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove() })
const type = (v: string): void => { const t = [...box.querySelectorAll('textarea')].pop()!; act(() => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(t, v); t.dispatchEvent(new Event('input', { bubbles: true })) }) }
const press = async (name: string): Promise<void> => { await act(async () => { [...box.querySelectorAll('button')].filter((b) => b.textContent === name).pop()!.click() }) }

it('what could not be saved stays in its box, also an answer, and goes when it was', async () => {
  let ok = false, l: Message[] = start([], 'Ana', 'Which door?'); const draw = (): void => act(() => root.render(<Threads messages={l} me="Ana" draftOf="t1" onChange={async (x) => { if (ok) l = x; return ok }} />)); draw()
  type('Nine lines'); await press('Send'); expect([...box.querySelectorAll('textarea')].pop()!.value).toBe('Nine lines'); expect(draft('t1:')).toBe('Nine lines')
  ok = true; await press('Send'); expect([...box.querySelectorAll('textarea')].pop()!.value).toBe(''); expect(l).toHaveLength(2); expect(draft('t1:')).toBeNull(); draw(); expect(box.textContent).toContain('Nine lines')
})
