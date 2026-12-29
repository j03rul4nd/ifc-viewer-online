// @vitest-environment jsdom
import { createElement } from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Point } from '../../../../lib/workspace/round/points'
import Trend from './Trend'

const points = (...l: Array<number | null>): Point[] => l.map((value, i) => ({ key: `d${i}`, label: `v${i + 1}`, at: '2026-05-04', value, things: Array.from({ length: value ?? 0 }, (_, n) => `${n}`) }))
let host: HTMLElement, root: ReturnType<typeof createRoot>
beforeAll(() => { (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true })
afterEach(() => { act(() => root.unmount()); host.remove() })
const show = (l: Point[], onOpen = vi.fn()): { b: HTMLButtonElement; onOpen: typeof onOpen } => { host = document.body.appendChild(document.createElement('div')); root = createRoot(host); act(() => root.render(createElement(Trend, { part: 'Walls', points: l, onOpen }))); return { b: host.querySelector('button')!, onOpen } }
const key = (b: Element, k: string): void => act(() => { b.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })) })

describe('how it goes', () => {
  it('says in words what the line says', () => {
    expect(show(points(9, 5, 2)).b.textContent).toContain('Walls: fewer problems than in v1')
  })
  it('the arrows say each value, and Enter goes to that one', () => {
    const { b, onOpen } = show(points(9, 5, 2)); key(b, 'ArrowLeft'); expect(b.querySelector('[data-testid=trend-says]')!.textContent).toContain('v2: 5 problems')
    act(() => b.click()); expect(onOpen.mock.calls[0][0].key).toBe('d1'); key(b, 'Home'); expect(b.querySelector('[role=status]')!.textContent).toBe('v1: 9 problems'); key(b, 'Escape'); expect(b.querySelector('[data-testid=trend-says]')).toBeNull()
  })
  it('what is not known is a gap in the line, is said, and opens nothing', () => {
    const { b, onOpen } = show(points(9, 5, null, 4, 2)); expect(b.querySelectorAll('polyline')).toHaveLength(2); expect(b.querySelectorAll('circle')).toHaveLength(4)
    key(b, 'Home'); key(b, 'ArrowRight'); key(b, 'ArrowRight'); expect(b.querySelector('[role=status]')!.textContent).toBe('v3: not known'); act(() => b.click()); expect(onOpen).not.toHaveBeenCalled()
  })
  it('with two versions, or without the last one, there is no line', () => {
    expect(show(points(9, 5)).b).toBeNull(); act(() => root.unmount()); host.remove(); expect(show(points(9, 5, null)).b).toBeNull()
  })
})
