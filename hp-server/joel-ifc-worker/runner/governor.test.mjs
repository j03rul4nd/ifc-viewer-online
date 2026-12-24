// Run: npx vitest run --root hp-server/joel-ifc-worker/runner
import { describe, it, expect, beforeEach } from 'vitest'
import { mkdtempSync, existsSync, readdirSync, writeFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseMemAvailableMb, canClaim, runOnce, loop, config, convertInChild } from './index.mjs'
import { checkIfcHeader, fileReader, hasFarCoordinates, hasFarCoordinatesInChunks } from './convert.mjs'

const MEMINFO = 'MemTotal:       16314772 kB\nMemFree:          512000 kB\nMemAvailable:    2097152 kB\n'
const IFC = "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition'),'2;1');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\nENDSEC;\nEND-ISO-10303-21;\n"

describe('governor', () => {
  it('reads MemAvailable in MB', () => {
    expect(parseMemAvailableMb(MEMINFO)).toBe(2048)
    expect(parseMemAvailableMb('MemTotal: 1 kB')).toBeNull()
  })
  it('claims only with enough free memory, never when unknown', () => {
    expect(canClaim(2048, 1024)).toBe(true)
    expect(canClaim(1024, 1024)).toBe(true)
    expect(canClaim(1023, 1024)).toBe(false)
    expect(canClaim(null, 1024)).toBe(false)
  })
  it('config defaults match the shared-host limits', () => {
    const c = config({ JOBS_URL: 'https://j.example/', RUNNER_TOKEN: 'x' })
    expect(c.jobsUrl).toBe('https://j.example')
    expect(c.maxIfcBytes).toBe(150 * 1024 * 1024)
    expect(c.minFreeMb).toBe(1024)
    expect(c.heartbeatS).toBe(60)
  })
})

describe('header check', () => {
  it('accepts IFC2X3/IFC4/IFC4X3', () => {
    expect(checkIfcHeader(IFC)).toEqual({ ok: true, schema: 'IFC4' })
    expect(checkIfcHeader(IFC.replace('IFC4', 'IFC2X3')).schema).toBe('IFC2X3')
    expect(checkIfcHeader(IFC.replace("'IFC4'", "'IFC4X3_ADD2'")).schema).toBe('IFC4X3_ADD2')
  })
  it('rejects non-STEP and other schemas', () => {
    expect(checkIfcHeader('PK\x03\x04zip').errorKind).toBe('not_ifc')
    expect(checkIfcHeader(IFC.replace('IFC4', 'AP214'))).toEqual({ ok: false, errorKind: 'bad_schema' })
  })
  it('detects far coordinates in metres', () => {
    const far = new TextEncoder().encode("#1=IFCCARTESIANPOINT((431000.,4582000.,0.));")
    const near = new TextEncoder().encode("#1=IFCCARTESIANPOINT((10.,20.,0.));")
    expect(hasFarCoordinates(far)).toBe(true)
    expect(hasFarCoordinates(near)).toBe(false)
  })
  it('gives the same answer reading the file in pieces, wherever they are cut', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'chunks-')), 'm.ifc')
    const metre = '#1=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);', milli = '#1=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);'
    const point = '#2=IFCCARTESIANPOINT((431000.,4.,0.));'
    for (const [text, far] of [[point + metre, true], [point + milli, false]]) {
      writeFileSync(path, IFC + text)
      const reader = fileReader(path, statSync(path).size)
      for (const chunk of [1, 7, 64, 1e6]) expect(hasFarCoordinatesInChunks(reader, 1e5, chunk), `${far} ${chunk}`).toBe(far)
      reader.close()
    }
  })
})

// ── Loop with a simulated cf-jobs ────────────────────────────────────────────
function fakeJobs({ claim = 'job', ifc = IFC, putOk = true } = {}) {
  const calls = []
  const fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method ?? 'GET', body: init.body, headers: init.headers })
    if (url.endsWith('/v1/runner/claim')) {
      if (claim === '204') return new Response(null, { status: 204 })
      return Response.json({ jobId: 'j1', inUrl: 'https://r2/in', outUrl: 'https://r2/out', maxOutBytes: 1e6 })
    }
    if (url === 'https://r2/in') return new Response(ifc, { headers: { 'content-length': String(Buffer.byteLength(ifc)) } })
    if (url === 'https://r2/out') return new Response(null, { status: putOk ? 200 : 403 })
    if (/\/v1\/runner\/j1\/(done|fail|heartbeat)$/.test(url)) return Response.json({ ok: true })
    return new Response('nf', { status: 404 })
  }
  return { fetch, calls, paths: () => calls.map((c) => `${c.method} ${c.url.replace('https://jobs.test', '')}`) }
}

let cfg
beforeEach(() => {
  cfg = { ...config({ JOBS_URL: 'https://jobs.test', RUNNER_TOKEN: 't'.repeat(32) }), workDir: mkdtempSync(join(tmpdir(), 'runner-')) }
})
const okConvert = async (_in, out) => { writeFileSync(out, Buffer.alloc(123)); return { ok: true, ms: 5 } }

describe('runOnce', () => {
  it('claim 204 → idle', async () => {
    const f = fakeJobs({ claim: '204' })
    expect(await runOnce({ cfg, fetch: f.fetch, memMb: async () => 4096, convert: okConvert })).toBe('idle')
    expect(f.paths()).toEqual(['POST /v1/runner/claim'])
    expect(f.calls[0].headers.authorization).toBe(`Bearer ${'t'.repeat(32)}`)
  })

  it('claimed job → download, convert, PUT, done; work dir cleaned', async () => {
    const f = fakeJobs()
    expect(await runOnce({ cfg, fetch: f.fetch, memMb: async () => 4096, convert: okConvert })).toBe('done')
    expect(f.paths()).toEqual(['POST /v1/runner/claim', 'GET https://r2/in', 'PUT https://r2/out', 'POST /v1/runner/j1/done'])
    const put = f.calls[2]
    expect(put.headers['content-type']).toBe('application/octet-stream')
    expect(put.body.length).toBe(123)
    expect(readdirSync(cfg.workDir)).toEqual([])
  })

  it('timeout in conversion → fail{timeout}', async () => {
    const f = fakeJobs()
    const r = await runOnce({ cfg, fetch: f.fetch, memMb: async () => 4096, convert: async () => ({ ok: false, errorKind: 'timeout' }) })
    expect(r).toBe('failed:timeout')
    const fail = f.calls.find((c) => c.url.endsWith('/j1/fail'))
    expect(JSON.parse(fail.body)).toEqual({ errorKind: 'timeout' })
    expect(f.calls.some((c) => c.url.endsWith('/done'))).toBe(false)
  })

  it('low host RAM → does not claim', async () => {
    const f = fakeJobs()
    expect(await runOnce({ cfg, fetch: f.fetch, memMb: async () => 512, convert: okConvert })).toBe('paused')
    expect(await runOnce({ cfg, fetch: f.fetch, memMb: async () => null, convert: okConvert })).toBe('paused')
    expect(f.calls).toEqual([])
  })

  it('RAM drops after claim → fail{host_pressure} (requeue, no attempt)', async () => {
    const f = fakeJobs()
    const mem = [4096, 300]
    const r = await runOnce({ cfg, fetch: f.fetch, memMb: async () => mem.shift(), convert: okConvert })
    expect(r).toBe('failed:host_pressure')
  })

  it('not an IFC → fail{not_ifc}; oversize → fail{too_large}', async () => {
    let f = fakeJobs({ ifc: 'hello' })
    expect(await runOnce({ cfg, fetch: f.fetch, memMb: async () => 4096, convert: okConvert })).toBe('failed:not_ifc')
    f = fakeJobs()
    expect(await runOnce({ cfg: { ...cfg, maxIfcBytes: 10 }, fetch: f.fetch, memMb: async () => 4096, convert: okConvert })).toBe('failed:too_large')
  })

  it('upload refused → fail{upload_failed}', async () => {
    const f = fakeJobs({ putOk: false })
    expect(await runOnce({ cfg, fetch: f.fetch, memMb: async () => 4096, convert: okConvert })).toBe('failed:upload_failed')
  })
})

describe('child process', () => {
  it('kills a hung child after the timeout', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'hang-'))
    const script = join(dir, 'hang.mjs')
    writeFileSync(script, 'setInterval(() => {}, 1000)\n')
    const r = await convertInChild('a', 'b', { timeoutMs: 300, heapMb: 64, script })
    expect(r).toEqual({ ok: false, errorKind: 'timeout' })
    expect(existsSync(script)).toBe(true)
  })
})

describe('loop', () => {
  it('sleeps a poll when idle and stops on abort', async () => {
    const f = fakeJobs({ claim: '204' })
    const ac = new AbortController()
    const sleeps = []
    await loop({ cfg, fetch: f.fetch, memMb: async () => 4096, convert: okConvert, sleep: async (ms) => { sleeps.push(ms); if (sleeps.length === 2) ac.abort() } }, { signal: ac.signal })
    expect(sleeps).toEqual([30000, 30000])
  })
})
