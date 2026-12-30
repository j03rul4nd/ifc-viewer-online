// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { answer } from '../../../lib/workspace/figures/answer'
import { askOf } from '../../../lib/workspace/figures/ask'
import type { Fact, FactSet } from '../../../lib/workspace/figures/types'
import Figure from './Figure'
import { figOf } from './strings'
import { sayOf } from './words'

let root: Root, box: HTMLElement
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove() })
const fact = (key: string, day: string, until?: string, project = 'h'): Fact => ({ key, day, value: 1, of: { project }, ...(until ? { until } : {}) })
const show = (text: string, set: Pick<FactSet, 'facts'> & Partial<FactSet>): void => {
  const f = figOf('en'), a = answer(askOf(text)!, { how: 'there', unit: 'things', ...set }, { today: '2026-04-15' })
  act(() => root.render(createElement(Figure, { a, say: sayOf(a, f, (_, k) => k), row: (x) => ({ title: x.key, sub: '', open: () => undefined }) })))
}
const graph = (): HTMLElement => box.querySelector('[role=slider]')!, says = (): string => graph().getAttribute('aria-valuetext')!, key = (k: string): void => act(() => { graph().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })) }), panel = (): HTMLElement | null => box.querySelector('[data-testid=fig-from]')
const four = [fact('a', '2026-03-24'), fact('b', '2026-03-31', '2026-04-07'), fact('c', '2026-04-08'), fact('d', '2026-04-14')]
describe('a graph that answers', () => {
  it('the arrows say value, when and how much since the one before; a reader hears the label', () => {
    show('issues.open.week?project=h&last=4w', { facts: four }); expect(says()).toBe('3 open issues, +1 since the week before. Mon, Apr 13 – Apr 19 · so far'.replace('Mon, ', '')); key('ArrowLeft'); expect(says()).toMatch(/^2 open issues, the same as the one before/); expect(box.querySelector('[data-testid=fig-label]')!.textContent).toContain('2 open issues'); key('Home'); key('ArrowLeft'); expect(says()).toMatch(/^1 open issue\. /); key('Escape'); expect(box.querySelector('[data-testid=fig-label]')).toBeNull()
  })
  it('Enter opens where it comes from: as many as the figure, and what moved it by name', () => {
    show('issues.open.week?project=h&last=4w', { facts: four }); key('ArrowLeft'); key('Enter'); expect(panel()!.dataset.count).toBe('2'); expect(panel()!.querySelector('ul')!.children).toHaveLength(2); const m = panel()!.querySelector('[data-testid=fig-moved]')!.textContent!
    expect(m).toContain('Came in: 1c'); expect(m).toContain('Went out: 1b'); expect(document.activeElement).toBe(panel()); act(() => { panel()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) }); expect(panel()).toBeNull(); expect(document.activeElement).toBe(graph())
  })
  it('none says so, one and two are words that are doors, and what is not known is not a nought', () => {
    show('issues.open.week?project=h', { facts: [] }); expect(box.textContent).toContain('There are none here.'); expect(graph()).toBeNull()
    show('issues.open.week?project=h&last=2w', { facts: four }); expect(graph()).toBeNull(); expect(box.querySelectorAll('[data-testid=fig-words] button')).toHaveLength(2); act(() => { box.querySelector<HTMLElement>('[data-testid=fig-words] button')!.click() }); expect(panel()!.dataset.count).toBe('2')
    show('issues.open.week?project=h&last=8w', { facts: four, since: { h: '2026-03-10' } }); key('Home'); expect(says()).toContain('Not known: there was nothing yet.'); expect(box.querySelector('[data-testid=fig-gap]')).not.toBeNull()
  })
  it('kinds lie down with their number, and up and down go from one to another', () => {
    show('issues.open.project', { facts: [...four, fact('e', '2026-04-01', undefined, 's')] }); expect(graph().dataset.form).toBe('bars'); expect(says()).toBe('1 open issue. s'); key('ArrowUp'); expect(says()).toBe('3 open issues. h')
  })
  it('several series: one label with all of them, and the arrows choose which', () => {
    show('issues.open.week.project?last=4w', { facts: [...four, fact('e', '2026-03-25', undefined, 's')] }); key('ArrowLeft'); expect(says()).toMatch(/^h: h, 2 open issues.*s, 1 open issue/); key('ArrowDown'); expect(says()).toMatch(/^s: /); key('Enter'); expect(panel()!.dataset.count).toBe('1')
  })
})
