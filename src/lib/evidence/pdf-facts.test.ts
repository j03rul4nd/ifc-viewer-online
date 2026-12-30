// @vitest-environment node
import { expect, it } from 'vitest'
import { pdfDay } from './pdf-facts'

it('the day that a PDF says it was made, in its own hour or in the one of here', () => {
  expect(pdfDay("D:20261227104200+01'00'")).toBe('2026-12-27T09:42:00.000Z'); expect(pdfDay('D:20261227104200Z')).toBe('2026-12-27T10:42:00.000Z'); expect(pdfDay("D:20261227104200-05'30'")).toBe('2026-12-27T16:12:00.000Z')
  expect(pdfDay('D:20261227')).toBe(new Date(2026, 11, 27).toISOString()); expect(pdfDay('D:2026')).toBe(new Date(2026, 0, 1).toISOString())
})
it('what is no day says nothing', () => { for (const x of ['', 'yesterday', 'D:00000000', undefined, 12]) expect(pdfDay(x)).toBeNull() })
