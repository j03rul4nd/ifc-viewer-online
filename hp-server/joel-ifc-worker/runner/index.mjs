// ─── joel-ifc-worker: large_frag runner for the shared hp-server ─────────────
//
// Pull-only (no open ports): polls cf-jobs /v1/runner/claim with a Bearer token,
// downloads the IFC from a presigned GET, converts it in a CHILD process (an OOM
// or a hang kills the child, never the loop), PUTs model.frag to the presigned
// URL and reports done/fail. One job at a time. Heartbeat every 60 s keeps the
// 15-min lease. The host is shared with family: when the host's MemAvailable
// (/host/meminfo, mounted ro) is under MIN_FREE_MB, no job is claimed; if it falls
// under HOST_FLOOR_MB while a model converts, that conversion is stopped. The IFC
// lives on disk (/work, a volume), so leftovers of a killed run are removed at start-up.
//
// Contract (cf-jobs/worker.js runnerRoute):
//   POST /v1/runner/claim           → 204 | {jobId, inUrl, outUrl, maxOutBytes}
//   POST /v1/runner/<id>/heartbeat  → {ok}
//   POST /v1/runner/<id>/done {revision} → {ok, shareId}   (worker HEADs the object;
//                                          revision = CONVERTER_REVISION of src/lib)
//   POST /v1/runner/<id>/fail {errorKind}  host_pressure → requeued with a pause, no
//                                          attempt, a few times at most; anything else → failed, not tried again

import { spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { readFile, readdir, rm, mkdir, stat, statfs, writeFile } from 'node:fs/promises'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkIfcFile } from './convert.mjs'

const MB = 1024 * 1024
const HERE = fileURLToPath(new URL('.', import.meta.url))

export function config(env = process.env) {
  const num = (v, d) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d)
  return {
    jobsUrl: String(env.JOBS_URL ?? '').replace(/\/+$/, ''),
    token: env.RUNNER_TOKEN ?? '',
    maxIfcBytes: num(env.MAX_IFC_BYTES, 600 * 1024 * 1024),
    minFreeMb: num(env.MIN_FREE_MB, 1024),
    hostFloorMb: num(env.HOST_FLOOR_MB, 350),
    minFreeDiskMb: num(env.MIN_FREE_DISK_MB, 1024),
    pollS: num(env.POLL_S, 30),
    heartbeatS: num(env.HEARTBEAT_S, 60),
    jobTimeoutS: num(env.JOB_TIMEOUT_S, 900),
    childHeapMb: num(env.CHILD_HEAP_MB, 2000),
    childMaxMb: num(env.CHILD_MAX_MB, 3000),
    workDir: env.WORK_DIR ?? '/work',
    meminfoPath: env.MEMINFO_PATH ?? '/host/meminfo',
  }
}

// ── RAM governor ──────────────────────────────────────────────────────────────
/** MemAvailable in MB from /proc/meminfo text, or null when absent. */
export function parseMemAvailableMb(text) {
  const m = /^MemAvailable:\s+(\d+)\s*kB/m.exec(String(text ?? ''))
  return m ? Math.floor(Number(m[1]) / 1024) : null
}

/** Claim only with MIN_FREE_MB available on the host. Unreadable meminfo = do not claim. */
export function canClaim(memAvailableMb, minFreeMb) {
  return typeof memAvailableMb === 'number' && memAvailableMb >= minFreeMb
}

export async function readHostMemMb(path) {
  try { return parseMemAvailableMb(await readFile(path, 'utf8')) } catch { return null }
}

// ── Memory of the conversion ──────────────────────────────────────────────────
/** RAM plus swap in MB from /proc/<pid>/status text, or null when absent. */
export function parseProcMb(text) {
  const kb = (k) => Number(new RegExp(`^${k}:\\s+(\\d+)\\s*kB`, 'm').exec(String(text ?? ''))?.[1] ?? NaN)
  const rss = kb('VmRSS')
  return Number.isFinite(rss) ? Math.round((rss + (kb('VmSwap') || 0)) / 1024) : null
}
const readProcMb = async (pid) => { try { return parseProcMb(await readFile(`/proc/${pid}/status`, 'utf8')) } catch { return null } }

/**
 * Memory a conversion may take, in MB, for an IFC of this size. Measured: 181 MB took 1,444;
 * 309 MB, 1,850; 554 MB, 2,240. Over `max` it is stopped. Over `usual`, when the host runs low, the
 * file is to blame and not the host. A damaged file can ask for all there is.
 */
export function childLimits(inBytes, maxMb) {
  const size = inBytes / MB
  return { usualMb: Math.round(Math.min(1100 + 3 * size, maxMb)), maxMb: Math.round(Math.min(1500 + 2.5 * size, maxMb)) }
}

// ── Disk ──────────────────────────────────────────────────────────────────────
export async function freeDiskBytes(dir) {
  const s = await statfs(dir)
  return s.bavail * s.bsize
}

/** Removes job folders left by a run that was killed. Call before the loop: one runner per work dir. */
export async function cleanWorkDir(dir) {
  const left = (await readdir(dir).catch(() => [])).filter((n) => n.startsWith('job-'))
  for (const n of left) await rm(join(dir, n), { recursive: true, force: true }).catch(() => {})
  return left.length
}

// ── Child conversion ──────────────────────────────────────────────────────────
/**
 * Runs convert.mjs in a child; resolves {ok, outBytes, ms, peakRssMb} or {ok:false, errorKind}.
 * With memMb and hostFloorMb it watches the host and stops the child when memory runs low.
 * With `limits` (childLimits) it stops a child that takes too much itself, long before the
 * container's own limit: 'oom', which is not tried again.
 */
export function convertInChild(inPath, outPath, { timeoutMs, heapMb, memMb, hostFloorMb = 0, limits, childMb = readProcMb, watchMs = 1000, script = join(HERE, 'convert.mjs') }) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [`--max-old-space-size=${heapMb}`, script, inPath, outPath], {
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    // If the container runs out all the same, the kernel ends the child and not this process.
    writeFile(`/proc/${child.pid}/oom_score_adj`, '1000').catch(() => {})
    let out = '', err = '', stopped = null
    const stop = (kind) => { stopped ??= kind; child.kill('SIGKILL') }
    child.stdout.on('data', (d) => { if (out.length < 4096) out += d })
    child.stderr.on('data', (d) => { err = (err + d).slice(-4096) })
    const timer = setTimeout(() => stop('timeout'), timeoutMs)
    const watchHost = memMb && hostFloorMb > 0
    const watch = watchHost || limits
      ? setInterval(async () => {
          const [free, own] = await Promise.all([watchHost ? memMb() : null, limits ? childMb(child.pid) : null])
          if (own !== null && own > limits.maxMb) return stop('oom')
          if (typeof free === 'number' && free < hostFloorMb) stop(own !== null && own > limits.usualMb ? 'oom' : 'host_pressure')
        }, watchMs)
      : undefined
    const settle = () => { clearTimeout(timer); clearInterval(watch) }
    child.on('error', () => { settle(); done({ ok: false, errorKind: 'spawn_error' }) })
    child.on('close', (code, signal) => {
      settle()
      if (stopped) return done({ ok: false, errorKind: stopped })
      let r = null
      try { r = JSON.parse(out.trim().split('\n').pop()) } catch { /* no result line */ }
      if (code === 0 && r?.ok) return done(r)
      if (r && r.errorKind) return done({ ok: false, errorKind: r.errorKind })
      const oom = signal === 'SIGKILL' || code === 137 || code === 134 || /heap out of memory|Allocation failed|OOM/i.test(err)
      done({ ok: false, errorKind: oom ? 'oom' : 'convert_error' })
    })
  })
}

// ── One poll ─────────────────────────────────────────────────────────────────
class JobError extends Error { constructor(kind) { super(kind); this.kind = kind } }

async function download(fetchFn, url, path, maxBytes, hasRoomFor) {
  const res = await fetchFn(url)
  if (!res.ok || !res.body) throw new JobError('download_failed')
  const len = Number(res.headers.get('content-length'))
  if (len > maxBytes) { await res.body.cancel?.().catch(() => {}); throw new JobError('too_large') }
  if (!(await hasRoomFor(len > 0 ? len : maxBytes))) { await res.body.cancel?.().catch(() => {}); throw new JobError('host_pressure') }
  let seen = 0
  const limit = new Transform({
    transform(chunk, _e, cb) {
      seen += chunk.length
      cb(seen > maxBytes ? new JobError('too_large') : null, chunk)
    },
  })
  try {
    await pipeline(Readable.fromWeb(res.body), limit, createWriteStream(path))
  } catch (e) { throw e instanceof JobError ? e : new JobError('download_failed') }
}

/**
 * One cycle. Returns 'paused' | 'idle' | 'done' | 'failed:<kind>' | 'error'.
 * deps: { fetch, cfg, memMb():Promise<number|null>, freeDisk(dir):Promise<bytes>, convert(in,out,opts), log }
 */
export async function runOnce(deps) {
  const { cfg, log = () => {} } = deps
  const fetchFn = deps.fetch ?? globalThis.fetch
  const memMb = deps.memMb ?? (() => readHostMemMb(cfg.meminfoPath))
  const freeDisk = deps.freeDisk ?? freeDiskBytes
  const convert = deps.convert ?? convertInChild
  const auth = { authorization: `Bearer ${cfg.token}` }
  const api = (path, body) => fetchFn(`${cfg.jobsUrl}/v1/runner/${path}`, {
    method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}),
  })

  if (!canClaim(await memMb(), cfg.minFreeMb)) return 'paused'
  let res
  try { res = await api('claim') } catch { return 'error' }
  if (res.status === 204) return 'idle'
  if (!res.ok) { log(`claim ${res.status}`); return 'error' }
  const job = await res.json()
  const id = encodeURIComponent(job.jobId)
  const dir = join(cfg.workDir, `job-${String(job.jobId).replace(/[^\w-]/g, '_')}`)
  const inPath = join(dir, 'in.ifc'), outPath = join(dir, 'model.frag')
  const hb = setInterval(() => { api(`${id}/heartbeat`).catch(() => {}) }, cfg.heartbeatS * 1000)
  hb.unref?.()
  try {
    await mkdir(dir, { recursive: true })
    // Room for the IFC and its result, and the family's disk never filled up.
    const hasRoomFor = async (inBytes) => {
      const ok = (await freeDisk(cfg.workDir)) >= inBytes + (job.maxOutBytes || 0) + cfg.minFreeDiskMb * MB
      if (!ok) log(`job ${job.jobId}: not enough free disk`)
      return ok
    }
    await download(fetchFn, job.inUrl, inPath, cfg.maxIfcBytes, hasRoomFor)
    const head = await checkIfcFile(inPath)
    if (!head.ok) throw new JobError(head.errorKind)
    // The family may have started something while we downloaded.
    if (!canClaim(await memMb(), cfg.minFreeMb)) throw new JobError('host_pressure')
    const r = await convert(inPath, outPath, {
      timeoutMs: cfg.jobTimeoutS * 1000, heapMb: cfg.childHeapMb, memMb, hostFloorMb: cfg.hostFloorMb,
      limits: childLimits((await stat(inPath)).size, cfg.childMaxMb),
    })
    if (!r.ok) throw new JobError(r.errorKind || 'convert_error')
    const size = (await stat(outPath)).size
    if (!size || (job.maxOutBytes && size > job.maxOutBytes)) throw new JobError('bad_output')
    const put = await fetchFn(job.outUrl, {
      method: 'PUT', headers: { 'content-type': 'application/octet-stream', 'content-length': String(size) },
      body: await readFile(outPath),
    })
    if (!put.ok) throw new JobError('upload_failed')
    const fin = await api(`${id}/done`, { revision: r.revision })
    if (!fin.ok) { log(`done ${fin.status}`); return 'error' }
    log(`job ${job.jobId} done ${size} B in ${r.ms ?? '?'} ms, peak ${r.peakRssMb ?? '?'} MB, revision ${r.revision ?? '?'}`)
    return 'done'
  } catch (e) {
    const kind = e instanceof JobError ? e.kind : 'runner_error'
    log(`job ${job.jobId} failed: ${kind}`)
    await api(`${id}/fail`, { errorKind: kind }).catch(() => {})
    return `failed:${kind}`
  } finally {
    clearInterval(hb)
    await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}

// ── Loop ─────────────────────────────────────────────────────────────────────
export async function loop(deps, { signal } = {}) {
  const sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)))
  while (!signal?.aborted) {
    const r = await runOnce(deps)
    // After a job, look again at once; otherwise wait a poll.
    if (r !== 'done' && !signal?.aborted) await sleep(deps.cfg.pollS * 1000)
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const cfg = config()
  if (!cfg.jobsUrl || cfg.token.length < 32) {
    console.error('JOBS_URL and RUNNER_TOKEN (>= 32 chars) are required')
    process.exit(1)
  }
  const ac = new AbortController()
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => ac.abort())
  const log = (m) => console.log(`${new Date().toISOString()} ${m}`)
  log(`runner up: poll ${cfg.pollS}s, min free ${cfg.minFreeMb} MB, max IFC ${cfg.maxIfcBytes} B`)
  const left = await cleanWorkDir(cfg.workDir)
  if (left) log(`removed ${left} leftover job folder(s)`)
  loop({ cfg, log }, { signal: ac.signal }).then(() => process.exit(0))
}
