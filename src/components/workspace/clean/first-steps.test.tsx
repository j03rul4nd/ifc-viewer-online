import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import FirstSteps from './FirstSteps'
import type { FirstStep, StepId } from '../../../lib/workspace/first-steps'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root, box: HTMLDivElement
beforeEach(() => { box = document.createElement('div'); document.body.append(box); root = createRoot(box) })
afterEach(async () => { await act(async () => { root.unmount() }); box.remove() })
const steps = (n: number): FirstStep[] => (['bring', 'give', 'tell', 'next'] as StepId[]).map((id, i) => ({ id, done: i < n }))

it('has one button, the one of the next step, and can be put away', async () => {
  const give = vi.fn(), tell = vi.fn(), away = vi.fn(); await act(async () => { root.render(<FirstSteps steps={steps(1)} go={{ give, tell }} onAway={away} />) })
  const buttons = [...box.querySelectorAll('button')]; expect(buttons).toHaveLength(2); expect(box.textContent).toContain('1 of 4')
  await act(async () => { buttons[1].click() }); expect(give).toHaveBeenCalledOnce(); expect(tell).not.toHaveBeenCalled(); await act(async () => { buttons[0].click() }); expect(away).toHaveBeenCalledOnce()
})
it('the last one takes a file, and when all are done nothing is asked', async () => {
  await act(async () => { root.render(<FirstSteps steps={steps(3)} go={{}} titled={false} />) }); expect(box.querySelector('input[type=file]')).toBeTruthy()
  await act(async () => { root.render(<FirstSteps steps={steps(4)} go={{}} titled={false} />) }); expect(box.querySelectorAll('button')).toHaveLength(0); expect(box.textContent).toContain('You have done them all')
})
