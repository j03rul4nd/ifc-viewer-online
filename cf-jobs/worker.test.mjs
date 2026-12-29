// Run: node --test cf-jobs/worker.test.mjs   (Node 22; D1 emulated with node:sqlite)
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import worker, { deps, resetCaches, cleanup, validateFiles, fragName, attachment, shareTag } from './worker.js'
import { presign } from './presign.js'

// ---- fakes ------------------------------------------------------------------
function fakeD1() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    runNow: () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    run: async () => stmt(sql, args).runNow(),
  })
  // As D1: one transaction, in order.
  const batch = async (list) => {
    db.exec('BEGIN')
    try {
      const out = list.map((s) => s.runNow())
      db.exec('COMMIT')
      return out
    } catch (e) { db.exec('ROLLBACK'); throw e }
  }
  return { prepare: (sql) => stmt(sql), batch, raw: db }
}
function fakeR2() {
  const objects = new Map()
  return {
    objects,
    head: async (k) => (objects.has(k) ? { size: objects.get(k).length } : null),
    get: async (k) => (objects.has(k) ? { body: objects.get(k), text: async () => objects.get(k) } : null),
    delete: async (keys) => { for (const k of [].concat(keys)) objects.delete(k) },
  }
}
const RUNNER = 'r'.repeat(40)
let env, mails, now
beforeEach(() => {
  resetCaches()
  now = Date.UTC(2026, 11, 7, 12)
  mails = []
  deps.now = () => now
  deps.verify = async (token) => (token.startsWith('user_') ? { sub: token, email: `${token}@example.com` } : null)
  deps.sendMail = async (_env, to, subject) => { mails.push({ to, subject }); return true }
  const flags = new Map()
  env = {
    DB: fakeD1(), BUCKET: fakeR2(), JOBS_FLAGS: { get: async (k) => flags.get(k) ?? null, flags },
    JOBS_UNSUB_SECRET: 'u'.repeat(32), RUNNER_TOKEN: RUNNER, R2_ACCOUNT_ID: 'acc', R2_ACCESS_KEY_ID: 'AK', R2_SECRET_ACCESS_KEY: 'SK',
    APP_URL: 'https://www.ifcvieweronline.eu/', ADMIN_USER_IDS: 'user_admin',
    TASTE_CREDITS: '1', TRIAL_DAYS: '14', TRIAL_JOB_CAP: '3', FREE_SHARE_DAYS: '7', PRO_SHARE_DAYS: '90',
    DAILY_JOB_CAP: '30', MAX_TRIALS_PER_DAY: '5', MAX_ACTIVE_TRIALS: '30', STORAGE_CAP_BYTES: String(8 * 1024 ** 3),
  }
})

const call = (method, path, { user, body, token } = {}) => worker.fetch(new Request(`https://jobs.test${path}`, {
  method,
  headers: { ...(user ? { Authorization: `Bearer ${user}` } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
  body: body ? JSON.stringify(body) : undefined,
}), env, { waitUntil() {} })

const compareFiles = [
  { role: 'pdf', name: 'report.pdf', bytes: 10, type: 'application/pdf' },
  { role: 'diff_json', name: 'diff.json', bytes: 2, type: 'application/json' },
]
async function create(user, kind = 'honey_compare', files = compareFiles) {
  const res = await call('POST', '/v1/jobs', { user, body: { kind, files } })
  return { res, body: await res.json() }
}
function upload(body, files, override = {}) {
  for (const u of body.uploads) {
    const f = files.find((x) => x.role === u.role)
    env.BUCKET.objects.set(u.key, override[u.role] ?? (f.role === 'diff_json' ? '{}' : 'x'.repeat(f.bytes)))
  }
}
async function deliver(user, kind = 'honey_compare', files = compareFiles) {
  const { res, body } = await create(user, kind, files)
  assert.equal(res.status, 201)
  upload(body, files)
  const done = await call('POST', `/v1/jobs/${body.jobId}/complete`, { user })
  return { create: body, done: await done.json(), status: done.status }
}

// ---- tests ------------------------------------------------------------------
test('rejects requests without a valid session', async () => {
  assert.equal((await call('GET', '/v1/quota')).status, 401)
  assert.equal((await call('GET', '/v1/quota', { user: 'bogus' })).status, 401)
})

test('validates roles and signed size caps', () => {
  assert.equal(validateFiles('honey_compare', compareFiles), null)
  assert.equal(validateFiles('honey_compare', [{ role: 'ifc', name: 'a', bytes: 1, type: 'a/b' }]), 'bad_role')
  assert.equal(validateFiles('honey_compare', [{ role: 'pdf', name: 'a', bytes: 26 * 1024 * 1024, type: 'application/pdf' }]), 'bad_size')
  assert.equal(validateFiles('large_frag', [{ role: 'ifc_in', name: 'a', bytes: 501 * 1024 * 1024, type: 'application/octet-stream' }]), 'bad_size')
  assert.equal(validateFiles('nope', compareFiles), 'bad_kind')
})

test('presigned PUT signs content-length and content-type', async () => {
  const { body } = await create('user_a')
  const url = new URL(body.uploads[0].url)
  assert.equal(url.host, 'acc.r2.cloudflarestorage.com')
  assert.equal(url.searchParams.get('X-Amz-SignedHeaders'), 'content-length;content-type;host')
  assert.equal(url.searchParams.get('X-Amz-Expires'), '900')
  assert.match(url.pathname, /^\/ifc-jobs\/out\/[\w-]+\/pdf$/)
})

test('SigV4 presign matches the AWS documented example', async () => {
  const url = await presign({
    method: 'GET', host: 'examplebucket.s3.amazonaws.com', path: '/test.txt', region: 'us-east-1',
    accessKeyId: 'AKIAIOSFODNN7EXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
    expiresIn: 86400, date: new Date('2013-05-24T00:00:00Z'),
  })
  assert.equal(new URL(url).searchParams.get('X-Amz-Signature'), 'aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404')
})

test('first taste opens a 14-day trial; trial caps at 3 jobs total; then 402 upgrade', async () => {
  const first = await deliver('user_a')
  assert.equal(first.status, 200)
  let q = await (await call('GET', '/v1/quota', { user: 'user_a' })).json()
  assert.equal(q.plan, 'trial')
  assert.equal(q.trial.until, now + 14 * 86400000)
  assert.equal(q.trial.used, 1)
  assert.equal(q.taste.compare.remaining, 0)
  assert.equal((await deliver('user_a')).status, 200)
  assert.equal((await deliver('user_a', 'honey_fix_report', [{ role: 'ifc', name: 'f.ifc', bytes: 5, type: 'application/octet-stream' }])).status, 200)
  const fourth = await create('user_a')
  assert.equal(fourth.res.status, 402)
  assert.deepEqual(fourth.body, { reason: 'upgrade' })
})

test('taste credits are lifetime, not monthly: no reset next month after the trial lapses', async () => {
  await deliver('user_b')
  now += 60 * 86400000 // two months later, trial over
  const again = await create('user_b')
  assert.equal(again.res.status, 402)
  assert.equal(again.body.reason, 'upgrade')
  // A different kind still has its own taste credit (no new trial window).
  const frag = await create('user_b', 'large_frag', [{ role: 'ifc_in', name: 'm.ifc', bytes: 4, type: 'application/octet-stream' }])
  assert.equal(frag.res.status, 201)
  assert.equal(frag.body.tier, 'free')
})

test('a failed upload does not consume the allowance', async () => {
  const { body } = await create('user_c')
  upload(body, compareFiles, { pdf: 'short' })
  const res = await call('POST', `/v1/jobs/${body.jobId}/complete`, { user: 'user_c' })
  assert.equal(res.status, 400)
  assert.equal((await res.json()).error, 'upload_mismatch')
  const q = await (await call('GET', '/v1/quota', { user: 'user_c' })).json()
  assert.equal(q.taste.compare.remaining, 1)
  assert.equal(env.BUCKET.objects.size, 0)
})

test('paid plans are not limited and keep outputs 90 days; free/trial 7 days', async () => {
  env.DB.raw.exec("INSERT INTO accounts (user_id, plan, trial_jobs) VALUES ('user_pro','pro',0)")
  for (let i = 0; i < 4; i++) {
    const r = await deliver('user_pro')
    assert.equal(r.status, 200)
    assert.equal(r.done.expiresAt, now + 90 * 86400000)
  }
  const t = await deliver('user_t')
  assert.equal(t.done.expiresAt, now + 7 * 86400000)
})

test('IFC size by plan: free 150 MB, paid PRO_IFC_MAX_MB, refused before any credit is spent', async () => {
  const big = (mb) => [{ role: 'ifc_in', name: 'm.ifc', bytes: mb * 1024 * 1024, type: 'application/octet-stream' }]
  const maxOf = async (user) => (await (await call('GET', '/v1/quota', { user })).json()).maxIfcMb
  env.DB.raw.exec("INSERT INTO accounts (user_id, plan, trial_jobs) VALUES ('user_big','pro',0)")

  // Until the runner is updated, paid plans stay at 150 MB.
  assert.equal(await maxOf('user_big'), 150)
  assert.equal((await create('user_big', 'large_frag', big(300))).res.status, 400)

  env.PRO_IFC_MAX_MB = '500'
  assert.equal(await maxOf('user_big'), 500)
  assert.equal((await create('user_big', 'large_frag', big(500))).res.status, 201)

  assert.equal(await maxOf('user_small'), 150)
  const refused = await create('user_small', 'large_frag', big(151))
  assert.equal(refused.res.status, 402)
  assert.deepEqual(refused.body, { reason: 'upgrade' })
  const q = await (await call('GET', '/v1/quota', { user: 'user_small' })).json()
  assert.equal(q.taste.frag.remaining, 1)
  assert.equal((await create('user_small', 'large_frag', big(150))).res.status, 201)
})

test('share page is noindex, attachment-only downloads, revocable, expires', async () => {
  const { done, create: c } = await deliver('user_d')
  assert.equal(mails.length, 1)
  const page = await call('GET', `/s/${done.shareId}`)
  assert.equal(page.status, 200)
  assert.match(page.headers.get('X-Robots-Tag'), /noindex/)
  assert.match(page.headers.get('Content-Security-Policy'), /default-src 'none'/)
  assert.match(await page.text(), /ref=rr-/)
  const file = await call('GET', `/s/${done.shareId}/pdf`)
  assert.match(file.headers.get('Content-Disposition'), /^attachment/)
  assert.equal(file.headers.get('X-Content-Type-Options'), 'nosniff')
  assert.equal(env.DB.raw.prepare('SELECT opens FROM jobs').get().opens, 1)
  // Someone else cannot revoke; the owner can.
  assert.equal((await call('DELETE', `/v1/jobs/${c.jobId}`, { user: 'user_x' })).status, 404)
  assert.equal((await call('DELETE', `/v1/jobs/${c.jobId}`, { user: 'user_d' })).status, 200)
  assert.equal((await call('GET', `/s/${done.shareId}`)).status, 404)
  assert.equal(env.BUCKET.objects.size, 0)
})

test('kill-switch pauses new jobs and the runner claim', async () => {
  env.JOBS_FLAGS.flags.set('jobs:off', '1')
  const r = await create('user_e')
  assert.equal(r.res.status, 503)
  assert.equal(r.body.reason, 'paused')
  assert.equal((await call('POST', '/v1/runner/claim', { token: RUNNER })).status, 204)
})

test('runner: auth, priority pro > trial > free, done delivers, fail refunds', async () => {
  const frag = [{ role: 'ifc_in', name: 'm.ifc', bytes: 4, type: 'application/octet-stream' }]
  assert.equal((await call('POST', '/v1/runner/claim', { token: 'short' })).status, 401)
  // Free (lapsed trial) job first in time, then a pro one.
  await deliver('user_f'); now += 30 * 86400000
  const free = await deliver('user_f', 'large_frag', frag)
  assert.equal(free.done.status, 'queued')
  now += 1000
  env.DB.raw.exec("INSERT INTO accounts (user_id, plan, trial_jobs) VALUES ('user_p','founder',0)")
  const pro = await deliver('user_p', 'large_frag', frag)
  const claim = await (await call('POST', '/v1/runner/claim', { token: RUNNER })).json()
  assert.equal(claim.jobId, pro.create.jobId)
  env.BUCKET.objects.set(`out/${claim.jobId}/model.frag`, 'frag-bytes')
  const done = await call('POST', `/v1/runner/${claim.jobId}/done`, { token: RUNNER })
  assert.equal(done.status, 200)
  assert.equal(env.BUCKET.objects.has(`in/${claim.jobId}/ifc_in`), false)
  const next = await (await call('POST', '/v1/runner/claim', { token: RUNNER })).json()
  assert.equal(next.jobId, free.create.jobId)
  const fail = await call('POST', `/v1/runner/${next.jobId}/fail`, { token: RUNNER, body: { errorKind: 'bad_ifc' } })
  assert.equal((await fail.json()).status, 'failed')
  const q = await (await call('GET', '/v1/quota', { user: 'user_f' })).json()
  assert.equal(q.taste.frag.remaining, 1)
})

test('cron: expired lease retries then fails; done outputs expire and are deleted', async () => {
  const frag = [{ role: 'ifc_in', name: 'm.ifc', bytes: 4, type: 'application/octet-stream' }]
  const j = await deliver('user_g', 'large_frag', frag)
  await call('POST', '/v1/runner/claim', { token: RUNNER })
  now += 16 * 60000
  await cleanup(env)
  assert.equal(env.DB.raw.prepare('SELECT status, attempts FROM jobs WHERE id=?').get(j.create.jobId).status, 'queued')
  await call('POST', '/v1/runner/claim', { token: RUNNER })
  now += 16 * 60000
  await cleanup(env)
  assert.equal(env.DB.raw.prepare('SELECT status FROM jobs WHERE id=?').get(j.create.jobId).status, 'failed')

  const d = await deliver('user_h')
  now += 8 * 86400000
  await cleanup(env)
  assert.equal(env.DB.raw.prepare('SELECT status FROM jobs WHERE id=?').get(d.create.jobId).status, 'expired')
  assert.equal((await call('GET', `/s/${d.done.shareId}`)).status, 404)
  assert.equal([...env.BUCKET.objects.keys()].filter((k) => k.includes(d.create.jobId)).length, 0)
})

test('global daily cap answers 503 capacity', async () => {
  env.DAILY_JOB_CAP = '1'
  await create('user_i')
  const r = await create('user_j')
  assert.equal(r.res.status, 503)
  assert.equal(r.body.reason, 'capacity')
})

test('trial guards: max trials per day and storage cap answer 503 capacity before any upload URL', async () => {
  env.MAX_TRIALS_PER_DAY = '1'
  await deliver('user_k')
  const r = await create('user_l')
  assert.equal(r.res.status, 503)
  assert.equal(r.body.reason, 'capacity')
  assert.equal(r.body.uploads, undefined)
  const q = await (await call('GET', '/v1/quota', { user: 'user_l' })).json()
  assert.equal(q.taste.compare.remaining, 1)
  env.MAX_TRIALS_PER_DAY = '5'; env.MAX_ACTIVE_TRIALS = '1'
  assert.equal((await create('user_m')).res.status, 503)
  env.MAX_ACTIVE_TRIALS = '30'; env.STORAGE_CAP_BYTES = '5'
  assert.equal((await create('user_n')).body.reason, 'capacity')
})

test('a converted model keeps its file name, readable by the web app', async () => {
  assert.equal(fragName('Hospital.IFC'), 'Hospital.frag')
  assert.equal(fragName('.ifc'), 'model.frag')
  assert.equal(fragName(undefined), 'model.frag')
  assert.doesNotThrow(() => new Headers({ 'Content-Disposition': attachment('a"\r\nX: 1\ud800.frag') }))

  const name = 'Edificio Nº1 (上海).ifc'
  await deliver('user_n', 'large_frag', [{ role: 'ifc_in', name, bytes: 4, type: 'application/octet-stream' }])
  const claim = await (await call('POST', '/v1/runner/claim', { token: RUNNER })).json()
  env.BUCKET.objects.set(`out/${claim.jobId}/model.frag`, 'frag-bytes')
  const { shareId } = await (await call('POST', `/v1/runner/${claim.jobId}/done`, { token: RUNNER })).json()
  const res = await worker.fetch(new Request(`https://jobs.x/s/${shareId}/frag`, { headers: { Origin: 'https://www.ifcvieweronline.eu' } }), env, {})
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('Access-Control-Expose-Headers'), 'Content-Disposition')
  const cd = res.headers.get('Content-Disposition')
  assert.equal(decodeURIComponent(/filename\*=UTF-8''(\S+)$/.exec(cd)[1]), 'Edificio Nº1 (上海).frag')
})

// ---- a job changes state once, from the state the request saw ---------------
const IFC = [{ role: 'ifc_in', name: 'm.ifc', bytes: 4, type: 'application/octet-stream' }]
const row = (id) => env.DB.raw.prepare('SELECT * FROM jobs WHERE id=?').get(id)
const fixFiles = [{ role: 'ifc', name: 'fixed.ifc', bytes: 8, type: 'application/octet-stream' }]

test('a job cancelled while it is being completed stays cancelled', async () => {
  for (const [kind, files] of [['large_frag', IFC], ['honey_compare', compareFiles]]) {
    const { body } = await create('user_race', kind, files)
    upload(body, files)
    const head = env.BUCKET.head
    let cancelled = false
    env.BUCKET.head = async (k) => {
      const found = await head(k)
      if (!cancelled) { cancelled = true; await call('DELETE', `/v1/jobs/${body.jobId}`, { user: 'user_race' }) }
      return found
    }
    // The second file of a comparison is already gone: that is not a failed upload either.
    const r = await call('POST', `/v1/jobs/${body.jobId}/complete`, { user: 'user_race' })
    env.BUCKET.head = head
    assert.equal(r.status, 409, kind)
    assert.equal(row(body.jobId).status, 'revoked', kind)
    assert.equal(row(body.jobId).share_id, null)
  }
  assert.equal(mails.length, 0)
  assert.equal((await call('POST', '/v1/runner/claim', { token: RUNNER })).status, 204)
})

test('several failed completes at once give the allowance back once', async () => {
  await deliver('user_par')
  await deliver('user_par', 'honey_fix_report', fixFiles)
  const { body } = await create('user_par')
  const used = () => env.DB.raw.prepare("SELECT trial_jobs FROM accounts WHERE user_id='user_par'").get().trial_jobs
  assert.equal(used(), 3)
  // All of them read the job before any of them closes it.
  const head = env.BUCKET.head
  let waiting = 0, open
  const gate = new Promise((r) => { open = r })
  env.BUCKET.head = async (k) => { if (++waiting === 4) open(); await gate; return head(k) }
  const all = await Promise.all(Array.from({ length: 4 }, () => call('POST', `/v1/jobs/${body.jobId}/complete`, { user: 'user_par' })))
  env.BUCKET.head = head
  assert.deepEqual(all.map((r) => r.status).sort(), [400, 409, 409, 409])
  assert.equal(used(), 2)
})

test('the runner cannot deliver or requeue a job cancelled meanwhile', async () => {
  const j = await deliver('user_rr', 'large_frag', IFC)
  const id = j.create.jobId
  await call('POST', '/v1/runner/claim', { token: RUNNER })
  env.BUCKET.objects.set(`out/${id}/model.frag`, 'frag')
  const head = env.BUCKET.head
  env.BUCKET.head = async (k) => { const f = await head(k); await call('DELETE', `/v1/jobs/${id}`, { user: 'user_rr' }); return f }
  assert.equal((await call('POST', `/v1/runner/${id}/done`, { token: RUNNER })).status, 409)
  env.BUCKET.head = head
  assert.equal(row(id).status, 'revoked')
  assert.equal(mails.length, 0)
})

test('cron: files that arrive after a job ended are deleted, for every kind', async () => {
  const ids = []
  for (const [kind, files] of [['large_frag', IFC], ['honey_compare', compareFiles], ['honey_fix_report', fixFiles]]) {
    const { body } = await create('user_admin', kind, files)
    await call('DELETE', `/v1/jobs/${body.jobId}`, { user: 'user_admin' })
    upload(body, files)
    ids.push(body.jobId)
  }
  // Converted, then its IFC sent again: the result stays, the IFC goes.
  const ok = await deliver('user_admin', 'large_frag', IFC)
  await call('POST', '/v1/runner/claim', { token: RUNNER })
  env.BUCKET.objects.set(`out/${ok.create.jobId}/model.frag`, 'frag')
  await call('POST', `/v1/runner/${ok.create.jobId}/done`, { token: RUNNER })
  upload(ok.create, IFC)
  const live = await deliver('user_admin')
  now += 3600000
  await cleanup(env)
  const left = [...env.BUCKET.objects.keys()].sort()
  assert.deepEqual(left, [`out/${ok.create.jobId}/model.frag`, ...live.create.uploads.map((u) => u.key)].sort())
})

test('a file too heavy to convert is tried once; a free conversion counts, a paid one does not', async () => {
  for (const kind of ['timeout', 'oom']) {
    const user = `user_${kind}`
    const j = await deliver(user, 'large_frag', IFC)
    await call('POST', '/v1/runner/claim', { token: RUNNER })
    const r = await call('POST', `/v1/runner/${j.create.jobId}/fail`, { token: RUNNER, body: { errorKind: kind } })
    assert.equal((await r.json()).status, 'failed')
    assert.equal((await call('POST', '/v1/runner/claim', { token: RUNNER })).status, 204)
    const seen = await (await call('GET', `/v1/jobs/${j.create.jobId}`, { user })).json()
    assert.equal(seen.errorKind, kind)
    assert.equal(seen.counted, true)
    const q = await (await call('GET', '/v1/quota', { user })).json()
    assert.equal(q.taste.frag.remaining, 0)
  }
  const p = await deliver('user_admin', 'large_frag', IFC)
  await call('POST', '/v1/runner/claim', { token: RUNNER })
  await call('POST', `/v1/runner/${p.create.jobId}/fail`, { token: RUNNER, body: { errorKind: 'timeout' } })
  assert.equal((await (await call('GET', `/v1/jobs/${p.create.jobId}`, { user: 'user_admin' })).json()).counted, false)
})

test('a job that failed before this version was given back: it does not say that it counted', async () => {
  const j = await deliver('user_before', 'large_frag', IFC)
  for (const charge of ['taste', 'trial']) for (const kind of ['timeout', 'oom']) {
    env.DB.raw.prepare("UPDATE jobs SET status='failed', charge=?, error_kind=? WHERE id=?").run(charge, kind, j.create.jobId)
    assert.equal((await (await call('GET', `/v1/jobs/${j.create.jobId}`, { user: 'user_before' })).json()).counted, false)
  }
})

test('analytics and page links never carry the id that opens the files', async () => {
  const d = await deliver('user_tag')
  const { shareId } = d.done
  env.POSTHOG_KEY = 'phc_test'
  const sent = []
  const realFetch = globalThis.fetch
  globalThis.fetch = async (_url, init) => { sent.push(init.body); return new Response('{}') }
  let page
  try { page = await (await call('GET', `/s/${shareId}`)).text() } finally { globalThis.fetch = realFetch }
  assert.equal(sent.length, 1)
  assert.ok(!sent[0].includes(shareId))
  const tag = await shareTag(shareId)
  assert.match(tag, /^[0-9a-f]{16}$/)
  assert.equal(JSON.parse(sent[0]).distinct_id, `share-${tag}`)
  assert.ok(page.includes(`/?ref=rr-${tag}"`))
  assert.ok(!page.includes(`rr-${shareId}`))
  assert.equal((await call('GET', `/s/${tag}`)).status, 404)
})

// ---- a company that pays ----------------------------------------------------
const frag = [{ role: 'ifc_in', name: 'Hospital.ifc', bytes: 60 * 1024 * 1024, type: 'application/octet-stream' }]
/** People of org_a (plan with `limit` files a month) are user_a*; user_solo works alone. */
function company(limit = 3) {
  const asked = []
  env.ACCOUNT_API_URL = 'https://api.test/'
  deps.verify = async (t) => (t.startsWith('user_') ? { sub: t, email: `${t}@example.com`, ...(t.startsWith('user_a') ? { o: { id: 'org_a' } } : t.startsWith('user_b') ? { org_id: 'org_b' } : {}) } : null)
  const was = deps.entitlement
  deps.entitlement = async (_env, t) => { asked.push(t); return { org: t.startsWith('user_a') ? { id: 'org_a', plan: 'reception', cloudMonth: limit } : { id: 'org_b', plan: 'free', cloudMonth: 0 } } }
  return { asked, was }
}
const used = async (user) => (await (await call('GET', '/v1/quota', { user })).json()).company

test('the people of a company share its files of the month', async () => {
  company(3)
  for (const u of ['user_a1', 'user_a2', 'user_a1']) assert.equal((await create(u, 'large_frag', frag)).res.status, 201)
  assert.deepEqual(await used('user_a2'), { used: 3, limit: 3, resetsAt: Date.UTC(2027, 0, 1) })
  const { res, body } = await create('user_a3', 'large_frag', frag)
  assert.equal(res.status, 402); assert.deepEqual(body, { reason: 'month', used: 3, limit: 3, resetsAt: Date.UTC(2027, 0, 1) })
  // What the browser makes and sends does not count.
  assert.equal((await create('user_a3')).res.status, 201)
  now = Date.UTC(2027, 0, 1, 0, 1)
  assert.equal((await create('user_a3', 'large_frag', frag)).res.status, 201)
  assert.equal((await used('user_a1')).used, 1)
})
test('two at once never take the last one twice', async () => {
  company(1)
  const out = await Promise.all(['user_a1', 'user_a2', 'user_a3'].map((u) => create(u, 'large_frag', frag)))
  assert.deepEqual(out.map((x) => x.res.status).sort(), [201, 402, 402])
})
test('a file that fails is given back once, to the month it was taken from', async () => {
  company(3)
  const { body } = await create('user_a1', 'large_frag', frag)
  await create('user_a2', 'large_frag', frag)
  now = Date.UTC(2027, 0, 1, 0, 1)
  await create('user_a2', 'large_frag', frag)
  // Nothing was uploaded: complete fails.
  assert.equal((await call('POST', `/v1/jobs/${body.jobId}/complete`, { user: 'user_a1' })).status, 400)
  assert.equal((await call('POST', `/v1/jobs/${body.jobId}/complete`, { user: 'user_a1' })).status, 409)
  const rows = env.DB.raw.prepare('SELECT month, used FROM company_months ORDER BY month').all().map((r) => ({ ...r }))
  assert.deepEqual(rows, [{ month: '2026-12', used: 1 }, { month: '2027-01', used: 1 }])
  assert.equal((await (await call('GET', `/v1/jobs/${body.jobId}`, { user: 'user_a1' })).json()).counted, false)
})
test('the guards of what is free do not stop a company, nor a company uses them up', async () => {
  company(50); env.DAILY_JOB_CAP = '2'
  for (let i = 0; i < 4; i++) assert.equal((await create('user_a1', 'large_frag', frag)).res.status, 201)
  assert.equal((await create('user_solo')).res.status, 201)
  assert.equal((await create('user_solo2')).res.status, 201)
  assert.equal((await create('user_solo3')).res.status, 503)
  assert.equal((await create('user_a1', 'large_frag', frag)).res.status, 201)
})
test('who works alone is not asked about, and a company without a plan is like anybody', async () => {
  const { asked } = company()
  assert.equal((await create('user_solo')).res.status, 201); assert.deepEqual(asked, [])
  assert.equal(await used('user_b1'), null)
  assert.equal((await create('user_b1', 'large_frag', frag)).res.status, 201) // their free one
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM company_months').get().n, 0)
})
test('if the account API does not answer, nobody is told to buy; what was known lasts', async () => {
  company(3)
  const ok = deps.entitlement
  deps.entitlement = async () => { throw new Error('down') }
  const { res, body } = await create('user_a1', 'large_frag', frag)
  assert.equal(res.status, 503); assert.deepEqual(body, { reason: 'account' })
  deps.entitlement = ok
  assert.equal((await create('user_a1', 'large_frag', frag)).res.status, 201)
  now += 10 * 60_000; deps.entitlement = async () => { throw new Error('down') }
  assert.equal((await create('user_a1', 'large_frag', frag)).res.status, 201)
})
test('an answer about another company is not believed', async () => {
  company(3)
  deps.entitlement = async () => ({ org: { id: 'org_other', cloudMonth: 999 } })
  assert.equal(await used('user_a1'), null)
})

