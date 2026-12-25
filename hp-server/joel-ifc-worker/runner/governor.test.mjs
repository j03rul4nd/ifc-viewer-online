// Run: npx vitest run --root hp-server/joel-ifc-worker/runner
import { describe, it, expect, beforeEach } from 'vitest'
import { mkdirSync, mkdtempSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseMemAvailableMb, canClaim, runOnce, loop, config, convertInChild, cleanWorkDir, freeDiskBytes, childLimits, parseProcMb } from './index.mjs'
import { checkIfcHeader } from './convert.mjs'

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
    expect(c.maxIfcBytes).toBe(600 * 1024 * 1024)
    expect(c.childHeapMb).toBe(2000)
    expect(c.hostFloorMb).toBe(350)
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
const okConvert = async (_in, out) => { writeFileSync(out, Buffer.alloc(123)); return { ok: true, ms: 5, revision: 3 } }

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
    expect(JSON.parse(f.calls[3].body)).toEqual({ revision: 3 })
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

  it('not enough disk for the model → host_pressure before downloading it', async () => {
    const f = fakeJobs()
    let converted = false
    const run = (freeDisk) => runOnce({ cfg, fetch: f.fetch, memMb: async () => 4096, freeDisk, convert: async (...a) => { converted = true; return okConvert(...a) } })
    const need = Buffer.byteLength(IFC) + 1e6 + 1024 * 1024 * 1024
    expect(await run(async () => need - 1)).toBe('failed:host_pressure')
    expect(converted).toBe(false)
    expect(JSON.parse(f.calls.at(-1).body)).toEqual({ errorKind: 'host_pressure' })
    expect(await run(async () => need)).toBe('done')
  })

  it('gives the conversion the host watch and the memory limits', async () => {
    const f = fakeJobs()
    let opts
    await runOnce({ cfg, fetch: f.fetch, memMb: async () => 4096, convert: async (i, o, x) => { opts = x; return okConvert(i, o) } })
    expect(opts).toMatchObject({ timeoutMs: 900_000, heapMb: 2000, hostFloorMb: 350 })
    expect(await opts.memMb()).toBe(4096)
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

  it('stops the child when the host runs low on memory, not before', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'low-'))
    const script = join(dir, 'hang.mjs')
    writeFileSync(script, 'setInterval(() => {}, 1000)\n')
    const readings = [350, null, 349]
    const seen = []
    const memMb = async () => { const v = readings.shift(); seen.push(v); return v }
    const r = await convertInChild('a', 'b', { timeoutMs: 10_000, heapMb: 64, script, memMb, hostFloorMb: 350, watchMs: 50 })
    expect(r).toEqual({ ok: false, errorKind: 'host_pressure' })
    expect(seen.slice(0, 3)).toEqual([350, null, 349])
  })
})

describe('a file that takes too much memory', () => {
  // Stands for a damaged IFC: takes 8 MB more every 10 ms and says how much it holds.
  const greedy = () => {
    const dir = mkdtempSync(join(tmpdir(), 'greedy-'))
    const script = join(dir, 'greedy.mjs'), used = join(dir, 'used')
    writeFileSync(script, `import { writeFileSync } from 'node:fs'
const held = []
setInterval(() => { held.push(Buffer.alloc(8 << 20, 1)); writeFileSync(${JSON.stringify(used)}, String(Math.round(process.memoryUsage().rss / 1048576))) }, 10)\n`)
    return { script, childMb: async () => { try { return Number(readFileSync(used, 'utf8')) || null } catch { return null } } }
  }

  it('is stopped at its limit, as oom', async () => {
    const r = await convertInChild('a', 'b', { timeoutMs: 20_000, heapMb: 64, ...greedy(), limits: { usualMb: 100, maxMb: 200 }, watchMs: 20 })
    expect(r).toEqual({ ok: false, errorKind: 'oom' })
  }, 25_000)

  it('is to blame when the host runs low because of it, and not when it is still small', async () => {
    const low = { timeoutMs: 20_000, heapMb: 64, hostFloorMb: 350, watchMs: 20 }
    const big = greedy()
    // The host runs low once the child holds 150 MB.
    const memMb = async () => ((await big.childMb()) > 150 ? 300 : 4000)
    expect(await convertInChild('a', 'b', { ...low, ...big, memMb, limits: { usualMb: 100, maxMb: 9000 } })).toEqual({ ok: false, errorKind: 'oom' })
    expect(await convertInChild('a', 'b', { ...low, ...greedy(), memMb: async () => 300, limits: { usualMb: 5000, maxMb: 9000 } })).toEqual({ ok: false, errorKind: 'host_pressure' })
  }, 45_000)

  it('the job fails once, and the runner takes the next one', async () => {
    const f = fakeJobs()
    let given
    const convert = (_in, _out, o) => { given = o.limits; return convertInChild('a', 'b', { ...o, ...greedy(), limits: { usualMb: 100, maxMb: 200 }, watchMs: 20 }) }
    expect(await runOnce({ cfg, fetch: f.fetch, memMb: async () => 4096, convert })).toBe('failed:oom')
    expect(given).toEqual({ usualMb: 1100, maxMb: 1500 })
    expect(f.calls.filter((c) => c.url.endsWith('/fail')).map((c) => JSON.parse(c.body))).toEqual([{ errorKind: 'oom' }])
    expect(readdirSync(cfg.workDir)).toEqual([])
    expect(await runOnce({ cfg, fetch: f.fetch, memMb: async () => 4096, convert: okConvert })).toBe('done')
  }, 25_000)

  it('limits follow the size, over what real files took and under the container', () => {
    for (const [size, took] of [[181, 1444], [309, 1850], [366, 1866], [454, 1920], [554, 2240]]) {
      const l = childLimits(size * 1048576, 3000)
      expect(l.usualMb).toBeGreaterThan(took)
      expect(l.maxMb).toBeGreaterThan(l.usualMb - 1)
    }
    expect(childLimits(600 * 1048576, 3000)).toEqual({ usualMb: 2900, maxMb: 3000 })
    const compose = readFileSync(new URL('../compose.yaml', import.meta.url), 'utf8')
    const max = Number(/CHILD_MAX_MB=(\d+)/.exec(compose)[1])
    expect(max).toBe(config({}).childMaxMb)
    expect(max + 512).toBeLessThan(Number(/memswap_limit: (\d+)g/.exec(compose)[1]) * 1024)
  })

  it('reads RAM plus swap of a process', () => {
    expect(parseProcMb('Name:\tnode\nVmRSS:\t 2048000 kB\nVmSwap:\t 1024000 kB\n')).toBe(3000)
    expect(parseProcMb('VmRSS:\t 2048 kB\n')).toBe(2)
    expect(parseProcMb('')).toBeNull()
  })
})

describe('work folder', () => {
  it('start-up removes what a killed run left, and only that', async () => {
    for (const d of ['job-a', 'job-b', 'lost+found']) mkdirSync(join(cfg.workDir, d))
    writeFileSync(join(cfg.workDir, 'job-a', 'in.ifc'), IFC)
    expect(await cleanWorkDir(cfg.workDir)).toBe(2)
    expect(readdirSync(cfg.workDir)).toEqual(['lost+found'])
    expect(await cleanWorkDir(join(cfg.workDir, 'missing'))).toBe(0)
  })
  it('reads the free disk space', async () => {
    expect(await freeDiskBytes(cfg.workDir)).toBeGreaterThan(0)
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
