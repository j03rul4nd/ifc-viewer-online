// What a paper says, written in two tabs at once, or left half written (exam of Marga, 28 Dec).

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Paper } from './model'
import type { NoteSaid } from '../../../lib/workspace/papers/order'
import { installBrowser } from '../../../lib/workspace/round/test-kit'

await installBrowser({ validator: async () => undefined, ids: async () => undefined })
const { Write } = await import('./Side')
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const paper = (data: object): Paper => ({ p: { id: 'x' }, i: { id: 'x', name: 'a.pdf', data: { money: '', ...data } } }) as unknown as Paper
let root: Root, box: HTMLElement; const onSay = vi.fn(async (_: Partial<NoteSaid>) => true), onEnd = vi.fn()
const show = (x: Paper): Promise<void> => act(async () => root.render(<Write x={x} half="note|p|x" onSay={onSay} onEnd={onEnd} />))
const put = (n: number, v: string): Promise<void> => act(async () => { const e = box.querySelectorAll('input')[n]; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })) })
const total = (v: string): Promise<void> => put([...box.querySelectorAll('input')].findIndex((e) => e.inputMode === 'decimal' || e.getAttribute('inputmode') === 'decimal'), v)
const send = (): Promise<void> => act(async () => { box.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
const again = async (): Promise<void> => { await act(async () => root.unmount()); root = createRoot(box) }
beforeEach(() => { localStorage.clear(); onSay.mockClear(); onEnd.mockClear(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove() })

it('the total that another tab wrote meanwhile is not erased by who writes the number', async () => {
  await show(paper({})); await show(paper({ total: { v: 1081.74, by: 'person' }, money: 'EUR' })); await put(1, 'AT-2291'); await send()
  expect(onSay.mock.calls).toEqual([[{ number: 'AT-2291' }]]); expect(onEnd).toHaveBeenCalled()
})
it('a total that is taken out on purpose is taken out, and one that is written brings its currency', async () => {
  await show(paper({ total: { v: 10, by: 'person' }, money: 'EUR' })); await total(''); await send(); expect(onSay.mock.calls).toEqual([[{ total: null }]])
  onSay.mockClear(); await again(); await show(paper({})); await total('1.081,74'); await send(); expect(onSay.mock.calls).toEqual([[{ total: 1081.74, money: 'EUR' }]])
})
it('what was left half written is there when the paper is opened again, and goes away when it is kept or left', async () => {
  await show(paper({})); await put(0, 'Azulejos Turia'); await again(); await show(paper({ total: { v: 5, by: 'person' }, money: 'EUR' })); expect(box.querySelector('input')!.value).toBe('Azulejos Turia')
  await send(); expect(onSay.mock.calls).toEqual([[{ supplier: 'Azulejos Turia' }]]); await again(); await show(paper({})); expect(box.querySelector('input')!.value).toBe('')
})
it('an amount without taxes goes by itself, is not lost half written, and a note half written before it existed opens too', async () => {
  localStorage.clear(); await show(paper({ net: { v: 1358, by: 'paper' }, money: 'EUR' })); const boxes = (): HTMLInputElement[] => [...box.querySelectorAll('input')].filter((e) => e.getAttribute('inputmode') === 'decimal')
  await put([...box.querySelectorAll('input')].indexOf(boxes()[1]), '1400'); await again(); await show(paper({ net: { v: 1358, by: 'paper' }, money: 'EUR' })); expect(boxes()[1].value).toBe('1400')
  await send(); expect(onSay.mock.calls).toEqual([[{ net: 1400 }]])
  const w = { supplier: '', number: '', day: '', total: '', cur: 'EUR' }; const { keepDraft } = await import('../../../lib/workspace/keep/draft'); keepDraft('note|p|x', { was: w, now: { ...w, number: '7' } })
  onSay.mockClear(); await again(); await show(paper({ net: { v: 1358, by: 'paper' }, money: 'EUR' })); expect(boxes()[1].value).toMatch(/1358/); await send(); expect(onSay.mock.calls).toEqual([[{ number: '7' }]])
})
