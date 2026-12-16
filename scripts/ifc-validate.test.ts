// @vitest-environment node
// The script customers download, run as they run it, against a small fake API.
import { execFile } from 'node:child_process'
import { createServer, type Server } from 'node:http'
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'

const SCRIPT = resolve(__dirname, '../public/cli/ifc-validate.mjs')
let server: Server, url: string, dir: string
let log: { line: string; auth?: string; body: string }[] = []
let score = 84, deny: number | null = null, known = false

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ifcv-'))
  await mkdir(join(dir, 'sub')); await writeFile(join(dir, 'a.ifc'), 'ISO-10303-21;A'); await writeFile(join(dir, 'sub', 'b.IFC'), 'ISO-10303-21;BB'); await writeFile(join(dir, 'notes.txt'), 'x')
  server = createServer((q, r) => {
    let body = ''
    q.on('data', (c) => { body += c }).on('end', () => {
      log.push({ line: `${q.method} ${q.url}`, auth: q.headers.authorization, body })
      const send = (s: number, j: object) => { r.writeHead(s, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(j)) }
      if (q.method === 'PUT') return send(200, {})
      if (deny) return send(deny, { error: { code: 'insufficient_credits', message: 'no credits left' } })
      const done = { id: 'v1', status: 'done', score, min_score: 70, failed_specs: 0, passed: score >= 70, failed_rules: [{ rule_id: 'NO_SPACES', count: 3 }] }
      if (q.url === '/v1/validations') return send(201, known ? { validation: done, upload: null } : { validation: { id: 'v1', status: 'waiting_for_file' }, upload: { url: `${url}/put` } })
      if (q.url!.endsWith('/start')) return send(202, { validation: { id: 'v1', status: 'queued' } })
      return send(200, { validation: done })
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}`
})
afterAll(async () => { server.close(); await rm(dir, { recursive: true }) })
beforeEach(() => { log = []; score = 84; deny = null; known = false })

const run = (args: string[], env: object = {}) => new Promise<{ code: number; out: string; err: string }>((done) =>
  execFile(process.execPath, [SCRIPT, ...args], { env: { PATH: process.env.PATH, IFC_API_URL: url, IFC_API_KEY: 'ifck_x', IFC_POLL_MS: '5', ...env } as NodeJS.ProcessEnv },
    (e, out, err) => done({ code: e ? Number(e.code) : 0, out, err })))

it('uploads the file, waits for the result and passes', async () => {
  const r = await run([join(dir, 'a.ifc')])
  expect(r).toMatchObject({ code: 0 }); expect(r.out).toContain('84/100 (minimum 70)')
  expect(log.map((l) => l.line)).toEqual(['POST /v1/validations', 'PUT /put', 'POST /v1/validations/v1/start', 'GET /v1/validations/v1'])
  expect(JSON.parse(log[0].body)).toMatchObject({ file_name: 'a.ifc', size_bytes: 14 })
  expect(log[1]).toMatchObject({ auth: undefined, body: 'ISO-10303-21;A' })
})
it('fails the pipeline when a file does not reach the minimum', async () => {
  const r = await run([dir, '--min', '90'])
  expect(r.code).toBe(1); expect(r.out).toContain('NO_SPACES: 3')
  expect(log.filter((l) => l.line === 'POST /v1/validations').map((l) => JSON.parse(l.body).file_name)).toEqual(['a.ifc', 'b.IFC'])
})
it('does not upload a file already checked', async () => {
  known = true
  expect((await run([join(dir, 'a.ifc'), '--json'])).code).toBe(0)
  expect(log).toHaveLength(1)
})
it('stops at the first file when there are no credits', async () => {
  deny = 402
  const r = await run([dir])
  expect(r.code).toBe(2); expect(r.err).toContain('no credits left'); expect(log).toHaveLength(1)
})
it('says what is missing', async () => {
  expect((await run([])).code).toBe(2)
  expect((await run([dir], { IFC_API_KEY: '' })).err).toContain('IFC_API_KEY')
  expect((await run([join(dir, 'nope.ifc')])).code).toBe(2)
})
