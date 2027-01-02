// ─── Validation runner ────────────────────────────────────────────────────────
// Stateless worker for server-side validation (Reception, quality gate, public
// API). It holds no database credentials and opens no port: it claims a job from
// the API, downloads the file from a presigned URL, checks its SHA-256, validates
// it with the browser's own engine and posts the outcome back. Runs anywhere:
// an office PC, a small VM, Docker.
//
//   API_URL=https://api.example  RUNNER_TOKEN=…  node dist-runner/runner.mjs [--once]
//
// Each file is read in its own process with a time limit, so a model that hangs
// or runs out of memory takes down that process and nothing else; the API is told
// at once and tries again. Settings (all optional): POLL_S (10), JOB_TIMEOUT_S
// (600, always under the API's 15-minute lease), MAX_FILE_MB (3072), WORK_DIR.
//
// On a computer shared with others: with MIN_FREE_MB it takes no file while the host
// has less memory available, and with HOST_FLOOR_MB it stops the one it is reading
// when the host falls under that. Both read MEMINFO_PATH, the host's /proc/meminfo.
//
// Exit codes: 0 done (--once, or asked to stop) · 1 configuration error.

import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { checkIds, parseIdsXml, validateIfc, type FailedRule } from './engine'
import { stepIntegrity } from '../../src/lib/step-integrity'
import { VALIDATION_PROFILES } from '../../src/types'

export const ENGINE = 'ifcvo-browser-engine/3'

export function settings(env: NodeJS.ProcessEnv = process.env) {
  const num = (v: string | undefined, d: number) => (Number(v) > 0 ? Number(v) : d)
  return {
    api: (env.API_URL ?? '').replace(/\/+$/, ''),
    token: env.RUNNER_TOKEN ?? '',
    pollMs: num(env.POLL_S, 10) * 1000,
    timeoutMs: Math.min(num(env.JOB_TIMEOUT_S, 600), 840) * 1000,
    maxBytes: num(env.MAX_FILE_MB, 3072) * 1024 ** 2,
    workDir: env.WORK_DIR || tmpdir(),
    minFreeMb: num(env.MIN_FREE_MB, 0),
    hostFloorMb: num(env.HOST_FLOOR_MB, 0),
    meminfo: env.MEMINFO_PATH || '/proc/meminfo',
  }
}
type Settings = ReturnType<typeof settings>

interface Claim {
  job: { id: string; attempt: number; file_hash: string; size_bytes: number; min_score: number }
  file_url: string
  requirements: string
  /** The check the project asks for, one of the viewer's own; nothing = the usual rules. */
  profile?: string | null
}

export type Outcome =
  | { outcome: 'validated'; score: number; failed_specs: number; failed_spec_names: string[]; issues: number; errors: number; engine: string; failed_rules: FailedRule[] }
  | { outcome: 'invalid_file'; reason: string }
  | { outcome: 'damaged'; code: 'truncated' | 'unclosed_section' | 'no_data'; reason: string }
  | { outcome: 'retry'; reason: string }

export function isIdsXml(text: string): boolean {
  return /<(\w+:)?ids[\s>]/.test(text.slice(0, 2000))
}

/** Decides the outcome for one file. Pure apart from the engine, so it is tested with real IFC bytes. */
export async function evaluate(bytes: Uint8Array, requirements: string, profile = ''): Promise<Outcome> {
  // The same check the browser does before scoring: half a model must never get a score.
  const whole = stepIntegrity(bytes)
  if (!whole.ok) return whole.code === 'not_step' ? { outcome: 'invalid_file', reason: whole.reason } : { outcome: 'damaged', code: whole.code, reason: whole.reason }
  let v
  try {
    // The same rules the sender's browser ran, or the two scores differ.
    v = await validateIfc(bytes, VALIDATION_PROFILES.find((p) => p.id === profile)?.rules)
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    // A model web-ifc cannot open is the supplier's to fix; anything else is ours.
    if (/could not open the model|unsupported schema/i.test(m)) return { outcome: 'invalid_file', reason: m.slice(0, 280) }
    return { outcome: 'retry', reason: `the engine failed: ${m}`.slice(0, 280) }
  }
  const ids = isIdsXml(requirements) ? await checkIds(bytes, parseIdsXml(requirements)) : null
  return { outcome: 'validated', score: v.score, failed_specs: ids?.failedSpecs ?? 0, failed_spec_names: ids?.failedNames ?? [], issues: v.issues, errors: v.errors, engine: ENGINE, failed_rules: v.rules.slice(0, 100) }
}

// ── A computer shared with others ────────────────────────────────────────────

/** Memory available on the host, in MB. Null when it cannot be read. */
export async function hostFreeMb(path: string): Promise<number | null> {
  const kb = /^MemAvailable:\s+(\d+)\s*kB/m.exec(await readFile(path, 'utf8').catch(() => ''))
  return kb ? Math.floor(Number(kb[1]) / 1024) : null
}

/** With no limit set, always. With one, a host that cannot be read counts as full. */
export async function hasRoom(s: Pick<Settings, 'minFreeMb' | 'meminfo'>): Promise<boolean> {
  return !s.minFreeMb || (await hostFreeMb(s.meminfo) ?? 0) >= s.minFreeMb
}

/** Somebody may have started something during the download. Waiting costs nothing; a retry is one of three. */
async function waitForRoom(s: Settings): Promise<boolean> {
  for (let n = 0; n < 20 && !stopping; n++) {
    if (await hasRoom(s)) return true
    await sleep(10_000)
  }
  return false
}

// ── The process that reads one file ──────────────────────────────────────────

/** `--evaluate <dir>`: reads model.ifc, requirements and profile, writes outcome.json. */
async function child(dir: string): Promise<void> {
  const out = await evaluate(new Uint8Array(await readFile(join(dir, 'model.ifc'))), await readFile(join(dir, 'requirements'), 'utf8'), await readFile(join(dir, 'profile'), 'utf8').catch(() => ''))
  await writeFile(join(dir, 'outcome.json'), JSON.stringify(out))
}

let running: ChildProcess | null = null
let stopping = false

async function evaluateApart(dir: string, s: Settings): Promise<Outcome> {
  const p = spawn(process.execPath, [process.argv[1], '--evaluate', dir], { stdio: ['ignore', 'ignore', 'pipe'], env: { PATH: process.env.PATH } })
  running = p
  // If memory runs out all the same, the system ends this process before any other.
  if (s.minFreeMb) await writeFile(`/proc/${p.pid}/oom_score_adj`, '1000').catch(() => {})
  let said = '', late = false, full = false
  p.stderr!.on('data', (c) => { said = (said + String(c)).slice(-2000) })
  const timer = setTimeout(() => { late = true; p.kill('SIGKILL') }, s.timeoutMs)
  const watch = s.hostFloorMb ? setInterval(async () => {
    const free = await hostFreeMb(s.meminfo)
    if (free !== null && free < s.hostFloorMb) { full = true; p.kill('SIGKILL') }
  }, 1000) : undefined
  const code = await new Promise<number | null>((done) => { p.on('close', done).on('error', () => done(-1)) })
  clearTimeout(timer); clearInterval(watch); running = null
  if (stopping) return { outcome: 'retry', reason: 'the runner was restarted' }
  if (full) return { outcome: 'retry', reason: 'the server ran low on memory' }
  if (late) return { outcome: 'retry', reason: `not finished in ${s.timeoutMs / 60_000} minutes` }
  if (code !== 0) {
    if (said) console.error(said.trim().split('\n').slice(-6).join('\n'))
    return { outcome: 'retry', reason: code === null || /out of memory|allocation failed/i.test(said) ? 'the model needs more memory than the runner has' : 'the engine stopped unexpectedly' }
  }
  return JSON.parse(await readFile(join(dir, 'outcome.json'), 'utf8')) as Outcome
}

// ── Talking to the API ────────────────────────────────────────────────────────

const api = (s: Settings, path: string, body?: unknown): Promise<Response> => fetch(`${s.api}${path}`, {
  method: 'POST', headers: { Authorization: `Bearer ${s.token}`, 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30_000),
})

/** A result costs minutes of work: a blip in the network must not lose it. The API accepts repeats. */
async function report(s: Settings, id: string, outcome: Outcome): Promise<void> {
  for (let n = 1; ; n++) {
    const r = await api(s, `/internal/jobs/${id}/result`, outcome).catch(() => null)
    if (r?.ok) return
    if (n === 5 || (r && r.status < 500 && r.status !== 429)) throw new Error(`result refused: ${r ? `HTTP ${r.status}` : 'no connection'}`)
    await sleep(n * 2000)
  }
}

/** To disk, not to memory, and hashed on the way. */
async function download(url: string, path: string, expectedHash: string): Promise<boolean> {
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`download failed: HTTP ${res.status}`)
  const hash = createHash('sha256')
  await pipeline(Readable.fromWeb(res.body as never), new Transform({ transform(c, _e, cb) { hash.update(c); cb(null, c) } }), createWriteStream(path))
  return hash.digest('hex') === expectedHash
}

/** One claim → evaluate → report cycle. Returns false when there was nothing to do. */
export async function runOnce(s: Settings, log = console.log): Promise<boolean> {
  if (!await hasRoom(s)) return false
  const res = await api(s, '/internal/jobs/claim')
  if (res.status === 204) return false
  if (!res.ok) throw new Error(res.status === 404 ? 'the API refused the runner: check RUNNER_TOKEN, and that a feature that validates files is on' : `claim failed: HTTP ${res.status}`)
  const { job, file_url, requirements, profile } = (await res.json()) as Claim
  const t0 = Date.now()
  const dir = await mkdtemp(join(s.workDir, 'ifcvo-'))
  let outcome: Outcome
  try {
    // Our limit, not the file's fault: `invalid_file` would reject the supplier's delivery.
    if (job.size_bytes > s.maxBytes) outcome = { outcome: 'retry', reason: `larger than the ${Math.round(s.maxBytes / 1024 ** 2)} MB this server takes` }
    else if (!await download(file_url, join(dir, 'model.ifc'), job.file_hash)) outcome = { outcome: 'invalid_file', reason: 'the file does not match the declared SHA-256' }
    else {
      await writeFile(join(dir, 'requirements'), requirements)
      await writeFile(join(dir, 'profile'), profile ?? '')
      outcome = await waitForRoom(s) ? await evaluateApart(dir, s) : { outcome: 'retry', reason: 'the server was busy' }
    }
  } catch (e) {
    outcome = { outcome: 'retry', reason: (e instanceof Error ? e.message : String(e)).slice(0, 280) }
  } finally { await rm(dir, { recursive: true, force: true }) }
  await report(s, job.id, outcome)
  log(`${job.id} attempt ${job.attempt}, ${(job.size_bytes / 1024 ** 2).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(1)} s: ${outcome.outcome === 'validated' ? `score ${outcome.score}, ${outcome.failed_specs} failed specs` : `${outcome.outcome}, ${outcome.reason}`}`)
  return true
}

async function main(): Promise<void> {
  const s = settings()
  if (!s.api || s.token.length < 32) {
    console.error('API_URL and RUNNER_TOKEN (32 characters or more) are required')
    process.exit(1)
  }
  const once = process.argv.includes('--once')
  const idle = new AbortController()
  for (const sig of ['SIGTERM', 'SIGINT'] as const) process.on(sig, () => { stopping = true; idle.abort(); running?.kill('SIGKILL') })
  console.log(`Runner ready (${ENGINE}), asking ${s.api} every ${s.pollMs / 1000} s`)
  let problem = ''
  while (!stopping) {
    let worked = false
    try { worked = await runOnce(s); problem = '' } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      // The same problem every ten seconds is said once.
      if (m !== problem) console.error(m)
      problem = m
    }
    if (once) return
    if (!worked && !stopping) await sleep(s.pollMs, undefined, { signal: idle.signal }).catch(() => {})
  }
}

if (process.argv[1] && /runner\.(mjs|ts|js)$/.test(process.argv[1])) {
  const at = process.argv.indexOf('--evaluate')
  if (at > 0) void child(process.argv[at + 1])
  else void main()
}
