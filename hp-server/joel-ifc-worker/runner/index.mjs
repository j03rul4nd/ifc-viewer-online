// ─── joel-ifc-worker: large_frag runner for the shared hp-server ─────────────
//
// Pull-only (no open ports): polls cf-jobs /v1/runner/claim with a Bearer token,
// downloads the IFC from a presigned GET, converts it in a CHILD process (an OOM
// or a hang kills the child, never the loop), PUTs model.frag to the presigned
// URL and reports done/fail. One job at a time. Heartbeat every 60 s keeps the
// 15-min lease. The host is shared with family: when the host's MemAvailable
// (/host/meminfo, mounted ro) is under MIN_FREE_MB, no job is claimed.
//
// Contract (cf-jobs/worker.js runnerRoute):
//   POST /v1/runner/claim           → 204 | {jobId, inUrl, outUrl, maxOutBytes}
//   POST /v1/runner/<id>/heartbeat  → {ok}
//   POST /v1/runner/<id>/done       → {ok, shareId}   (worker HEADs the object)
//   POST /v1/runner/<id>/fail {errorKind}  host_pressure → requeued, no attempt;
//                                          oom|timeout → retried once; else failed

import { spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { readFile, rm, mkdir, stat } from 'node:fs/promises'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkIfcFile } from './convert.mjs'

const HERE = fileURLToPath(new URL('.', import.meta.url))

export function config(env = process.env) {
  const num = (v, d) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d)
  return {
    jobsUrl: String(env.JOBS_URL ?? '').replace(/\/+$/, ''),
    token: env.RUNNER_TOKEN ?? '',
    maxIfcBytes: num(env.MAX_IFC_BYTES, 150 * 1024 * 1024),
    minFreeMb: num(env.MIN_FREE_MB, 1024),
    pollS: num(env.POLL_S, 30),
    heartbeatS: num(env.HEARTBEAT_S, 60),
    jobTimeoutS: num(env.JOB_TIMEOUT_S, 900),
    childHeapMb: num(env.CHILD_HEAP_MB, 640),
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

// ── Child conversion ──────────────────────────────────────────────────────────
/** Runs convert.mjs in a child; resolves {ok, outBytes, ms} or {ok:false, errorKind}. */
export function convertInChild(inPath, outPath, { timeoutMs, heapMb, script = join(HERE, 'convert.mjs') }) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [`--max-old-space-size=${heapMb}`, script, inPath, outPath], {
      stdio: ['ignore', 'pipe', 'pipe'],
      // The IFC is not needed after the child reads it; freeing the tmpfs copy
      // gives its pages back to the 1 GiB container limit during conversion.
      env: { ...process.env, CONVERT_DROP_INPUT: '1' },
    })
    let out = '', err = '', timedOut = false
    child.stdout.on('data', (d) => { if (out.length < 4096) out += d })
    child.stderr.on('data', (d) => { err = (err + d).slice(-4096) })
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL') }, timeoutMs)
    child.on('error', () => { clearTimeout(timer); done({ ok: false, errorKind: 'spawn_error' }) })
    child.on('close', (code, signal) => {
      clearTimeout(timer)
      if (timedOut) return done({ ok: false, errorKind: 'timeout' })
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

async function download(fetchFn, url, path, maxBytes) {
  const res = await fetchFn(url)
  if (!res.ok || !res.body) throw new JobError('download_failed')
  const len = Number(res.headers.get('content-length'))
  if (len > maxBytes) { await res.body.cancel?.().catch(() => {}); throw new JobError('too_large') }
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
 * deps: { fetch, cfg, memMb():Promise<number|null>, convert(in,out,opts), log }
 */
export async function runOnce(deps) {
  const { cfg, log = () => {} } = deps
  const fetchFn = deps.fetch ?? globalThis.fetch
  const memMb = deps.memMb ?? (() => readHostMemMb(cfg.meminfoPath))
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
    await download(fetchFn, job.inUrl, inPath, cfg.maxIfcBytes)
    const head = await checkIfcFile(inPath)
    if (!head.ok) throw new JobError(head.errorKind)
    // The family may have started something while we downloaded.
    if (!canClaim(await memMb(), cfg.minFreeMb)) throw new JobError('host_pressure')
    const r = await convert(inPath, outPath, { timeoutMs: cfg.jobTimeoutS * 1000, heapMb: cfg.childHeapMb })
    if (!r.ok) throw new JobError(r.errorKind || 'convert_error')
    const size = (await stat(outPath)).size
    if (!size || (job.maxOutBytes && size > job.maxOutBytes)) throw new JobError('bad_output')
    const put = await fetchFn(job.outUrl, {
      method: 'PUT', headers: { 'content-type': 'application/octet-stream', 'content-length': String(size) },
      body: await readFile(outPath),
    })
    if (!put.ok) throw new JobError('upload_failed')
    const fin = await api(`${id}/done`)
    if (!fin.ok) { log(`done ${fin.status}`); return 'error' }
    log(`job ${job.jobId} done ${size} B in ${r.ms ?? '?'} ms`)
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
  loop({ cfg, log }, { signal: ac.signal }).then(() => process.exit(0))
}
