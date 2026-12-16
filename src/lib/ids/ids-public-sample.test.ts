// The sample IDS linked from the blog (public/samples/ids/) must stay valid:
// readers download it and run it here and in other checkers.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { parseIds } from './ids-parser'

describe('public sample IDS', () => {
  it('subcontractor-delivery-baseline.ids parses into five specifications with entity applicability', () => {
    const xml = readFileSync('public/samples/ids/subcontractor-delivery-baseline.ids', 'utf8')
    const doc = parseIds(xml)
    expect(doc.specifications).toHaveLength(5)
    for (const s of doc.specifications) {
      expect(s.applicability.some((f) => f.kind === 'entity'), s.name).toBe(true)
      expect(s.requirements.length, s.name).toBeGreaterThan(0)
    }
  })
})
