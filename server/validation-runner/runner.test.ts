// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { evaluate, isIdsXml, settings } from './runner'
import { summarizeRules } from './engine'

const model = (name: string) => new Uint8Array(readFileSync(resolve(__dirname, '../../public', name)))

describe('one real file', () => {
  // Through the bundle and in its own process, exactly as it runs in production.
  it('gets the score, the rules and no failed requirement', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ifcvo-test-'))
    try {
      execFileSync(process.execPath, [resolve(__dirname, 'build.mjs')])
      copyFileSync(resolve(__dirname, '../../public/Ifc2x3_Duplex_Architecture.ifc'), join(dir, 'model.ifc')); writeFileSync(join(dir, 'requirements'), '')
      execFileSync(process.execPath, [resolve(__dirname, '../../dist-runner/runner.mjs'), '--evaluate', dir], { stdio: 'ignore' })
      const r = JSON.parse(readFileSync(join(dir, 'outcome.json'), 'utf8'))
      expect(r).toMatchObject({ outcome: 'validated', failed_specs: 0 })
      expect(r.score).toBeGreaterThan(50); expect(r.failed_rules.length).toBeGreaterThan(0)
    } finally { rmSync(dir, { recursive: true }) }
  }, 120_000)
  it('never gets a score when it is cut short or is something else', async () => {
    const m = model('HelloWorld.ifc')
    expect(await evaluate(m.subarray(0, m.length - 400), '')).toMatchObject({ outcome: 'damaged' })
    expect(await evaluate(new TextEncoder().encode('PK zip'), '')).toMatchObject({ outcome: 'invalid_file' })
  })
})

describe('settings and requirements', () => {
  it('never lets a file run past the lease of the API', () => {
    expect(settings({ JOB_TIMEOUT_S: '9999' }).timeoutMs).toBe(840_000)
    expect(settings({ API_URL: 'https://a.example/', POLL_S: 'x' })).toMatchObject({ api: 'https://a.example', pollMs: 10_000 })
  })
  it('only runs IDS when the requirements are IDS XML', () => {
    expect(isIdsXml('<?xml version="1.0"?><ids:ids xmlns:ids="http://standards.buildingsmart.org/IDS">')).toBe(true)
    expect(isIdsXml('<ids xmlns="http://standards.buildingsmart.org/IDS">')).toBe(true)
    expect(isIdsXml('{"min_score":80}')).toBe(false)
  })
})

describe('rule summary for auto-issues', () => {
  it('groups per rule, keeps the worst severity, dedupes GlobalIds and puts errors first', () => {
    const i = (ruleId: string, severity: 'error' | 'warning' | 'info', globalId: string | null) =>
      ({ id: '', ruleId, severity, expressId: 1, globalId, ifcClass: '', elementName: '', message: '', path: [], autoFixable: false })
    const out = summarizeRules([i('A', 'warning', 'g1'), i('A', 'error', 'g1'), i('A', 'warning', 'g2'), i('B', 'warning', null), i('C', 'error', 'g3')])
    expect(out).toEqual([
      { rule_id: 'A', count: 3, severity: 'error', guids: ['g1', 'g2'] },
      { rule_id: 'C', count: 1, severity: 'error', guids: ['g3'] },
      { rule_id: 'B', count: 1, severity: 'warning', guids: [] },
    ])
  })
})
