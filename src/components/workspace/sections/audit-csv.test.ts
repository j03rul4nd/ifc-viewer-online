import { describe, expect, it } from 'vitest'
import { auditCsv } from './audit-csv'

describe('auditCsv', () => {
  it('quotes, escapes and defuses formulas', () => {
    const csv = auditCsv([{ type: 'version_published', actor_id: '=HYPERLINK("x")', from: 'shared', to: 'published', details: { note: 'a "b"' }, at: '2026-12-01T10:00:00Z' }])
    const [head, row] = csv.trim().split('\r\n')
    expect(head).toBe('"at","type","actor_id","from","to","details"')
    expect(row).toContain(`"'=HYPERLINK(""x"")"`)
    expect(row).toContain('"{""note"":""a \\""b\\""""}"')
  })
  it('null actor is empty', () => {
    expect(auditCsv([{ type: 't', actor_id: null, from: null, to: null, details: {}, at: 'a' }])).toContain('"a","t","","",""')
  })
})
