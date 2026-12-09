import { describe, it, expect } from 'vitest'
import { buildGateReportHtml, gateBcfTopics, isSafeLogo, type GateReportStrings } from './report'
import type { GateResult } from './gate'

const r: GateResult = {
  kind: 'ifc-quality-gate-result', version: 1, outcome: 'rejected',
  policy: { id: 'pkg', version: 2, fingerprint: 'f'.repeat(64) },
  file: { name: 'A<b>.ifc', sha256: 'a'.repeat(64) },
  evaluatedAt: '2026-12-09T10:00:00.000Z',
  checks: [
    { id: 'score', kind: 'min_score', severity: 'blocking', outcome: 'fail', actual: 50, expected: 70 },
    { id: 'ids', kind: 'ids_pass', severity: 'blocking', outcome: 'waived', actual: 1, expected: 0, waiver: { checkId: 'ids', reason: 'by <design>', by: 'u', at: 'x' } },
    { id: 'naming', kind: 'naming', severity: 'observation', outcome: 'missing', actual: null, expected: 0 },
    { id: 'guids', kind: 'rule_max', severity: 'blocking', outcome: 'pass', actual: 0, expected: 0 },
  ],
  fingerprint: 'c'.repeat(64),
}
const s: GateReportStrings = {
  title: 'Quality gate', outcome: 'Rejected', file: 'File', sha: 'SHA-256', policy: 'Policy', evaluated: 'Evaluated',
  check: 'Check', result: 'Result', measured: 'Measured', severity: 'Severity', fingerprint: 'Fingerprint', disclaimer: 'Not a certification.',
  checkLabel: { score: 'Health Score ≥ 70', ids: 'IDS', naming: 'Naming', guids: 'GUIDs' },
  state: { pass: 'Pass', fail: 'Fail', waived: 'Waived', missing: 'No evidence' },
  sev: { blocking: 'Blocks', observation: 'Observation', review: 'Review' },
  waived: 'Waived: {{reason}}',
}

describe('gate report', () => {
  it('renders outcome, checks, waiver reason, binding and disclaimer, escaped', () => {
    const html = buildGateReportHtml(r, s, { org: 'Studio & Co' })
    expect(html).toContain('Rejected')
    expect(html).toContain('A&lt;b&gt;.ifc')
    expect(html).toContain('Waived: by &lt;design&gt;')
    expect(html).toContain('50 / 70')
    expect(html).toContain('a'.repeat(64))
    expect(html).toContain('v2')
    expect(html).toContain('c'.repeat(64))
    expect(html).toContain('Studio &amp; Co')
    expect(html).toContain('Not a certification.')
    expect(html).not.toContain('<b>')
  })

  it('accepts only small raster logos', () => {
    const png = 'data:image/png;base64,iVBORw0KGgo='
    expect(isSafeLogo(png)).toBe(true)
    expect(isSafeLogo('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false)
    expect(isSafeLogo('data:image/png;base64,AA" onerror="x')).toBe(false)
    expect(isSafeLogo(png, 10)).toBe(false)
    expect(buildGateReportHtml(r, s, { logo: 'javascript:alert(1)' })).not.toContain('javascript:')
    expect(buildGateReportHtml(r, s, { logo: png })).toContain(png)
  })

  it('BCF: one topic per failing or unevidenced check, stable ids', () => {
    const a = gateBcfTopics(r, s)
    expect(a.map((t) => t.labels?.[1])).toEqual(['min_score', 'naming'])
    expect(a[0]).toMatchObject({ topicType: 'Error', priority: 'High', status: 'Open' })
    expect(a[1]).toMatchObject({ topicType: 'Warning' })
    expect(a[0].guid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(gateBcfTopics(r, s)[0].guid).toBe(a[0].guid)
    expect(new Set(a.map((t) => t.guid)).size).toBe(a.length)
  })
})
