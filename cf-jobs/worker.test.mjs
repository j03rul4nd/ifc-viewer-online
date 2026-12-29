// Run: node --test cf-jobs/worker.test.mjs   (Node 22; D1 emulated with node:sqlite)
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import * as entry from './worker.js'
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
let env, mails, now, api
beforeEach(() => {
  resetCaches()
  now = Date.UTC(2026, 11, 7, 12)
  mails = []
  deps.now = () => now
  // 'user_a@org_1' = user_a with org_1 active in the session.
  deps.verify = async (token) => {
    if (!token.startsWith('user_')) return null
    const [sub, org] = token.split('@')
    return { sub, email: `${sub}@example.com`, ...(org ? { o: { id: org } } : {}) }
  }
  deps.sendMail = async (_env, to, subject) => { mails.push({ to, subject }); return true }
  // ifc-cloud-api /entitlement: api.answer(token) → [status, body] or throws.
  api = { calls: [], answer: () => [200, { plan: 'free', planStatus: 'active', graceUntil: null, orgId: null, org: null }] }
  deps.fetchEntitlement = async (url, init) => {
    api.calls.push({ url, auth: init.headers.Authorization })
    const [status, body] = api.answer(init.headers.Authorization)
    return Response.json(body, { status })
  }
  const flags = new Map()
  env = {
    DB: fakeD1(), BUCKET: fakeR2(), JOBS_FLAGS: { get: async (k) => flags.get(k) ?? null, flags },
    JOBS_UNSUB_SECRET: 'u'.repeat(32), RUNNER_TOKEN: RUNNER, R2_ACCOUNT_ID: 'acc', R2_ACCESS_KEY_ID: 'AK', R2_SECRET_ACCESS_KEY: 'SK',
    APP_URL: 'https://www.ifcvieweronline.eu/', ADMIN_USER_IDS: 'user_admin',
    TASTE_CREDITS: '1', TRIAL_DAYS: '14', TRIAL_JOB_CAP: '3', FREE_SHARE_DAYS: '7', PRO_SHARE_DAYS: '90',
    FREE_DAILY_JOB_CAP: '30', PAID_DAILY_JOB_CAP: '1000', PAYER_OPEN_UPLOADS: '1000', MAX_TRIALS_PER_DAY: '5', MAX_ACTIVE_TRIALS: '30', STORAGE_CAP_BYTES: String(8 * 1024 ** 3),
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
  assert.equal(validateFiles('large_frag', [{ role: 'ifc_in', name: 'a', bytes: 600 * 1024 * 1024, type: 'application/octet-stream' }]), null)
  assert.equal(validateFiles('large_frag', [{ role: 'ifc_in', name: 'a', bytes: 600 * 1024 * 1024 + 1, type: 'application/octet-stream' }]), 'bad_size')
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
  env.FREE_DAILY_JOB_CAP = '1'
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

// ---- paid plans and heavy files (T-502) ---------------------------------------
const MiB = 1024 * 1024
const HOUR = 3600_000
const ifc = (bytes = 4) => [{ role: 'ifc_in', name: 'm.ifc', bytes, type: 'application/octet-stream' }]
const PRO = { plan: 'pro', planStatus: 'active', graceUntil: null, orgId: null, org: null }
const API = 'https://api.test/entitlement'
const paidApi = (body = PRO) => { env.ENTITLEMENT_URL = API; api.answer = () => [200, body] }
const quotaOf = async (user) => (await call('GET', '/v1/quota', { user })).json()
const row = (id) => env.DB.raw.prepare('SELECT * FROM jobs WHERE id=?').get(id)
const runner = async (path, body) => { const r = await call('POST', `/v1/runner/${path}`, { token: RUNNER, body }); return { status: r.status, body: r.status === 204 ? null : await r.json() } }

test('free: over 150 MB answers 402 with the limit, and costs no credit and no trial', async () => {
  const r = await create('user_a', 'large_frag', ifc(150 * MiB + 1))
  assert.equal(r.res.status, 402)
  assert.deepEqual(r.body, { reason: 'upgrade', maxBytes: 150 * MiB })
  const q = await quotaOf('user_a')
  assert.equal(q.taste.frag.remaining, 1)
  assert.equal(q.trial.until, null)
  assert.equal(q.maxBytes.frag, 150 * MiB)
  assert.equal(q.monthly.frag, null)
  assert.equal((await create('user_a', 'large_frag', ifc(150 * MiB))).res.status, 201)
  // A trial is not a paid plan.
  assert.equal((await quotaOf('user_a')).plan, 'trial')
  assert.equal((await create('user_a', 'large_frag', ifc(150 * MiB + 1))).res.status, 402)
})

test('paid: up to 600 MB, never more; other roles keep their limits', async () => {
  paidApi()
  const ok = await create('user_p', 'large_frag', ifc(600 * MiB))
  assert.equal(ok.res.status, 201)
  assert.equal(ok.body.tier, 'pro')
  assert.equal(new URL(ok.body.uploads[0].url).searchParams.get('X-Amz-Expires'), '7200')
  const over = await create('user_p', 'large_frag', ifc(600 * MiB + 1))
  assert.equal(over.res.status, 400)
  assert.equal(over.body.error, 'bad_size')
  assert.equal((await create('user_p', 'honey_fix_report', [{ role: 'ifc', name: 'f.ifc', bytes: 151 * MiB, type: 'application/octet-stream' }])).body.error, 'bad_size')
  const q = await quotaOf('user_p')
  assert.equal(q.plan, 'pro')
  assert.equal(q.maxBytes.frag, 600 * MiB)
  assert.equal(q.retentionDays, 90)
  assert.equal(env.DB.raw.prepare("SELECT plan FROM accounts WHERE user_id='user_p'").get().plan, 'free')
})

test('who counts as paid', async () => {
  const later = new Date(now + 1000).toISOString(), before = new Date(now - 1000).toISOString()
  const free = { plan: 'free', planStatus: 'active', graceUntil: null }
  const cases = [
    [PRO, 'pro'], [free, 'free'],
    [{ ...PRO, plan: 'team' }, 'pro'], [{ ...PRO, plan: 'org' }, 'pro'], [{ ...PRO, plan: 'developer' }, 'free'],
    [{ ...PRO, planStatus: 'past_due', graceUntil: later }, 'pro'],
    [{ ...PRO, planStatus: 'past_due', graceUntil: before }, 'free'],
    [{ ...PRO, planStatus: 'past_due', graceUntil: null }, 'free'],
    [{ ...PRO, planStatus: 'canceled' }, 'free'],
    [{ ...free, orgId: 'org_1', org: { id: 'org_1', plan: 'team', status: 'active', seats: 5 } }, 'pro'],
    [{ ...free, orgId: 'org_1', org: { id: 'org_1', plan: 'team', status: 'past_due', seats: 5 } }, 'pro'],
    [{ ...free, orgId: 'org_1', org: { id: 'org_1', plan: 'team', status: 'canceled', seats: 5 } }, 'free'],
    [{ ...free, orgId: 'org_1', org: { id: 'org_1', plan: 'team', status: 'unpaid', seats: 5 } }, 'free'],
    [{ ...free, orgId: 'org_1', org: { id: 'org_1', plan: 'free', status: 'past_due', seats: 0 } }, 'free'],
    [{ ...free, orgId: 'org_1', org: { id: 'org_1', plan: 'free', status: 'active', seats: 0 } }, 'free'],
  ]
  for (const [i, [body, plan]] of cases.entries()) {
    paidApi(body)
    assert.equal((await quotaOf(`user_${i}`)).plan, plan, JSON.stringify(body))
  }
})

test("asks with the caller's own token, reuses the answer, never writes the token down", async () => {
  paidApi()
  await quotaOf('user_p')
  now += 4 * 60_000
  await quotaOf('user_p')
  await create('user_p', 'large_frag', ifc())
  assert.deepEqual(api.calls, [{ url: API, auth: 'Bearer user_p' }])
  now += 2 * 60_000
  await quotaOf('user_p')
  assert.equal(api.calls.length, 2)
  await quotaOf('user_other')
  assert.equal(api.calls.length, 3)
  assert.doesNotMatch(JSON.stringify(env.DB.raw.prepare('SELECT * FROM entitlements').all()), /Bearer/)
})

test('someone who has just paid is let in within a minute; a lapsed plan goes back to free', async () => {
  paidApi({ ...PRO, plan: 'free' })
  assert.equal((await quotaOf('user_p')).plan, 'free')
  api.answer = () => [200, PRO]
  now += 61_000
  assert.equal((await quotaOf('user_p')).plan, 'pro')
  api.answer = () => [200, { ...PRO, plan: 'free', planStatus: 'canceled' }]
  now += 6 * 60_000
  assert.equal((await quotaOf('user_p')).plan, 'free')
  assert.equal((await create('user_p', 'large_frag', ifc(200 * MiB))).res.status, 402)
})

test('API down: last paid answer counts for 72 h; with none, free', async () => {
  paidApi()
  await quotaOf('user_p')
  const outages = [() => { throw new Error('down') }, () => [503, { error: { code: 'service_disabled' } }], () => [200, 'nonsense'], () => [429, {}]]
  for (const answer of outages) {
    api.answer = answer
    now += HOUR
    assert.equal((await quotaOf('user_p')).plan, 'pro')
    assert.equal((await quotaOf('user_new')).plan, 'free')
  }
  now += 67 * HOUR // 71 h since the last answer
  assert.equal((await quotaOf('user_p')).plan, 'pro')
  now += 2 * HOUR
  assert.equal((await quotaOf('user_p')).plan, 'free')
})

test('API that never answers: given up after a few seconds, then as any outage', { timeout: 15_000 }, async () => {
  paidApi()
  await quotaOf('user_p')
  now += HOUR
  // Like the real fetch: pending until its signal aborts.
  deps.fetchEntitlement = (_url, init) => new Promise((_ok, reject) => {
    init.signal?.addEventListener('abort', () => reject(init.signal.reason))
  })
  let timer
  const tooLong = new Promise((ok) => { timer = setTimeout(ok, 8000, 'still waiting') })
  const plans = Promise.all(['user_p', 'user_new'].map(async (u) => (await quotaOf(u)).plan))
  const result = await Promise.race([plans, tooLong])
  clearTimeout(timer)
  assert.deepEqual(result, ['pro', 'free'])
})

test('API down: a grace period that ends meanwhile is not extended; a disabled account is an answer', async () => {
  paidApi({ ...PRO, planStatus: 'past_due', graceUntil: new Date(now + 2 * HOUR).toISOString() })
  assert.equal((await quotaOf('user_p')).plan, 'pro')
  api.answer = () => { throw new Error('down') }
  now += HOUR
  assert.equal((await quotaOf('user_p')).plan, 'pro')
  now += 2 * HOUR
  assert.equal((await quotaOf('user_p')).plan, 'free')
  paidApi()
  await quotaOf('user_q')
  api.answer = () => [403, { error: { code: 'account_disabled' } }]
  now += HOUR
  assert.equal((await quotaOf('user_q')).plan, 'free')
})

test('the entry file exports only functions and objects: with a number or a text the Worker does not start', () => {
  for (const [name, value] of Object.entries(entry)) assert.ok(value && ['function', 'object'].includes(typeof value), name)
})

// ---- asking through the service binding ----------------------------------------
/** The binding as `ifc-api` sees it; the address must stay unused. */
const bindApi = () => {
  const viaAddress = deps.fetchEntitlement
  const seen = []
  env.IFC_API = { fetch: async (url, init) => { seen.push(new Request(url, init)); return viaAddress(url, init) } }
  deps.fetchEntitlement = async () => { throw new Error('asked by address') }
  return seen
}

test('the binding is used only when turned on, with the same request and the same answers', async () => {
  const seen = bindApi()
  api.answer = (auth) => [200, auth.includes('user_p') ? PRO : { ...PRO, plan: 'free' }]
  for (const off of [undefined, '', 'off', 'true']) {
    env.ENTITLEMENT_BINDING = off
    assert.equal((await quotaOf('user_p')).plan, 'free')
  }
  assert.equal(seen.length, 0)
  env.ENTITLEMENT_BINDING = 'on'
  env.ENTITLEMENT_URL = API // the binding goes first
  assert.equal((await quotaOf('user_p')).plan, 'pro')
  assert.equal((await quotaOf('user_f')).plan, 'free')
  assert.equal((await create('user_p', 'large_frag', ifc(200 * MiB))).res.status, 201)
  assert.equal((await create('user_f', 'large_frag', ifc(200 * MiB))).res.status, 402)
  assert.equal(seen.length, 2) // and the cache is the same
  assert.equal(new URL(seen[0].url).pathname, '/entitlement')
  assert.equal(seen[0].method, 'GET')
  assert.equal(seen[0].headers.get('Authorization'), 'Bearer user_p')
  assert.equal(seen[0].headers.get('Origin'), null)
})

test('through the binding, outages and refusals follow the same rules', async () => {
  bindApi()
  env.ENTITLEMENT_BINDING = 'on'
  env.OWNER_EMAIL = 'owner@example.com'
  api.answer = () => [200, PRO]
  for (const u of ['user_p1', 'user_p2']) assert.equal((await quotaOf(u)).plan, 'pro')
  for (const answer of [() => [503, {}], () => [429, {}], () => { throw new Error('down') }]) {
    api.answer = answer
    now += HOUR
    assert.equal((await quotaOf('user_p1')).plan, 'pro')
  }
  api.answer = () => [401, {}]
  now += HOUR
  assert.equal((await quotaOf('user_p1')).plan, 'free')
  assert.equal((await quotaOf('user_p2')).plan, 'pro')
  assert.equal(mails.filter((m) => m.to === 'owner@example.com').length, 1)
})

test('turned on without the binding: an outage, not an error nor a way back to the address', async () => {
  paidApi()
  await quotaOf('user_p')
  env.ENTITLEMENT_BINDING = 'on'
  now += HOUR
  assert.equal((await quotaOf('user_p')).plan, 'pro')
  assert.equal((await quotaOf('user_new')).plan, 'free')
  assert.equal(api.calls.length, 1)
})

test('ENTITLEMENT_URL empty: nobody is asked; admins and accounts marked by hand as before', async () => {
  api.answer = () => [200, PRO]
  for (const url of [undefined, '']) {
    env.ENTITLEMENT_URL = url
    assert.equal((await quotaOf('user_p')).plan, 'free')
  }
  env.ENTITLEMENT_URL = API
  env.DB.raw.exec("INSERT INTO accounts (user_id, plan, trial_jobs) VALUES ('user_hand','founder',0)")
  assert.equal((await quotaOf('user_hand')).plan, 'founder')
  const q = await quotaOf('user_admin')
  assert.equal(q.plan, 'pro')
  assert.equal(q.monthly.frag, null)
  assert.equal(api.calls.length, 0)
})

test('20 conversions a month: distinct 429, failed and cancelled ones given back, new month resets', async () => {
  paidApi()
  env.PRO_MONTHLY_JOBS = '3'
  const reset = Date.UTC(2027, 0, 1)
  const a = await deliver('user_p', 'large_frag', ifc())
  await deliver('user_p', 'large_frag', ifc())
  const c = await create('user_p', 'large_frag', ifc())
  assert.deepEqual((await quotaOf('user_p')).monthly.frag, { used: 3, limit: 3, remaining: 0, resetsAt: reset })
  const over = await create('user_p', 'large_frag', ifc())
  assert.equal(over.res.status, 429)
  assert.deepEqual(over.body, { reason: 'monthly_cap', limit: 3, resetsAt: reset })
  // Other kinds do not count.
  assert.equal((await create('user_p')).res.status, 201)
  // Cancelled before converting.
  await call('DELETE', `/v1/jobs/${c.body.jobId}`, { user: 'user_p' })
  assert.equal((await quotaOf('user_p')).monthly.frag.used, 2)
  // Failed.
  const claimed = (await runner('claim')).body
  assert.equal(claimed.jobId, a.create.jobId)
  await runner(`${claimed.jobId}/fail`, { errorKind: 'bad_schema' })
  assert.equal((await quotaOf('user_p')).monthly.frag.used, 1)
  // Converted and then deleted: it was a conversion.
  const b = (await runner('claim')).body
  env.BUCKET.objects.set(`out/${b.jobId}/model.frag`, 'frag')
  await runner(`${b.jobId}/done`)
  await call('DELETE', `/v1/jobs/${b.jobId}`, { user: 'user_p' })
  assert.equal((await quotaOf('user_p')).monthly.frag.used, 1)
  await create('user_p', 'large_frag', ifc()); await create('user_p', 'large_frag', ifc())
  assert.equal((await create('user_p', 'large_frag', ifc())).res.status, 429)
  now = reset
  assert.equal((await create('user_p', 'large_frag', ifc())).res.status, 201)
})

test('a refunded conversion stays refunded; a delivered one counts, revoked or expired', async () => {
  paidApi()
  const used = async () => (await quotaOf('user_p')).monthly.frag.used
  const remove = (id) => call('DELETE', `/v1/jobs/${id}`, { user: 'user_p' })
  const start = async () => { await deliver('user_p', 'large_frag', ifc()); return (await runner('claim')).body.jobId }
  const convert = async () => { const id = await start(); env.BUCKET.objects.set(`out/${id}/model.frag`, 'frag'); await runner(`${id}/done`); return id }

  // Failed, then deleted.
  const failed = await start()
  await runner(`${failed}/fail`, { errorKind: 'bad_schema' })
  assert.equal(await used(), 0)
  await remove(failed)
  assert.equal(row(failed).status, 'revoked')
  assert.equal(await used(), 0)
  // Cancelled before it starts: while uploading and in the queue; deleting twice changes nothing.
  const uploading = (await create('user_p', 'large_frag', ifc())).body.jobId
  const queued = (await deliver('user_p', 'large_frag', ifc())).create.jobId
  assert.equal(await used(), 2)
  for (const id of [uploading, queued, uploading, queued]) await remove(id)
  assert.equal(await used(), 0)
  // Delivered, then revoked.
  const revoked = await convert()
  await remove(revoked)
  assert.equal(row(revoked).status, 'revoked')
  assert.equal(await used(), 1)
  // Delivered, then expired (its date moved up to stay in the same month).
  const expired = await convert()
  env.DB.raw.prepare('UPDATE jobs SET expires_at=? WHERE id=?').run(now - 1, expired)
  await cleanup(env)
  assert.equal(row(expired).status, 'expired')
  assert.equal(await used(), 2)
  await remove(expired)
  assert.equal(await used(), 2)
})

test('the monthly limit holds with parallel requests; admins have none; 20 by default', async () => {
  paidApi()
  env.PAYER_DAILY_JOB_CAP = '100'
  assert.equal((await quotaOf('user_p')).monthly.frag.limit, 20)
  const all = await Promise.all(Array.from({ length: 25 }, () => create('user_p', 'large_frag', ifc())))
  assert.equal(all.filter((r) => r.res.status === 201).length, 20)
  assert.equal(all.filter((r) => r.body.reason === 'monthly_cap').length, 5)
  for (let i = 0; i < 21; i++) assert.equal((await create('user_admin', 'large_frag', ifc())).res.status, 201)
})

// ---- a Project company's shared month (T-503) ----------------------------------
const FREE_USER = { plan: 'free', planStatus: 'active', graceUntil: null }
/** The API: everybody free of their own unless in `own`; `orgs` = { id: [plan, status] }. */
const companyApi = (orgs, own = {}) => {
  env.ENTITLEMENT_URL = API
  api.answer = (auth) => {
    const [user, id = null] = auth.replace('Bearer ', '').split('@')
    const org = orgs[id]
    return [200, { ...FREE_USER, ...own[user], orgId: id, org: org ? { id, plan: org[0], status: org[1] ?? 'active', seats: 5 } : null }]
  }
}
const frag = (user) => create(user, 'large_frag', ifc())
const monthOf = async (user) => (await quotaOf(user)).monthly.frag

test('a Project company shares 150 a month; the count is the company, not the person', async () => {
  companyApi({ org_1: ['reception'], org_2: ['team', 'past_due'] })
  env.PROJECT_MONTHLY_JOBS = undefined
  const reset = Date.UTC(2027, 0, 1)
  assert.deepEqual(await monthOf('user_a@org_1'), { used: 0, limit: 150, remaining: 150, resetsAt: reset, company: true })
  env.PROJECT_MONTHLY_JOBS = '3'
  const first = await frag('user_a@org_1')
  assert.equal(row(first.body.jobId).org_id, 'org_1')
  await frag('user_a@org_1'); await frag('user_b@org_1')
  for (const u of ['user_a@org_1', 'user_b@org_1', 'user_c@org_1']) {
    assert.equal((await monthOf(u)).remaining, 0)
    const over = await frag(u)
    assert.equal(over.res.status, 429)
    assert.deepEqual(over.body, { reason: 'monthly_cap', limit: 3, resetsAt: reset, company: true })
  }
  // Another company has its own month, also for the same person.
  assert.equal((await monthOf('user_a@org_2')).used, 0)
  assert.equal((await frag('user_a@org_2')).res.status, 201)
  // A cancelled one goes back to the company, whoever asks next.
  await call('DELETE', `/v1/jobs/${first.body.jobId}`, { user: 'user_a' })
  assert.equal((await frag('user_c@org_1')).res.status, 201)
  now = reset
  assert.equal((await monthOf('user_b@org_1')).used, 0)
})

test('Pro of their own in a Project company: the company pays while it is active, their 20 otherwise', async () => {
  companyApi({ org_1: ['reception'], org_pro: ['pro'], org_off: ['reception', 'canceled'] }, { user_p: PRO })
  env.PROJECT_MONTHLY_JOBS = '1'
  assert.equal((await frag('user_p@org_1')).res.status, 201)
  assert.equal((await frag('user_p@org_1')).res.status, 429)
  // The same person, minutes apart, with another company or none: never the kept answer of org_1.
  for (const s of ['user_p', 'user_p@org_pro', 'user_p@org_off']) {
    const m = await monthOf(s)
    assert.deepEqual([m.used, m.limit, m.company], [0, 20, undefined], s)
  }
  assert.equal(row((await frag('user_p')).body.jobId).org_id, null)
  assert.equal((await monthOf('user_p')).used, 1)
  assert.equal((await monthOf('user_p@org_1')).used, 1)
  // Marked by hand: the same rule. Admins stay without a limit.
  await quotaOf('user_f')
  env.DB.raw.prepare("UPDATE accounts SET plan='founder' WHERE user_id='user_f'").run()
  assert.equal((await monthOf('user_f')).limit, 20)
  const q = await quotaOf('user_f@org_1')
  assert.deepEqual([q.plan, q.monthly.frag.limit, q.monthly.frag.remaining], ['founder', 1, 0])
  assert.equal(await monthOf('user_admin@org_1'), null)
})

test('the company month holds with parallel requests from several people; the daily cap stays', async () => {
  env.PAYER_DAILY_JOB_CAP = '1000'
  companyApi({ org_1: ['reception'] })
  env.PROJECT_MONTHLY_JOBS = '150'
  const all = await Promise.all(Array.from({ length: 160 }, (_, i) => frag(`user_${i % 8}@org_1`)))
  assert.equal(all.filter((r) => r.res.status === 201).length, 150)
  assert.equal(all.filter((r) => r.body.reason === 'monthly_cap').length, 10)
  env.PAID_DAILY_JOB_CAP = '150'; env.PROJECT_MONTHLY_JOBS = '200'
  assert.equal((await frag('user_1@org_1')).body.reason, 'capacity')
})

test('API down: the last answer counts for its own company only', async () => {
  companyApi({ org_1: ['reception'], org_2: ['reception'] })
  await monthOf('user_a@org_1')
  api.answer = () => { throw new Error('down') }
  now += HOUR
  assert.equal((await monthOf('user_a@org_1')).company, true)
  assert.equal((await quotaOf('user_a@org_2')).plan, 'free')
})

test('the active company is read from v2 and v1 session tokens', async () => {
  companyApi({ org_1: ['reception'] })
  api.answer = () => [200, { ...FREE_USER, orgId: 'org_1', org: { id: 'org_1', plan: 'reception', status: 'active', seats: 5 } }]
  for (const [sub, claims] of [['user_v2', { o: { id: 'org_1' } }], ['user_v1', { org_id: 'org_1' }]]) {
    deps.verify = async () => ({ sub, email: 'a@b.co', ...claims })
    assert.equal((await monthOf(sub)).company, true)
    assert.equal(env.DB.raw.prepare('SELECT org_id FROM entitlements WHERE user_id=?').get(sub).org_id, 'org_1')
  }
})

test('free and paid jobs have a day of their own', async () => {
  paidApi()
  env.FREE_DAILY_JOB_CAP = '1'; env.PAID_DAILY_JOB_CAP = '2'
  api.answer = (auth) => [200, auth.includes('user_p') ? PRO : { ...PRO, plan: 'free' }]
  assert.equal((await create('user_a')).res.status, 201)
  const blocked = await create('user_b')
  assert.equal(blocked.res.status, 503)
  assert.equal((await quotaOf('user_b')).taste.compare.remaining, 1)
  assert.equal((await create('user_p1')).res.status, 201)
  assert.equal((await create('user_p2')).res.status, 201)
  const full = await create('user_p3')
  assert.equal(full.res.status, 503)
  assert.doesNotMatch(full.body.message, /free|waitlist/i)
})

test('free jobs cannot use the storage kept for paid plans, and nobody passes the cap', async () => {
  paidApi()
  api.answer = (auth) => [200, auth.includes('user_p') ? PRO : { ...PRO, plan: 'free' }]
  env.STORAGE_CAP_BYTES = String(1000 * MiB); env.PAID_STORAGE_RESERVE_BYTES = String(800 * MiB)
  assert.equal((await create('user_a', 'large_frag', ifc(150 * MiB))).res.status, 201)
  assert.equal((await create('user_b', 'large_frag', ifc(60 * MiB))).res.status, 503)
  // Two at once would both fit alone: only one gets in.
  const two = await Promise.all([create('user_p', 'large_frag', ifc(500 * MiB)), create('user_p', 'large_frag', ifc(500 * MiB))])
  assert.deepEqual(two.map((r) => r.res.status).sort(), [201, 503])
  assert.equal((await quotaOf('user_p')).monthly.frag.used, 1)
})

test('host_pressure: waits longer each time, lets others through, then fails and gives the allowance back', async () => {
  paidApi()
  const j = await deliver('user_p', 'large_frag', ifc())
  const id = j.create.jobId
  assert.equal((await runner('claim')).body.jobId, id)
  assert.equal((await runner(`${id}/fail`, { errorKind: 'host_pressure' })).body.status, 'queued')
  assert.equal((await runner('claim')).status, 204)
  const other = await deliver('user_q', 'large_frag', ifc())
  assert.equal((await runner('claim')).body.jobId, other.create.jobId)
  let tries = 1
  const start = now
  for (;;) {
    now += 60 * 60_000
    assert.equal((await runner('claim')).body.jobId, id)
    tries++
    const { body } = await runner(`${id}/fail`, { errorKind: 'host_pressure' })
    if (body.status === 'failed') break
    assert.ok(tries < 20)
  }
  assert.equal(tries, 8)
  assert.ok(now - start < 24 * HOUR)
  assert.equal(row(id).error_kind, 'host_pressure')
  assert.equal(row(id).attempts, 0)
  assert.equal(env.BUCKET.objects.has(`in/${id}/ifc_in`), false)
  assert.equal((await quotaOf('user_p')).monthly.frag.used, 0)
})

test('an upload that never arrives holds its space until just after its address ends', async () => {
  paidApi()
  const big = await create('user_p', 'large_frag', ifc(400 * MiB))
  const small = await create('user_p')
  const MIN = 60_000
  env.STORAGE_CAP_BYTES = String(500 * MiB); env.FREE_STORAGE_RESERVE_BYTES = '0'
  const other = () => create('user_q', 'large_frag', ifc(400 * MiB))
  now += 29 * MIN
  await cleanup(env)
  assert.equal(row(small.body.jobId).status, 'uploading')
  now += 105 * MIN // 2 h 14
  assert.equal((await other()).res.status, 503)
  await cleanup(env)
  assert.equal(row(small.body.jobId).error_kind, 'upload_abandoned')
  assert.equal(row(big.body.jobId).status, 'uploading')
  now += MIN // 2 h 15: free at once, before the cron
  assert.equal((await other()).res.status, 201)
  // Too late to complete it: the space belongs to someone else.
  upload(big.body, ifc(4))
  env.BUCKET.head = async () => ({ size: 400 * MiB })
  const late = await call('POST', `/v1/jobs/${big.body.jobId}/complete`, { user: 'user_p' })
  assert.deepEqual([late.status, await late.json()], [400, { error: 'upload_expired' }])
  assert.equal(row(big.body.jobId).status, 'failed')
  assert.equal(env.BUCKET.objects.size, 0)
  assert.equal((await quotaOf('user_p')).monthly.frag.used, 0)
})

test('nothing stays in R2 when a job ends without a result', async () => {
  paidApi()
  // Cancelled while it converts; the runner uploads anyway.
  const a = (await deliver('user_p', 'large_frag', ifc())).create.jobId
  await runner('claim')
  await call('DELETE', `/v1/jobs/${a}`, { user: 'user_p' })
  env.BUCKET.objects.set(`out/${a}/model.frag`, 'frag')
  assert.equal((await runner(`${a}/done`)).status, 409)
  assert.equal(env.BUCKET.objects.size, 0)
  // Out of memory: not tried again.
  const b = (await deliver('user_p', 'large_frag', ifc())).create.jobId
  await runner('claim')
  assert.equal((await runner(`${b}/fail`, { errorKind: 'oom' })).body.status, 'failed')
  assert.equal(env.BUCKET.objects.size, 0)
})

test('the migration takes the previous schema to the current one', () => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
  const columns = (db, t) => db.prepare(`SELECT name, type, "notnull" AS nn, dflt_value AS d, pk FROM pragma_table_info('${t}')`).all().map((c) => ({ ...c }))
  const now_ = new DatabaseSync(':memory:'); now_.exec(read('./schema.sql'))
  // schema.sql as it was: without the last two columns of jobs, their index and the new table.
  const before = read('./schema.sql').replace(/\r/g, '').replace(/,([^\n]*\n) *pressure INTEGER[^\n]*\n *org_id TEXT[^\n]*\n/, '$1')
    .replace(/CREATE INDEX IF NOT EXISTS jobs_org [^\n]*\n/, '').replace(/CREATE TABLE IF NOT EXISTS entitlement(s|_refusals) \([^;]*;/g, '')
  assert.doesNotMatch(before, /pressure INTEGER|org_id|entitlements \(/)
  const old = new DatabaseSync(':memory:'); old.exec(before)
  old.exec("INSERT INTO jobs (id,user_id,email,kind,status) VALUES ('j','u','e','large_frag','queued')")
  old.exec(read('./migrations/0001_pro_heavy_files.sql'))
  for (const t of ['jobs', 'entitlements', 'entitlement_refusals']) assert.deepEqual(columns(old, t), columns(now_, t))
  const indexes = (db) => db.prepare("SELECT name FROM sqlite_master WHERE type='index' ORDER BY name").all().map((r) => r.name)
  assert.deepEqual(indexes(old), indexes(now_))
  assert.equal(old.prepare("SELECT pressure FROM jobs WHERE id='j'").get().pressure, 0)
})

test('a converted model says which converter revision made it; an older runner says nothing', async () => {
  const revisionOf = async (user, body) => {
    const id = (await deliver(user, 'large_frag', ifc())).create.jobId
    assert.equal((await runner('claim')).body.jobId, id)
    env.BUCKET.objects.set(`out/${id}/model.frag`, 'frag')
    assert.equal((await runner(`${id}/done`, body)).status, 200)
    const one = await (await call('GET', `/v1/jobs/${id}`, { user })).json()
    const { jobs } = await (await call('GET', '/v1/jobs', { user })).json()
    assert.deepEqual(jobs.find((j) => j.id === id).files, one.files)
    return one.files[0].revision
  }
  assert.equal(await revisionOf('user_admin', { revision: 3 }), 3)
  for (const body of [undefined, {}, { revision: '3' }, { revision: -1 }, null]) assert.equal(await revisionOf('user_admin', body), null)
})

// ---- a job changes state once, from the state the request saw ---------------
const IFC = [{ role: 'ifc_in', name: 'm.ifc', bytes: 4, type: 'application/octet-stream' }]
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

test('a job too heavy to convert: the month of a paid plan gets it back, a free one counts once, also when deleted', async () => {
  const fail = async (user) => {
    const { create: { jobId } } = await deliver(user, 'large_frag', IFC)
    await runner('claim')
    await runner(`${jobId}/fail`, { errorKind: 'oom' })
    return jobId
  }
  const free = await fail('user_f')
  const counts = async () => { const q = await quotaOf('user_f'); return [q.taste.frag.remaining, q.trial.used] }
  const before = await counts()
  assert.deepEqual(before, [0, 1])
  for (let i = 0; i < 2; i++) await call('DELETE', `/v1/jobs/${free}`, { user: 'user_f' })
  assert.equal(row(free).charge, 'taste:kept')
  assert.equal((await (await call('GET', `/v1/jobs/${free}`, { user: 'user_f' })).json()).counted, true)
  assert.deepEqual(await counts(), before)

  paidApi() // from here everyone pays
  const paid = await fail('user_p')
  assert.equal(row(paid).charge, null)
  assert.equal((await quotaOf('user_p')).monthly.frag.used, 0)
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

// ---- what one payer may take -------------------------------------------------
test('a payer creates 10 jobs a day at most, cancelled ones included; the rest go on', async () => {
  paidApi()
  for (let i = 0; i < 10; i++) {
    const { body } = await create('user_p', 'large_frag', ifc())
    await call('DELETE', `/v1/jobs/${body.jobId}`, { user: 'user_p' })
  }
  const over = await create('user_p', 'large_frag', ifc())
  assert.equal(over.res.status, 429)
  assert.deepEqual(over.body, { reason: 'daily_cap', limit: 10, resetsAt: Date.UTC(2026, 11, 8) })
  assert.equal((await quotaOf('user_p')).monthly.frag.used, 0)
  assert.equal((await create('user_other', 'large_frag', ifc())).res.status, 201)
  for (let i = 0; i < 11; i++) assert.equal((await create('user_admin')).res.status, 201)
  now = Date.UTC(2026, 11, 8)
  assert.equal((await create('user_p', 'large_frag', ifc())).res.status, 201)
})

test('the day of a payer holds with parallel requests, and is the company\'s when it pays', async () => {
  paidApi()
  const all = await Promise.all(Array.from({ length: 15 }, () => create('user_p')))
  assert.equal(all.filter((r) => r.res.status === 201).length, 10)
  assert.ok(all.filter((r) => r.res.status !== 201).every((r) => r.body.reason === 'daily_cap'))
  const COMPANY = { ...PRO, plan: 'free', planStatus: 'none', org: { id: 'org_x', plan: 'reception', status: 'active' } }
  paidApi(COMPANY)
  deps.verify = async (token) => ({ sub: token, email: `${token}@example.com`, org_id: 'org_x' })
  for (let i = 0; i < 10; i++) assert.equal((await create(`user_c${i % 3}`)).res.status, 201)
  const over = await create('user_c9')
  assert.equal(over.body.reason, 'daily_cap')
  assert.equal(over.body.company, true)
})

test('results of a payer have a storage limit; deleting one makes room, and nothing is deleted alone', async () => {
  paidApi()
  env.PAYER_STORAGE_BYTES = '100'
  env.PAYER_DAILY_JOB_CAP = '100'
  const big = [{ role: 'pdf', name: 'r.pdf', bytes: 60, type: 'application/pdf' }]
  const a = await deliver('user_p', 'honey_compare', big)
  const over = await create('user_p', 'honey_compare', big)
  assert.equal(over.res.status, 409)
  assert.deepEqual(over.body, { reason: 'storage_full', usedBytes: 60, limitBytes: 100 })
  // A conversion has no size yet: refused only when nothing is left.
  assert.equal((await create('user_p', 'large_frag', ifc(200 * MiB))).res.status, 201)
  const b = await deliver('user_p', 'honey_compare', [{ ...big[0], bytes: 40 }])
  assert.equal((await create('user_p', 'large_frag', ifc())).body.reason, 'storage_full')
  assert.equal((await quotaOf('user_p')).monthly.frag.used, 1)
  await cleanup(env)
  assert.equal(row(a.create.jobId).status, 'done')
  assert.equal(row(b.create.jobId).status, 'done')
  await call('DELETE', `/v1/jobs/${a.create.jobId}`, { user: 'user_p' })
  assert.equal((await create('user_p', 'honey_compare', big)).res.status, 201)
})

test('the list has every live result, however old, so all of them can be deleted', async () => {
  const add = env.DB.raw.prepare("INSERT INTO jobs (id,user_id,email,kind,status,created_at,files) VALUES (?,'user_p','e','large_frag',?,?,'[]')")
  for (let i = 0; i < 70; i++) add.run(`live${i}`, 'done', now - i * 1000)
  for (let i = 0; i < 70; i++) add.run(`gone${i}`, 'revoked', now + 1000 + i)
  const { jobs } = await (await call('GET', '/v1/jobs', { user: 'user_p' })).json()
  assert.equal(jobs.filter((j) => j.status === 'done').length, 70)
  assert.equal(jobs.filter((j) => j.status === 'revoked').length, 50)
  assert.ok(jobs.every((j, i) => i === 0 || jobs[i - 1].createdAt >= j.createdAt))
})

test('the owner is told once when storage passes 70 %, and again after it has gone down', async () => {
  env.OWNER_EMAIL = 'owner@example.com'
  env.STORAGE_CAP_BYTES = '1000'
  const alerts = () => mails.filter((m) => m.to === 'owner@example.com').length
  const store = (n) => env.DB.raw.prepare("INSERT OR REPLACE INTO jobs (id,user_id,email,kind,status,created_at,updated_at,out_bytes,files,expires_at,email_sent_at) VALUES ('s','u','e','honey_compare','done',?,?,?,'[]',?,1)").run(now, now, n, now + 80 * 24 * HOUR)
  const run = async (n) => { store(n); now += HOUR; await cleanup(env); return alerts() }
  assert.equal(await run(699), 0)
  const send = deps.sendMail
  deps.sendMail = async () => false // Resend down: tried again next hour
  assert.equal(await run(700), 0)
  deps.sendMail = send
  assert.equal(await run(700), 1)
  assert.equal(await run(900), 1)
  assert.equal(await run(660), 1)
  assert.equal(await run(800), 1)
  assert.equal(await run(600), 1)
  assert.equal(await run(750), 2)
})

test('a refusal of the API ends the paid plan at once; only an outage keeps the last answer', async () => {
  env.OWNER_EMAIL = 'owner@example.com'
  for (const status of [401, 403, 404]) {
    const user = `user_r${status}`
    env.DB.raw.exec('DELETE FROM entitlement_refusals') // one customer at a time
    paidApi()
    assert.equal((await quotaOf(user)).plan, 'pro')
    api.answer = () => [status, {}]
    now += 6 * 60_000
    assert.equal((await quotaOf(user)).plan, 'free')
    // And an outage after that does not bring it back.
    api.answer = () => [503, {}]
    now += 6 * 60_000
    assert.equal((await quotaOf(user)).plan, 'free')
  }
})

// ---- payers do not block each other -------------------------------------------
/** As wrangler.toml has it. */
const realLimits = () => {
  const toml = readFileSync(new URL('./wrangler.toml', import.meta.url), 'utf8')
  for (const [, k, v] of toml.matchAll(/^(\w*(?:_CAP|_BYTES|_RESERVE_BYTES|_UPLOADS|CAP_BYTES))\s*=\s*"(\d+)"/gm)) env[k] = v
}
const PRO_P = (auth) => [200, auth.includes('user_p') ? PRO : { ...PRO, plan: 'free' }]

test('with the real limits, three payers at their most leave room for a fourth and for free accounts', async () => {
  paidApi(); api.answer = PRO_P; realLimits()
  for (const user of ['user_p1', 'user_p2', 'user_p3']) {
    for (let i = 0; i < 10; i++) {
      assert.equal((await deliver(user)).status, 200, `${user} ${i}`)
    }
    assert.equal((await create(user)).body.reason, 'daily_cap')
  }
  assert.equal((await create('user_p4')).res.status, 201)
  assert.equal((await create('user_free')).res.status, 201)
})

test('a payer has 2 uploads open at most, also with parallel requests; one that ends or expires leaves its place', async () => {
  paidApi(); api.answer = PRO_P; realLimits()
  const all = await Promise.all(Array.from({ length: 10 }, () => create('user_p1', 'large_frag', ifc(600 * MiB))))
  const open = all.filter((r) => r.res.status === 201)
  assert.equal(open.length, 2)
  const no = all.find((r) => r.res.status !== 201)
  assert.equal(no.res.status, 429)
  assert.deepEqual(no.body, { reason: 'uploads_open', limit: 2, resetsAt: now + 135 * 60_000 })
  // The others go on as before.
  assert.equal((await create('user_p2', 'large_frag', ifc(600 * MiB))).res.status, 201)
  assert.equal((await create('user_free', 'large_frag', ifc(150 * MiB))).res.status, 201)
  await call('DELETE', `/v1/jobs/${open[0].body.jobId}`, { user: 'user_p1' })
  assert.equal((await create('user_p1', 'large_frag', ifc())).res.status, 201)
  assert.equal((await create('user_p1', 'large_frag', ifc())).res.status, 429)
  now += 135 * 60_000
  assert.equal((await create('user_p1', 'large_frag', ifc())).res.status, 201)
})

test('free and paid each keep a part of the storage the other cannot take', async () => {
  paidApi(); api.answer = PRO_P
  const fill = (tier, bytes) => env.DB.raw.prepare("INSERT OR REPLACE INTO jobs (id,user_id,email,kind,status,created_at,out_bytes,tier,files) VALUES (?,'user_x','e','honey_compare','done',1,?,?,'[]')").run(tier, bytes, tier)
  env.STORAGE_CAP_BYTES = '1000'; env.PAID_STORAGE_RESERVE_BYTES = '500'; env.FREE_STORAGE_RESERVE_BYTES = '250'
  fill('pro', 745) // 750 is the most for paid
  assert.equal((await create('user_p1')).res.status, 503)
  assert.equal((await create('user_free1')).res.status, 201)
  fill('pro', 0); fill('free', 485) // 500 is the most for free, with the 12 above
  assert.equal((await create('user_free2')).res.status, 503)
  assert.equal((await create('user_p1')).res.status, 201)
})

test('several paying customers refused in a day is our mistake: they keep their plan and the owner is told once', async () => {
  env.OWNER_EMAIL = 'owner@example.com'
  const alerts = () => mails.filter((m) => m.to === 'owner@example.com').length
  const who = ['user_p1', 'user_p2', 'user_p3']
  paidApi()
  for (const u of who) await quotaOf(u)
  for (const status of [401, 404]) {
    api.answer = () => [status, {}]
    now += 6 * 60_000
    if (status === 401) assert.equal((await quotaOf('user_p1')).plan, 'free') // alone, it is theirs
    for (const u of ['user_p2', 'user_p3', 'user_p1']) assert.equal((await quotaOf(u)).plan, 'pro', `${status} ${u}`)
    await cleanup(env)
    assert.equal(alerts(), 1)
  }
  // Someone never known as paid gains nothing from it.
  assert.equal((await quotaOf('user_new')).plan, 'free')
  // Not for ever: 72 h, as in any outage.
  now += 72 * HOUR
  assert.equal((await quotaOf('user_p2')).plan, 'free')
  // Put right, and wrong again later: told again.
  paidApi()
  now += 2 * 60_000
  for (const u of who) assert.equal((await quotaOf(u)).plan, 'pro')
  await cleanup(env)
  api.answer = () => [401, {}]
  now += 6 * 60_000
  for (const u of who) await quotaOf(u)
  assert.equal(alerts(), 2)
})

test('the people of one company are one customer, and accounts never paid do not count', async () => {
  const COMPANY = { ...PRO, plan: 'free', planStatus: 'none', org: { id: 'org_x', plan: 'reception', status: 'active' } }
  paidApi(COMPANY)
  deps.verify = async (token) => ({ sub: token, email: `${token}@example.com`, org_id: 'org_x' })
  for (const u of ['user_c1', 'user_c2']) assert.equal((await quotaOf(u)).plan, 'pro')
  api.answer = () => [401, {}]
  now += 6 * 60_000
  for (const u of ['user_c1', 'user_c2', 'user_n1', 'user_n2', 'user_c1']) assert.equal((await quotaOf(u)).plan, 'free', u)
})

test('a trial that ended, or waits for its answers, converts nothing: it only reads its things', async () => {
  const org = { id: 'org_x', plan: 'reception', status: 'active' }
  deps.verify = async (token) => ({ sub: token, email: `${token}@example.com`, org_id: 'org_x' })
  paidApi({ ...PRO, plan: 'free', planStatus: 'none', org: { ...org, cloudMonth: 150 } })
  assert.equal((await quotaOf('user_t1')).plan, 'pro')
  paidApi({ ...PRO, plan: 'free', planStatus: 'none', org: { ...org, cloudMonth: 0 } })
  assert.equal((await quotaOf('user_t2')).plan, 'free')
})
