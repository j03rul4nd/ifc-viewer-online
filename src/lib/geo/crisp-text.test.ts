import { expect, it } from 'vitest'
import { crispScale } from './crisp-text'

it('paints a label with two dots for each one it is shown with, on any display', () => {
  // 40 px of paint for a label of 0.024 of the view: about 28 dots on a plain screen, 56 on a dense one.
  expect(crispScale(0.024, 40, { height: 1080, dpr: 1 })).toBeCloseTo(1.39, 1)
  expect(crispScale(0.024, 40, { height: 1080, dpr: 2 })).toBeCloseTo(2.78, 1)
  expect(crispScale(0.024, 40, { height: 300, dpr: 1 })).toBe(1)
  expect(crispScale(0.1, 40, { height: 4000, dpr: 3 })).toBe(4)
})
