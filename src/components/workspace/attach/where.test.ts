import { describe, expect, it } from 'vitest'
import { dayInName } from './where'

describe('the day that a name says', () => {
  it('only when everybody reads the same day', () => {
    for (const n of ['2026-12-09 acta.txt', 'acta_20261209.pdf', 'Acta 09.12.2026.docx', '2026_12_09.pdf', 'parte-2026.12.09.pdf']) expect(dayInName(n), n).toBe('2026-12-09')
    for (const n of ['acta 03-04-2026.pdf', 'plano 20261399.pdf', 'A-1234567890.pdf', '2026-02-30.pdf', 'Informe humedad.pdf', '120261209.pdf', 'v2026.pdf']) expect(dayInName(n), n).toBe('')
  })
})
