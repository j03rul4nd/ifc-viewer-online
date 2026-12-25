import { expect, it } from 'vitest'
import type { Line } from './session'
import { inOneLine } from './Shell'

const line = (o: Partial<Line> = {}): Line => ({ id: 1, name: 'a.ifc', state: 'done', pct: 100, result: { projectId: 'p', deliveryId: 'd' }, ...o }) as Line
const REVIEW = '/workspace/round/p/d/review', PAGE = '/workspace/projects/p'

it('while somebody decides, what is ready does not cover the decision', () => {
  expect(inOneLine([line(), line({ id: 2 })], REVIEW)).toBe(true)
  expect(inOneLine([line({ state: 'working', result: undefined })], REVIEW)).toBe(true)
  expect(inOneLine([line()], PAGE)).toBe(false)
  expect(inOneLine([], REVIEW)).toBe(false)
})
it('what went wrong, or could not be kept, is never made small', () => {
  expect(inOneLine([line(), line({ id: 2, state: 'failed', result: undefined })], REVIEW)).toBe(false)
  expect(inOneLine([line({ result: { projectId: 'p', deliveryId: 'd', kept: false } as Line['result'] })], REVIEW)).toBe(false)
})
