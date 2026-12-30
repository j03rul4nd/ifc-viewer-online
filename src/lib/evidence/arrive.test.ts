import { expect, it } from 'vitest'
import { DrawingImportError } from '../drawing/import-file'
import { lateOf } from './arrive'

it('a part of the app that did not come is not a fault of the file', () => {
  const late = new TypeError('Failed to fetch dynamically imported module: https://x/assets/a.js')
  expect([lateOf(late, false), lateOf(late, true)]).toEqual(['no-net', 'reload'])
  // As pdf.js says it when its worker did not come, inside of our own error.
  expect(lateOf(new DrawingImportError('pdfBroken', 'Setting up fake worker failed: "Failed to fetch dynamically imported module"'), true)).toBe('reload')
  expect(lateOf(new DrawingImportError('pdfBroken', 'Invalid PDF structure.'), false)).toBeNull(); expect(lateOf(undefined, false)).toBeNull()
})
