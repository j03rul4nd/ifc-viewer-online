// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { evaluate, hasRoom, hostFreeMb, isIdsXml, runOnce, settings } from './runner'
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
  it('is asked what its project asks for: the same rules and the same requirements as in the browser', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ifcvo-test-'))
    const ask = (profile: string, requirements = '') => {
      writeFileSync(join(dir, 'profile'), profile); writeFileSync(join(dir, 'requirements'), requirements)
      execFileSync(process.execPath, [resolve(__dirname, '../../dist-runner/runner.mjs'), '--evaluate', dir], { stdio: 'ignore' })
      return JSON.parse(readFileSync(join(dir, 'outcome.json'), 'utf8')) as { score: number; failed_specs: number; failed_spec_names: string[]; failed_rules: { rule_id: string }[] }
    }
    try {
      if (!existsSync(resolve(__dirname, '../../dist-runner/runner.mjs'))) execFileSync(process.execPath, [resolve(__dirname, 'build.mjs')])
      copyFileSync(resolve(__dirname, '../../public/Ifc2x3_Duplex_Architecture.ifc'), join(dir, 'model.ifc'))
      const usual = ask(''), quality = ask('quality')
      expect(ask('not-one-of-ours').score).toBe(usual.score)
      expect(quality.score).not.toBe(usual.score)
      expect(quality.failed_rules.length).toBeLessThan(usual.failed_rules.length)
      // A rule for IFC4 about all the services: in this IFC2x3 file they have another name. It is looked at, and named when it fails.
      const names = ['IFCPIPESEGMENT', 'IFCPIPEFITTING', 'IFCDUCTSEGMENT', 'IFCDUCTFITTING', 'IFCCABLESEGMENT', 'IFCVALVE', 'IFCPUMP', 'IFCAIRTERMINAL', 'IFCSANITARYTERMINAL', 'IFCLIGHTFIXTURE', 'IFCFURNITURE']
      const ids = `<ids xmlns="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema"><info><title>t</title></info><specifications><specification name="Equipment has its code" ifcVersion="IFC4"><applicability minOccurs="0" maxOccurs="unbounded"><entity><name><xs:restriction base="xs:string">${names.map((n) => `<xs:enumeration value="${n}"/>`).join('')}</xs:restriction></name></entity></applicability><requirements><attribute><name><simpleValue>Tag</simpleValue></name><value><simpleValue>never-this</simpleValue></value></attribute></requirements></specification></specifications></ids>`
      expect(ask('', ids)).toMatchObject({ failed_specs: 1, failed_spec_names: ['Equipment has its code'] })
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

describe('a file over the limit of this server', () => {
  it('is never called a bad file: that would reject a good delivery', async () => {
    let said: unknown = null
    const api = createServer((q, r) => {
      let body = ''
      q.on('data', (c) => { body += c }).on('end', () => {
        if (q.url!.endsWith('/result')) said = JSON.parse(body)
        r.setHeader('content-type', 'application/json')
        r.end(JSON.stringify({ job: { id: 'j', attempt: 1, file_hash: '', size_bytes: 400 * 1024 ** 2, min_score: 70 }, file_url: 'http://127.0.0.1:9/', requirements: '' }))
      })
    })
    await new Promise<void>((done) => api.listen(0, '127.0.0.1', done))
    try {
      await runOnce(settings({ API_URL: `http://127.0.0.1:${(api.address() as AddressInfo).port}`, RUNNER_TOKEN: 'x', MAX_FILE_MB: '300' }), () => {})
      expect(said).toEqual({ outcome: 'retry', reason: 'larger than the 300 MB this server takes' })
    } finally { api.close() }
  })
})

describe('a computer shared with others', () => {
  const host = (text: string) => { const f = join(mkdtempSync(join(tmpdir(), 'ifcvo-host-')), 'meminfo'); writeFileSync(f, text); return f }
  const busy = host('MemTotal: 3460000 kB\nMemAvailable:  1024000 kB\n'), quiet = host('MemTotal: 3460000 kB\nMemAvailable:  2560000 kB\n')
  it('reads what the host has available', async () => {
    expect(await hostFreeMb(busy)).toBe(1000)
    expect(await hostFreeMb('/nowhere/meminfo')).toBeNull()
  })
  it('has room with no limit, and none when the host is full or cannot be read', async () => {
    expect(await hasRoom({ minFreeMb: 0, meminfo: '/nowhere/meminfo' })).toBe(true)
    expect(await hasRoom({ minFreeMb: 1900, meminfo: quiet })).toBe(true)
    expect(await hasRoom({ minFreeMb: 1900, meminfo: busy })).toBe(false)
    expect(await hasRoom({ minFreeMb: 1900, meminfo: '/nowhere/meminfo' })).toBe(false)
  })
  it('does not even ask for a file while the host is full', async () => {
    // Nobody answers at this address: asking would throw.
    const s = (meminfo: string) => settings({ API_URL: 'http://127.0.0.1:9', RUNNER_TOKEN: 'x', MIN_FREE_MB: '1900', MEMINFO_PATH: meminfo })
    expect(await runOnce(s(busy))).toBe(false)
    await expect(runOnce(s(quiet))).rejects.toThrow()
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
