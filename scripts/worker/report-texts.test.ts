import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildReportTexts, REPORT_TEXTS_FILE } from './build-report-texts'

describe('cf-worker/report-texts.json', () => {
  const built = buildReportTexts()
  it('is up to date (run: npx tsx scripts/worker/build-report-texts.ts)', () => {
    expect(readFileSync(REPORT_TEXTS_FILE, 'utf8')).toBe(built)
  })
  it('has the same texts in every language, none empty', () => {
    const { langs } = JSON.parse(built) as { langs: Record<string, Record<string, unknown>> }
    const keys = Object.keys(langs.en).sort()
    for (const [lang, texts] of Object.entries(langs)) {
      expect(Object.keys(texts).sort(), lang).toEqual(keys)
      for (const [k, v] of Object.entries(texts)) expect(v, `${lang}.${k}`).toBeTruthy()
    }
  })
})
