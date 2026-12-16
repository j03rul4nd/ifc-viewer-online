// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  accentReadable, bcfAuthorDefault, brandAllowed, brandHtml, contrastRatio, decodeSharedBy, effectiveBrand,
  encodeSharedBy, loadCompanyBrand, normalizeBrand, saveCompanyBrand, textOn, withSharedBy, MAX_LINK_LOGO, type KvStore,
} from './company-brand'
import { buildMatrixHtml, type MatrixStrings } from '../tender/matrix'
import { newRegister } from '../tender/register'
import { buildGateReportHtml, type GateReportStrings } from '../quality-gate/report'
import type { GateResult } from '../quality-gate/gate'

const LOGO = 'data:image/png;base64,iVBORw0KGgo='
const BRAND = { name: 'Estudio Norte', logo: LOGO, accent: '#1f4e79', footer: 'Calle Mayor 1 · Madrid' }

function mem(): KvStore {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v) }, removeItem: (k) => { m.delete(k) } }
}

describe('company brand: storage and cleaning', () => {
  it('round-trips through the store and cleans untrusted input', () => {
    const s = mem()
    expect(saveCompanyBrand({ ...BRAND, name: '  Estudio   Norte  ' }, s)).toEqual(BRAND)
    expect(loadCompanyBrand(s)).toEqual(BRAND)
    expect(normalizeBrand({ name: 'X', logo: 'data:image/svg+xml;base64,PHN2Zz4=', accent: 'red', footer: '' })).toEqual({ name: 'X' })
    expect(normalizeBrand({ name: '' })).toBeNull()
    saveCompanyBrand(null, s)
    expect(loadCompanyBrand(s)).toBeNull()
  })

  it('applies only on a plan that includes W7', () => {
    expect(brandAllowed('free')).toBe(false)
    expect(brandAllowed('pro')).toBe(false)
    expect(brandAllowed('reception')).toBe(true)
    expect(effectiveBrand('free', BRAND)).toBeNull()
    expect(effectiveBrand('reception', BRAND)).toEqual(BRAND)
    expect(effectiveBrand('reception', null)).toBeNull()
  })
})

describe('company brand: contrast of text on the accent', () => {
  it('picks the readable ink', () => {
    expect(textOn('#1f4e79')).toBe('#ffffff')
    expect(textOn('#ffe066')).toBe('#111111')
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0)
  })
  it('flags accents where neither ink reaches AA', () => {
    expect(accentReadable('#1f4e79')).toBe(true)
    expect(accentReadable('#ffe066')).toBe(true)
    expect(accentReadable('#777777')).toBe(false)
  })
})

const MS: MatrixStrings = {
  sheet: 'Matrix', title: 'Compliance matrix', generated: 'Generated',
  columns: { id: 'ID', ref: 'Clause', text: 'Requirement', source: 'Source', category: 'Category', method: 'Verified by', owner: 'Owner', due: 'Due', status: 'Status', evidence: 'Evidence', sha: 'SHA-256', date: 'Date', note: 'Note' },
  status: { open: 'Open', in_progress: 'In progress', met: 'Met', not_met: 'Not met', waived: 'Waived', not_applicable: 'N/A' },
  method: { ids: 'IDS', naming: 'Name', gate: 'Gate', manual: 'Manual', document: 'Document' },
  category: { model_data: 'Model data', naming: 'Naming', quality: 'Quality', coordination: 'Coordination', delivery: 'Delivery', document: 'Document', other: 'Other' },
  totals: '{{total}} · {{met}} met', footer: 'Not a certificate.',
}
const GS = {
  title: 'Gate', outcome: 'Approved', file: 'File', sha: 'SHA', policy: 'Policy', evaluated: 'Evaluated', check: 'Check', result: 'Result',
  measured: 'Measured', severity: 'Severity', fingerprint: 'Fingerprint', disclaimer: 'Disclaimer', checkLabel: {},
  state: { pass: 'Pass', fail: 'Fail', waived: 'Waived', missing: 'Missing' }, sev: { blocking: 'Blocking', observation: 'Obs', review: 'Review' }, waived: '{{reason}}',
} as GateReportStrings
const GR = { outcome: 'approved', checks: [], policy: { id: 'p', version: 1, fingerprint: 'abcdef0123456789' }, evaluatedAt: '2026-12-10', fingerprint: 'ff', file: { name: 'a.ifc', sha256: '00' } } as unknown as GateResult

describe('free tool output stays unbranded exactly as today', () => {
  const matrix = buildMatrixHtml(newRegister('EIR'), MS, new Date('2026-12-10'))
  const gate = buildGateReportHtml(GR, GS, {}, 'en')

  it('a free plan leaves every printed page byte-for-byte unchanged', () => {
    const b = effectiveBrand('free', BRAND)
    expect(brandHtml(matrix, b)).toBe(matrix)
    expect(brandHtml(gate, b)).toBe(gate)
    expect(withSharedBy('https://x.test/#scene=abc', b)).toBe('https://x.test/#scene=abc')
    expect(bcfAuthorDefault(null, b, 'IFC Viewer')).toBe('IFC Viewer')
    expect(bcfAuthorDefault('', b, 'IFC Viewer')).toBe('')
  })

  it('a team plan prints logo, name, accent with readable text and footer', () => {
    const out = brandHtml(matrix, effectiveBrand('reception', BRAND))
    expect(out).toContain('Estudio Norte')
    expect(out).toContain(LOGO)
    expect(out).toContain('background:#1f4e79;color:#ffffff')
    expect(out).toContain('Calle Mayor 1 · Madrid')
    expect(out.indexOf('company-brand')).toBeLessThan(out.indexOf('<h1>'))
    expect(brandHtml(gate, BRAND)).toContain('company-footer')
  })

  it('escapes the name and footer', () => {
    const out = brandHtml(matrix, { name: '<script>x</script>', footer: 'a & b' })
    expect(out).not.toContain('<script>x')
    expect(out).toContain('a &amp; b')
  })
})

describe('BCF author and the "Shared by" link', () => {
  it('the typed author wins, then the company', () => {
    expect(bcfAuthorDefault('Ana', BRAND, 'IFC Viewer')).toBe('Ana')
    expect(bcfAuthorDefault('  ', BRAND, 'IFC Viewer')).toBe('Estudio Norte')
  })

  it('carries name, accent and a small logo; drops a big one', () => {
    expect(decodeSharedBy(encodeSharedBy(BRAND))).toEqual({ name: 'Estudio Norte', logo: LOGO, accent: '#1f4e79' })
    const big = `data:image/png;base64,${'A'.repeat(MAX_LINK_LOGO)}`
    expect(decodeSharedBy(encodeSharedBy({ ...BRAND, logo: big }))).toEqual({ name: 'Estudio Norte', accent: '#1f4e79' })
  })

  it('adds by= before the fragment and rejects junk', () => {
    const link = withSharedBy('https://x.test/?a=1#scene=abc', BRAND)
    expect(link).toMatch(/^https:\/\/x\.test\/\?a=1&by=[\w-]+#scene=abc$/)
    expect(withSharedBy('https://x.test/#scene=abc', BRAND)).toMatch(/^https:\/\/x\.test\/\?by=/)
    expect(decodeSharedBy('not-base64!!')).toBeNull()
    expect(decodeSharedBy(encodeSharedBy({ name: '', logo: LOGO }))).toBeNull()
  })
})
