// Builds cf-worker/report-texts.json: every text the public report page
// (/r?d=…&lang=es) needs, per language. The Worker cannot import the app's
// modules, so this file is the one copy it reads. Run after changing a rule, its
// guidance or the `shared` / `results` texts of validation.json:
//
//   npx tsx scripts/worker/build-report-texts.ts
//
// report-texts.test.ts fails when the file is out of date.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { RULE_COUNT, RULE_METADATA, OPTIONAL_RULE_METADATA, getRuleLabel, getRuleRemediation } from '../../src/types'
import { fixGuidePath } from '../../src/lib/fix-guide-url'
import { REPORT_PAGE_LANGS, REPORT_PAGE_TEXTS } from './report-page-texts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const REPORT_TEXTS_FILE = path.join(ROOT, 'cf-worker/report-texts.json')

export function buildReportTexts(): string {
  const ruleIds = [...Object.keys(RULE_METADATA), ...Object.keys(OPTIONAL_RULE_METADATA)]
  const langs = Object.fromEntries(REPORT_PAGE_LANGS.map((lang, i) => {
    const v = JSON.parse(readFileSync(path.join(ROOT, `src/locales/${lang}/validation.json`), 'utf8')) as {
      shared: Record<string, string>; results: Record<string, string>
    }
    const r = v.results
    return [lang, {
      ...v.shared,
      ...Object.fromEntries(Object.entries(REPORT_PAGE_TEXTS).map(([k, row]) => [k, row[i]])),
      noIssues: r.noIssues,
      errorsOne: r.errors, errorsMany: r.errors_other ?? r.errors,
      warningsOne: r.warnings, warningsMany: r.warnings_other ?? r.warnings,
      infoCount: r.info,
      rules: Object.fromEntries(ruleIds.map((id) => [id, [
        getRuleLabel(id, lang),
        getRuleRemediation(id, lang)?.summary ?? '',
        getRuleRemediation(id, lang) ? fixGuidePath(id, lang) : '',
      ]])),
    }]
  }))
  return JSON.stringify({ ruleCount: RULE_COUNT, langs }, null, 1) + '\n'
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(REPORT_TEXTS_FILE, buildReportTexts())
  console.log('wrote', path.relative(ROOT, REPORT_TEXTS_FILE))
}
