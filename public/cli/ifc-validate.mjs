#!/usr/bin/env node
// Validate IFC files with IFC Viewer Online, from a terminal, a pipeline or a
// shared folder. One file, no dependencies, Node 20 or later.
//
//   IFC_API_URL=https://… IFC_API_KEY=ifck_… node ifc-validate.mjs model.ifc
//
//   node ifc-validate.mjs <file or folder> [more…]
//     --min <0-100>   minimum score (default: your company's standard)
//     --watch         keep looking for new or changed files in the folder
//     --every <min>   minutes between looks with --watch (default 5)
//     --json          one JSON result a line, for other programs
//
// Exit codes: 0 all pass · 1 some file does not pass · 2 something went wrong.
// The same file is never charged twice, so running this again is safe.

import { createHash } from 'node:crypto'
import { createReadStream, openAsBlob } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { parseArgs } from 'node:util'

const POLL_MS = Number(process.env.IFC_POLL_MS) || 5_000
const GIVE_UP_MS = 30 * 60_000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
class Fatal extends Error {}

function settings() {
  let a
  try { a = parseArgs({ allowPositionals: true, options: { min: { type: 'string' }, watch: { type: 'boolean' }, every: { type: 'string' }, json: { type: 'boolean' } } }) }
  catch (e) { throw new Fatal(e.message) }
  const min = a.values.min === undefined ? null : Number(a.values.min)
  const every = Number(a.values.every ?? 5)
  if (min !== null && !(min >= 0 && min <= 100)) throw new Fatal('--min goes from 0 to 100')
  if (!(every > 0)) throw new Fatal('--every is a number of minutes')
  if (!a.positionals.length) throw new Fatal('Say which file or folder to check: node ifc-validate.mjs model.ifc')
  const url = (process.env.IFC_API_URL ?? '').replace(/\/+$/, ''), key = process.env.IFC_API_KEY ?? ''
  if (!url || !key) throw new Fatal('Set IFC_API_URL and IFC_API_KEY (workspace, API).')
  return { paths: a.positionals, min, every, watch: !!a.values.watch, json: !!a.values.json, url, key }
}

async function call(s, method, path, body) {
  for (let attempt = 1; ; attempt++) {
    let res = null, data = {}
    try {
      res = await fetch(`${s.url}${path}`, { method, headers: { Authorization: `Bearer ${s.key}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30_000) })
      data = await res.json().catch(() => ({}))
    } catch { /* no connection: tried again below */ }
    if (res?.ok) return data
    const again = !res || res.status === 429 || res.status === 502 || res.status === 504
    if (again && attempt < 4) { await sleep((Number(res?.headers.get('Retry-After')) || attempt * 2) * 1000); continue }
    const text = res ? `${data.error?.message ?? 'unexpected answer'} (${data.error?.code ?? res.status})` : 'no connection to the API'
    // A problem with the key, the plan or the credits is the same for every file.
    if (!res || [401, 402, 503].includes(res.status)) throw new Fatal(text)
    throw new Error(text)
  }
}

async function sha256(path) {
  const h = createHash('sha256')
  for await (const chunk of createReadStream(path)) h.update(chunk)
  return h.digest('hex')
}

async function validate(s, path) {
  const declared = { file_name: basename(path), file_hash: await sha256(path), size_bytes: (await stat(path)).size }
  let { validation: v, upload } = await call(s, 'POST', '/v1/validations', declared)
  if (upload) {
    // The key never goes to the storage address.
    const put = await fetch(upload.url, { method: 'PUT', body: await openAsBlob(path) }).catch(() => null)
    if (!put?.ok) throw new Error(`the upload failed (${put?.status ?? 'no connection'})`)
  }
  if (upload || v.status === 'failed') v = (await call(s, 'POST', `/v1/validations/${v.id}/start`)).validation
  for (const t0 = Date.now(); v.status === 'queued' || v.status === 'running';) {
    if (Date.now() - t0 > GIVE_UP_MS) throw new Error('no result after 30 minutes. Run it again later: it will not be charged twice')
    await sleep(POLL_MS)
    v = (await call(s, 'GET', `/v1/validations/${v.id}`)).validation
  }
  const passed = v.status === 'done' && (s.min === null ? v.passed === true : v.score >= s.min && !v.failed_specs)
  return { ...v, passed }
}

function report(s, path, r) {
  if (s.json) { console.log(JSON.stringify({ path, ...r })); return }
  if (r.score === null || r.score === undefined) { console.log(`✗ ${path}: ${r.reason ?? r.status}`); return }
  console.log(`${r.passed ? '✓' : '✗'} ${path}: ${r.score}/100 (minimum ${s.min ?? r.min_score})${r.failed_specs ? `, ${r.failed_specs} requirements not met` : ''}`)
  if (!r.passed) for (const f of (r.failed_rules ?? []).slice(0, 5)) console.log(`    ${f.rule_id}: ${f.count}`)
}

async function ifcIn(path) {
  if (!(await stat(path)).isDirectory()) return [path]
  const all = await readdir(path, { recursive: true, withFileTypes: true })
  return all.filter((e) => e.isFile() && /\.ifc$/i.test(e.name) && !/^[.~]/.test(e.name)).map((e) => join(e.parentPath ?? e.path, e.name)).sort()
}

/** Checks every path. Returns the exit code. */
async function run(s, paths) {
  let code = 0
  for (const p of paths) {
    try {
      const r = await validate(s, p)
      report(s, p, r)
      if (!r.passed && code === 0) code = 1
    } catch (e) {
      if (e instanceof Fatal) throw e
      if (s.json) console.log(JSON.stringify({ path: p, error: e.message })); else console.error(`✗ ${p}: ${e.message}`)
      code = 2
    }
  }
  return code
}

async function watch(s) {
  const done = new Map(), last = new Map()
  console.error(`Watching ${s.paths.join(', ')} every ${s.every} min. Ctrl+C stops it.`)
  for (;;) {
    try {
      for (const p of (await Promise.all(s.paths.map(ifcIn))).flat()) {
        const st = await stat(p), mark = `${st.size}:${st.mtimeMs}`
        // Still being copied: wait until it looks the same twice.
        const settled = last.get(p) === mark
        last.set(p, mark)
        if (!settled || done.get(p) === mark) continue
        if (await run(s, [p]) < 2) done.set(p, mark)
      }
    } catch (e) { console.error(e.message) }
    await sleep(s.every * 60_000)
  }
}

try {
  const s = settings()
  if (s.watch) await watch(s)
  const files = (await Promise.all(s.paths.map(ifcIn))).flat()
  if (!files.length) throw new Fatal('There are no .ifc files there.')
  process.exitCode = await run(s, files)
} catch (e) {
  console.error(e instanceof Fatal || e.code === 'ENOENT' ? e.message : e)
  process.exitCode = 2
}
