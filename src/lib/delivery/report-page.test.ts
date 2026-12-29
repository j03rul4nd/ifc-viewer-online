// A report given back: what the page says is compared too, and not only the data inside it.
// The four pages are real ones of the product, saved before pages had a fingerprint of their own (28 Dec 2026).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildSummaryHtml, fingerprintReport, parseReportText, sealReportHtml, summaryToCsv, verifyReport, type ReportIntegrity } from './submission'

const page = (n: string): string => readFileSync(join(__dirname, 'fixtures', `report-${n}.html`), 'utf8')
const says = (html: string): Promise<ReportIntegrity> => verifyReport(parseReportText(html)!, html)
const swap = (s: string, a: string, b: string): string => { expect(s).toContain(a); return s.replace(a, b) }
const FAILS = 'No cumple los requisitos de entrega', MEETS = 'Cumple los requisitos de entrega'

describe('a page of today, with its fingerprint', () => {
  it('comes back as it was, in any language, and after a mail has changed the ends of its lines', async () => {
    for (const n of ['unchanged', 'unchanged-pass']) {
      const h = await sealReportHtml(page(n))
      expect(parseReportText(h)).toEqual(parseReportText(page(n)))
      expect(await says(h)).toBe('intact'); expect(await says(`\uFEFF${h.replace(/\r?\n/g, '\r\n')}\r\n`)).toBe('intact')
    }
  })
  it('one word, one colour or one number of the page changed by hand is found', async () => {
    const h = await sealReportHtml(page('unchanged'))
    expect(await says(swap(h, FAILS, MEETS))).toBe('page-edited')
    expect(await says(swap(h, 'class="verdict fail"', 'class="verdict pass"'))).toBe('page-edited')
    expect(await says(swap(h, '</body>', '<style>.verdict{display:none}</style></body>'))).toBe('page-edited')
    expect(await says(swap(h, '</h1>', '</h1> '))).toBe('page-edited')
  })
  it('its data changed is still found, whatever the page says', async () => {
    expect(await says(swap(await sealReportHtml(page('unchanged')), '"verdict":"fail"', '"verdict":"pass"'))).toBe('edited')
  })
})

describe('a page from before', () => {
  it('is not called edited, and not called whole either', async () => {
    expect(await says(page('unchanged'))).toBe('page-unknown'); expect(await says(page('unchanged-pass'))).toBe('page-unknown')
  })
  it('with the other result painted on it, or with its data changed, is found', async () => {
    expect(await says(page('visible-text-changed'))).toBe('page-edited'); expect(await says(page('hidden-data-changed'))).toBe('edited')
  })
  it('a page that lost its fingerprint is one of those: nothing good is said of it', async () => {
    expect(await says((await sealReportHtml(page('unchanged'))).replace(/ data-page="[0-9a-f]+"/, ''))).toBe('page-unknown')
  })
})

it('the data alone (.json) have no page to compare', async () => {
  const r = parseReportText(page('unchanged'))!, text = JSON.stringify(r, null, 2)
  expect(await verifyReport(parseReportText(text)!, text)).toBe('intact')
  const other = { ...r, verdict: 'pass' as const }
  expect(await verifyReport(other, JSON.stringify(other))).toBe('edited')
  // Written down so that nobody promises more: with a new fingerprint, no check of ours finds it.
  const made = { ...other, fingerprint: await fingerprintReport(other) }
  expect(await verifyReport(made, JSON.stringify(made))).toBe('intact')
})

it('the list for the meeting does not give as good a result whose data were changed', () => {
  const report = parseReportText(page('hidden-data-changed'))!; expect(report.verdict).toBe('pass')
  const row = { report, decision: 'open' as const, integrity: 'edited' as const }
  const words = { title: 'T', packageLine: 'P', counts: 'C', cols: ['a', 'b', 'c', 'd', 'e', 'f'] as [string, string, string, string, string, string], pass: 'MEETS', fail: 'FAILS', edited: 'NOTHING', decisions: { accepted: '', rejected: '', open: '' }, disclaimer: '' }
  const html = buildSummaryHtml([row], words); expect(html).toContain('NOTHING'); expect(html).not.toContain('MEETS')
  expect(buildSummaryHtml([{ ...row, integrity: 'intact' }], words)).toContain('MEETS')
  expect(summaryToCsv([row]).split('\r\n')[1].split(',')[1]).toBe('edited')
})
