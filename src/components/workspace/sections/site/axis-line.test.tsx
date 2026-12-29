// @vitest-environment jsdom
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saidAt, type Axis } from '../../../../lib/evidence/axis'
import AxisLine from './AxisLine'
import AxisOn, { inside, nearestAxis, stepFor } from './AxisOn'

const bridge: Axis = { name: 'Main', facing: '', path: [[0, 0, 0], [500, 0, 0], [500, 500, 0]], stations: [{ m: 0, says: 10_000, dir: 1 }, { m: 600, says: 10_500, dir: 1 }] }
const one = { id: 'a', axis: bridge }
let box: HTMLDivElement, root: Root
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove(); vi.unstubAllGlobals() })
const show = (n: ReactNode): void => { act(() => root.render(n)) }, text = (id: string): string | undefined => box.querySelector(`[data-testid="${id}"]`)?.textContent ?? undefined
const line = (p: Partial<Parameters<typeof AxisLine>[0]> = {}) => {
  const onGo = vi.fn(); show(<AxisLine axes={[one]} chosen={one} onChoose={() => undefined} declared not={[]} at={null} onGo={onGo} lang="en" {...p} />)
  return { onGo, ask: (v: string) => { const el = box.querySelector('input')!; act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }); act(() => { box.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) }) } }
}

describe('the line of the axis', () => {
  it('a number goes to its place; in two places it asks which; in none, or badly written, it says so', () => {
    const { onGo, ask } = line()
    ask('10+440'); expect(onGo).toHaveBeenLastCalledWith({ x: 440, y: 0 })
    ask('10+550'); expect(onGo).toHaveBeenCalledTimes(1); expect(text('site-axis-answer')).toContain('is in 2 places'); act(() => [...box.querySelectorAll('button')].find((b) => b.textContent === 'at 650 m from where it begins')!.click()); expect(onGo).toHaveBeenLastCalledWith({ x: 500, y: 150 }); expect(text('site-axis-answer')).toBeUndefined()
    ask('12+000'); expect(text('site-axis-answer')).toBe('12+000 is not on this axis, that goes from 10+000 to 10+900.')
    ask('here'); expect(text('site-axis-answer')).toBe('That could not be read. Write it like 10+500.')
  })
  it('says what was pressed, its side, and what is out of it', () => {
    const said = (x: number, y: number): string => { line({ at: { x, y } }); return text('site-along')! }
    expect(said(440.2, -3.2)).toBe('10+440.2, 3.2 m to the right of the axis when you look towards 10+900'); expect(said(440, 3)).toContain('to the left'); expect(said(440, 0)).toBe('10+440.0, on the axis')
    expect([said(-30, 2), said(500, 520)]).toEqual(['30 m before the axis begins, which is at 10+000', '20 m after the axis ends, which is at 10+900'])
  })
  it('without numbers in the file, or without a line that can be drawn, it is said', () => {
    line({ declared: false, not: [{ name: 'B', why: 'curve' }] }); expect(box.textContent).toContain('they are counted from where it begins'); expect(box.textContent).toContain('The axis B is not drawn')
  })
})
describe('on the plan', () => {
  it('only what is seen of it, and the numbers that fit', () => {
    expect(inside(bridge.path, { x0: 100, y0: -10, x1: 200, y1: 10 })).toEqual([[100, 200]]); expect(inside(bridge.path, { x0: 400, y0: -10, x1: 600, y1: 50 })).toEqual([[400, 550]]); expect(inside(bridge.path, { x0: 0, y0: 100, x1: 10, y1: 200 })).toEqual([])
    expect([stepFor(20), stepFor(4), stepFor(0.05)]).toEqual([5, 50, 2000])
    const k = 2; show(<svg><AxisOn axes={[one]} chosen="a" X={(x) => (x - 250) * k + 400} Y={(y) => 200 - y * k} k={k} size={{ w: 800, h: 400 }} lang="en" /></svg>)
    expect([...box.querySelectorAll('text')].map((x) => x.textContent)).toEqual(['10+050', '10+100', '10+150', '10+200', '10+250', '10+300', '10+350', '10+400', '10+450'].filter((x) => { const m = 1000 * 10 + Number(x.slice(3)); return m >= saidAt(bridge, 30).says && m <= 10_470 }))
  })
  it('of several, the nearest one', () => { const b = { id: 'b', axis: { ...bridge, path: [[0, 20, 0], [500, 20, 0]] as Axis['path'] } }; expect([nearestAxis([one, b], [100, 15])?.id, nearestAxis([one, b], [100, 4])?.id, nearestAxis([], [0, 0])]).toEqual(['b', 'a', null]) })
})
