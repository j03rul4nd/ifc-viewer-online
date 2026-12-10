// Knowledge packs (src/knowledge/) must pass the build-time validator.
// Lives in scripts/ because it reads files with node:fs (see colour-guard.test.ts).
import { describe, it, expect } from 'vitest'
import path from 'node:path'
// @ts-expect-error plain .mjs helper, no types
import { runFromRepo, validateKnowledge, readPacks, readRuleIds } from './validate-knowledge.mjs'
import fs from 'node:fs'

const ROOT = path.resolve(__dirname, '..')
const NOW = new Date('2026-12-09T12:00:00Z')

type Result = { errors: string[]; warnings: string[]; stats: Record<string, number> }

function base() {
  const files = readPacks(path.join(ROOT, 'src/knowledge')) as { rel: string; text: string }[]
  const ruleIds = readRuleIds(fs.readFileSync(path.join(ROOT, 'src/workers/validator.worker.ts'), 'utf8'))
  const loc = (l: string) => JSON.parse(fs.readFileSync(path.join(ROOT, `src/locales/${l}/context-why.json`), 'utf8'))
  return { files, ruleIds, locales: { en: loc('en'), es: loc('es') } }
}
function mutate(rel: string, fn: (d: any) => void) {
  const b = base()
  b.files = b.files.map((f) => {
    if (f.rel !== rel) return f
    const d = JSON.parse(f.text); fn(d)
    return { rel, text: JSON.stringify(d) }
  })
  return validateKnowledge({ ...b, now: NOW }) as Result
}

describe('knowledge packs', () => {
  it('the shipped packs validate with no errors', () => {
    const r = runFromRepo(ROOT) as Result
    expect(r.errors).toEqual([])
    expect(r.stats.types).toBeGreaterThanOrEqual(10)
    expect(r.stats.countries).toBe(7)
    expect(r.stats.kMapped + r.stats.kAdvisory).toBe(30)
  })

  it('fails on a ruleId the worker does not emit', () => {
    const r = mutate('catalogue.json', (d) => { d.entries[0].ruleIds = ['RULE_DOES_NOT_EXIST'] })
    expect(r.errors.join('\n')).toMatch(/RULE_DOES_NOT_EXIST not emitted/)
  })

  it('fails on a missing i18n key', () => {
    const r = mutate('types/road.json', (d) => { d.nameKey = 'type.road.missing' })
    expect(r.errors.join('\n')).toMatch(/"type\.road\.missing" missing in en/)
  })

  it('fails on unknown source and malformed date', () => {
    expect(mutate('tools/tekla.json', (d) => { d.quirks[0].sources = ['ghost'] }).errors.join('\n')).toMatch(/unknown source "ghost"/)
    expect(mutate('sources.json', (d) => { d.sources['iso-16739-2024'].date = '2024/03' }).errors.join('\n')).toMatch(/not YYYY-MM-DD/)
  })

  it('fails when a pack is more than 18 months stale, warns after 400 days', () => {
    expect(mutate('national/UK.json', (d) => { d.reviewedAt = '2025-05-01' }).errors.join('\n')).toMatch(/older than 18 months/)
    const warn = mutate('national/UK.json', (d) => { d.reviewedAt = '2025-10-01' })
    expect(warn.errors).toEqual([])
    expect(warn.warnings.join('\n')).toMatch(/national\/UK\.json: reviewedAt/)
  })

  it('fails when an unverified source raises a multiplier or an unverified K-id is above info', () => {
    expect(mutate('types/steel_structure.json', (d) => { d.multipliers[0].factor = 2 }).errors.join('\n')).toMatch(/factor > 1 needs a verified source/)
    expect(mutate('types/steel_structure.json', (d) => { d.multipliers[0].factor = 5 }).errors.join('\n')).toMatch(/outside \[0\.25, 3\]/)
    expect(mutate('catalogue.json', (d) => { d.entries[1].severityByGroup.I = 'E' }).errors.join('\n')).toMatch(/K02: unverified entry may only be info-level/)
  })

  it('fails when verified=true has no verified source', () => {
    // Point the entry at a source that is itself unverified, so the test does
    // not depend on which quirks happen to be verified in the shipped pack.
    const r = mutate('tools/tekla.json', (d) => {
      d.quirks[0].verified = true
      d.quirks[0].sources = ['allplan-support']
    })
    expect(r.errors.join('\n')).toMatch(/verified=true but no verified source/)
  })

  it('ships discipline signatures for the ISO 19650 role codes and expectations per project type', () => {
    const files = base().files
    const dis = JSON.parse(files.find((f) => f.rel === 'disciplines.json')!.text)
    const exp = JSON.parse(files.find((f) => f.rel === 'project-expectations.json')!.text)
    for (const c of ['A', 'S', 'M', 'E', 'P', 'C', 'L']) expect(dis.roleCodes[c]).toBeDefined()
    expect(dis.roleCodes.S.discipline).toBe('structure')
    for (const t of ['healthcare', 'education', 'residential', 'bridge', 'road', 'industrial_plant']) expect(exp.projectTypes[t].length).toBeGreaterThan(0)
  })

  it('fails on unknown disciplines, unknown project types and role codes that map elsewhere', () => {
    expect(mutate('disciplines.json', (d) => { d.roleCodes.A.discipline = 'ghost' }).errors.join('\n')).toMatch(/role code A: unknown discipline ghost/)
    expect(mutate('disciplines.json', (d) => { d.roleCodes.A.discipline = 'structure' }).errors.join('\n')).toMatch(/architecture: role code A maps elsewhere/)
    expect(mutate('disciplines.json', (d) => { d.disciplines[0].sources = [] }).errors.join('\n')).toMatch(/needs at least one source/)
    expect(mutate('project-expectations.json', (d) => { d.projectTypes.castle = [] }).errors.join('\n')).toMatch(/castle: no types\/castle\.json pack/)
    expect(mutate('project-expectations.json', (d) => { d.projectTypes.healthcare[0].discipline = 'ghost' }).errors.join('\n')).toMatch(/unknown discipline ghost/)
  })

  it('only verified sources may raise an expected discipline above info', () => {
    const r = mutate('project-expectations.json', (d) => { d.projectTypes.healthcare[2].severity = 'W' })
    expect(r.errors.join('\n')).toMatch(/healthcare\[2\]: unverified expectation may only be info-level/)
    const fake = mutate('project-expectations.json', (d) => { const x = d.projectTypes.healthcare[2]; x.severity = 'W'; x.verified = true })
    expect(fake.errors.join('\n')).toMatch(/verified=true but no verified source/)
  })

  it('applies the staleness check and size budget to the new packs', () => {
    expect(mutate('disciplines.json', (d) => { d.reviewedAt = '2025-05-01' }).errors.join('\n')).toMatch(/disciplines\.json: reviewedAt .* older than 18 months/)
    expect(mutate('project-expectations.json', (d) => { d.padding = 'x'.repeat(9000) }).errors.join('\n')).toMatch(/> 8 KB budget/)
  })
})
