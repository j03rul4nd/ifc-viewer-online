import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  buildDeliveryUrl, packageFileName, packageFromHash, packageId, packageToJson, parsePackageText,
  DELIVERY_PACKAGE_FORMAT,
} from './package'
import {
  buildReportHtml, buildSubmissionReport, csvCell, fixHints, parseReportText, summaryToCsv, verifyReport,
  type ReportStrings, type SubmissionInput,
} from './submission'
import { isoPreset, checkNaming } from '../requirements/iso-naming'
import type { RequirementsPayload } from '../requirements/requirements-link'
import type { ValidationIssue, ValidationResult } from '../../types'
import type { IdsResult } from '../ids/ids-types'

const IDS = '<?xml version="1.0"?><ids xmlns="http://standards.buildingsmart.org/IDS"><info><title>Doors rated</title></info><specifications/></ids>'
const naming = isoPreset(['Project', 'Originator', 'Volume', 'Level', 'Type', 'Role', 'Number'])

const payload: RequirementsPayload = { v: 1, t: 'Structural model, stage 2', i: 'Constructora Pérez', s: 70, p: 'basic', x: IDS, xn: 'doors.ids', n: { ...naming, st: undefined, rv: undefined } }

function issue(ruleId: string, severity: ValidationIssue['severity']): ValidationIssue {
  return { id: Math.random().toString(36), ruleId, severity, expressId: 1, globalId: null, ifcClass: 'IfcWall', elementName: 'W', message: 'm', path: [], autoFixable: false }
}
function validation(issues: ValidationIssue[]): ValidationResult {
  return { issues, stats: { total: issues.length, errors: 0, warnings: 0, info: 0, byRule: {} }, durationMs: 1 }
}
const idsResult = (failed: number): IdsResult => ({
  totalSpecs: 2, passedSpecs: 2 - failed, failedSpecs: failed, naSpecs: 0, score: 50,
  specs: [
    { name: 'Doors have FireRating', status: failed ? 'fail' : 'pass', applicableCount: 4, passedCount: failed ? 1 : 4, failedCount: failed ? 3 : 0, failures: [], unsupported: [] },
    { name: 'Walls named', status: 'pass', applicableCount: 2, passedCount: 2, failedCount: 0, failures: [], unsupported: [] },
  ],
})

function input(over: Partial<SubmissionInput> = {}): SubmissionInput {
  return {
    fileName: 'BCN-IVO-ZZ-XX-M3-S-0001.ifc', fileSha256: 'a'.repeat(64), fileSize: 1234,
    payload, packageId: 'pkg', validation: validation([]), ids: idsResult(0),
    naming: checkNaming(payload.n!, 'BCN-IVO-ZZ-XX-M3-S-0001.ifc'),
    checkedAt: '2026-12-04T10:00:00.000Z', app: 'test', ...over,
  }
}

describe('requirements package', () => {
  it('round-trips through the package file', () => {
    const text = packageToJson(payload, new Date('2026-12-04T00:00:00Z'))
    expect(JSON.parse(text).format).toBe(DELIVERY_PACKAGE_FORMAT)
    const parsed = parsePackageText(text)
    expect(parsed).toEqual({ ok: true, payload, source: 'package' })
  })

  it('accepts a bare IDS as a package that asks for that IDS', () => {
    const parsed = parsePackageText(IDS, 'doors.ids')
    expect(parsed.ok && parsed.payload.t).toBe('Doors rated')
    expect(parsed.ok && parsed.payload.x).toBe(IDS)
    expect(parsed.ok && parsed.source).toBe('ids')
  })

  it('accepts a bare link payload, rejects junk and future versions', () => {
    expect(parsePackageText(JSON.stringify(payload)).ok).toBe(true)
    expect(parsePackageText('')).toEqual({ ok: false, reason: 'empty' })
    expect(parsePackageText('hello')).toEqual({ ok: false, reason: 'unknown-format' })
    expect(parsePackageText('<html></html>')).toEqual({ ok: false, reason: 'unknown-format' })
    expect(parsePackageText(JSON.stringify({ format: DELIVERY_PACKAGE_FORMAT, version: 9, requirements: payload })).ok).toBe(false)
    expect(parsePackageText(JSON.stringify({ v: 1, t: 'Nothing asked' }))).toEqual({ ok: false, reason: 'no-requirement' })
  })

  it('encodes into a /delivery/ link and decodes back', async () => {
    const r = await buildDeliveryUrl('https://www.ifcvieweronline.eu/', payload)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.url.startsWith('https://www.ifcvieweronline.eu/delivery/#r=')).toBe(true)
    expect(await packageFromHash(new URL(r.url).hash)).toEqual(payload)
    expect(await packageFromHash('#x=1')).toBeNull()
  })

  it('refuses a link too long for mail clients', async () => {
    const big = { ...payload, x: IDS.replace('<specifications/>', `<specifications>${Array.from({ length: 4000 }, (_, i) => `<!-- ${i}-${Math.random()} -->`).join('')}</specifications>`) }
    expect(await buildDeliveryUrl('https://x.eu', big)).toEqual({ ok: false, reason: 'too-long' })
    expect(await buildDeliveryUrl('https://x.eu', { v: 1, t: 'x' })).toEqual({ ok: false, reason: 'no-requirement' })
  })

  it('names files and ids stably', async () => {
    expect(packageFileName('Modelo estructural, fase 2')).toBe('Modelo-estructural-fase-2.ifcreq.json')
    expect(packageFileName('***')).toBe('requirements.ifcreq.json')
    const a = await packageId(payload)
    expect(a).toMatch(/^[0-9a-f]{16}$/)
    expect(await packageId({ ...payload })).toBe(a)
    expect(await packageId({ ...payload, s: 71 })).not.toBe(a)
  })
})

describe('submission check results', () => {
  it('passes when every requirement is met', async () => {
    const r = await buildSubmissionReport(input())
    expect(r.verdict).toBe('pass')
    expect(r.score).toEqual({ state: 'pass', value: 100, min: 70, profile: 'basic' })
    expect(r.ids?.state).toBe('pass')
    expect(r.naming?.state).toBe('pass')
    expect(await verifyReport(r)).toBe('intact')
  })

  it('fails on IDS, naming or score, listing failing specs and fix hints', async () => {
    const issues = [issue('RULE_MISSING_STOREY', 'error'), ...Array.from({ length: 40 }, () => issue('RULE_EMPTY_NAME', 'warning')), issue('RULE_X', 'info')]
    const r = await buildSubmissionReport(input({
      fileName: 'model.ifc', naming: checkNaming(payload.n!, 'model.ifc'),
      validation: validation(issues), ids: idsResult(1),
    }))
    expect(r.verdict).toBe('fail')
    expect(r.ids?.failing).toEqual([{ name: 'Doors have FireRating', failed: 3, applicable: 4 }])
    expect(r.naming?.state).toBe('fail')
    expect(r.naming?.issues.length).toBeGreaterThan(0)
    expect(r.fixes.map((f) => f.ruleId)).toEqual(['RULE_MISSING_STOREY', 'RULE_EMPTY_NAME'])
    expect(r.score!.value).toBeLessThan(100)
  })

  it('never says "meets" for a check that could not run', async () => {
    const r = await buildSubmissionReport(input({ ids: null, idsError: true }))
    expect(r.verdict).toBe('fail')
    expect(r.ids).toMatchObject({ state: 'fail', error: true })
    const v = await buildSubmissionReport(input({ validation: null, validationError: true }))
    expect(v.verdict).toBe('fail')
    expect(v.score).toMatchObject({ state: 'fail', value: null })
  })

  it('orders fix hints errors first, then by count, capped', () => {
    const issues = [issue('B', 'warning'), issue('B', 'warning'), issue('A', 'warning'), issue('C', 'error')]
    expect(fixHints(validation(issues))).toEqual([
      { ruleId: 'C', severity: 'error', count: 1 }, { ruleId: 'B', severity: 'warning', count: 2 }, { ruleId: 'A', severity: 'warning', count: 1 },
    ])
    expect(fixHints(validation(issues), 1)).toHaveLength(1)
    expect(fixHints(null)).toEqual([])
  })

  it('does not count a finding about the file as one more element', () => {
    const file = { ...issue('RULE_NO_GEOMETRY', 'error'), expressId: 0 }
    const walls = Array.from({ length: 12 }, () => issue('RULE_NO_GEOMETRY', 'warning'))
    expect(fixHints(validation([file, ...walls]))).toEqual([{ ruleId: 'RULE_NO_GEOMETRY', severity: 'error', count: 12 }])
    expect(fixHints(validation([file]))[0].count).toBe(1)
  })

  it('detects an edited report', async () => {
    const r = await buildSubmissionReport(input({ ids: idsResult(1) }))
    expect(await verifyReport({ ...r, verdict: 'pass' })).toBe('edited')
  })

  it('round-trips the report through its HTML and JSON', async () => {
    const r = await buildSubmissionReport(input({ fileName: 'a</script><b>.ifc' }))
    const strings: ReportStrings = {
      docTitle: 'Delivery check', from: 'Requested by {issuer}', verdictPass: 'Meets', verdictFail: 'Does not meet',
      requirement: 'R', result: 'Res', scoreLine: 'Health Score {value} (min {min})', idsLine: '{name}: {passed}/{total}',
      idsError: 'IDS could not run', namingLine: 'Name {name}', namingPass: 'ok', namingFail: 'ko', failingSpecs: 'Failing', failsOf: 'not met: {failed} of {total}', noneFound: 'none found',
      fixHeading: 'Fix', improveHeading: 'Could be better', noFixes: 'None', elements: '{count} elements', file: 'File', fileHash: 'SHA-256', checked: 'Checked',
      fingerprint: 'Fingerprint', verifyNote: 'v', disclaimer: 'd', namingIssues: [], fixText: {},
    }
    const html = buildReportHtml(r, strings)
    expect(html).not.toContain('a</script><b>.ifc')
    expect(html).toContain('Constructora Pérez')
    expect(parseReportText(html)).toEqual(r)
    expect(parseReportText(JSON.stringify(r))).toEqual(r)
    expect(parseReportText('{"kind":"other"}')).toBeNull()
    expect(parseReportText('<html></html>')).toBeNull()
  })

  it('says how many do not meet it in words, and does not tell to correct what passes', async () => {
    const said = (l: string): ReportStrings => { const d = JSON.parse(readFileSync(`src/locales/${l}/delivery.json`, 'utf8')).report; return { ...d, namingIssues: [], fixText: {} } }
    const fixes = [{ ruleId: 'RULE_MISSING_MATERIAL', severity: 'warning' as const, count: 2 }]
    const ids = { state: 'fail' as const, name: 'puertas.ids', passed: 0, failed: 1, na: 0, total: 1, failing: [{ name: 'La puerta dice cuánto aguanta al fuego', failed: 3, applicable: 14 }] }
    const r = await buildSubmissionReport(input())
    const bad = buildReportHtml({ ...r, verdict: 'fail', ids, fixes }, said('es'), 'es'), good = buildReportHtml({ ...r, verdict: 'pass', ids: undefined, fixes }, said('es'), 'es')
    expect(bad).toContain('puertas: requisitos cumplidos, 0 de 1'); expect(bad).toContain('La puerta dice cuánto aguanta al fuego — sin cumplir: 3 de 14'); expect(bad).not.toContain('3/14'); expect(bad).toContain('Qué corregir')
    expect(good).toContain('Lo que aún se puede mejorar'); expect(good).not.toContain('Qué corregir')
    // Turned down by its requirements alone: "no rule found problems" under a red result would contradict it.
    const only = buildReportHtml({ ...r, verdict: 'fail', ids, fixes: [] }, said('es'), 'es'), clean = buildReportHtml({ ...r, verdict: 'pass', ids: undefined, fixes: [] }, said('es'), 'es')
    expect(only).not.toContain('Ninguna regla encontró problemas'); expect(only).not.toContain('Qué corregir'); expect(only).toContain('sin cumplir: 3 de 14'); expect(clean).toContain('Ninguna regla encontró problemas')
    for (const l of ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']) { const t = buildReportHtml({ ...r, verdict: 'fail', ids, fixes }, said(l), l); expect(t.split('<script')[0]).not.toMatch(/undefined|\{(failed|total|passed|name)\}/); expect(said(l).improveHeading).toBeTruthy() }
  })

  it('writes a spreadsheet-safe summary CSV', async () => {
    const r = await buildSubmissionReport(input({ fileName: '=cmd.ifc' }))
    const csv = summaryToCsv([{ report: r, decision: 'accepted', integrity: 'intact' }])
    const [head, row] = csv.trim().split('\r\n')
    expect(head.split(',')[0]).toBe('file')
    expect(row.startsWith("'=cmd.ifc,pass,accepted,100,70")).toBe(true)
    expect(csvCell('a,"b"')).toBe('"a,""b"""')
    expect(csvCell(null)).toBe('')
  })
})
