// Run: node --test cf-jobs/emails.test.mjs   (Node 22; D1 emulated with node:sqlite)
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import worker, { deps, resetCaches, cleanup, sendMail, unsubToken } from './worker.js'
import { readyEmail, lifecycleEmail, STRINGS, EXPIRY_STRINGS, MODEL_READY_STRINGS, LOCALES, pickLang } from './emails.js'

const DAY = 86_400_000
function fakeD1() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } } },
  })
  return { prepare: (sql) => stmt(sql), raw: db }
}
let env, now, calls, realFetch
const realSend = deps.sendMail
const okFetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return new Response('{}', { status: 200 }) }
beforeEach(() => {
  resetCaches()
  now = Date.UTC(2026, 11, 7, 12)
  deps.now = () => now
  deps.sendMail = realSend
  calls = []
  realFetch = globalThis.fetch
  globalThis.fetch = okFetch
  env = {
    DB: fakeD1(), RESEND_API_KEY: 'k', JOBS_MAIL_FROM: 'Joel · IFC Viewer Online <hola@ifcvieweronline.eu>',
    JOBS_UNSUB_SECRET: 's'.repeat(32), JOBS_URL: 'https://jobs.test', APP_URL: 'https://www.ifcvieweronline.eu/',
    TRIAL_DAYS: '14', DAILY_MAIL_CAP: '50', FOUNDER_OFFER_UNTIL: '2027-03-31',
  }
})
afterEach(() => { globalThis.fetch = realFetch })

const addDone = (id, { locale = 'en', summary = null } = {}) => env.DB.raw.prepare(
  "INSERT INTO jobs (id,user_id,email,kind,status,created_at,share_id,expires_at,locale,summary) VALUES (?,?,?,'honey_compare','done',?,?,?,?,?)",
).run(id, `u_${id}`, `${id}@x.com`, now, `sh_${id}`, now + 7 * DAY, locale, summary)
const addTrial = (user, startedDaysAgo, { locale = 'en', plan = 'trial' } = {}) => {
  env.DB.raw.prepare('INSERT INTO accounts (user_id, plan, trial_until, trial_jobs, created_at) VALUES (?,?,?,1,?)')
    .run(user, plan, now - startedDaysAgo * DAY + 14 * DAY, now - startedDaysAgo * DAY)
  env.DB.raw.prepare("INSERT INTO jobs (id,user_id,email,kind,status,created_at,locale,email_sent_at,expiry_notice_at) VALUES (?,?,?,'honey_compare','expired',?,?,1,1)")
    .run(`j_${user}`, user, `${user}@x.com`, now - startedDaysAgo * DAY, locale)
}

test('all 10 locales have every key; unknown lang falls back to en', () => {
  assert.equal(LOCALES.length, 10)
  for (const l of LOCALES) assert.deepEqual(Object.keys(STRINGS[l]).sort(), Object.keys(STRINGS.en).sort(), l)
  assert.equal(pickLang('es-ES'), 'es'); assert.equal(pickLang('xx'), 'en'); assert.equal(pickLang(null), 'en')
})

test('ready email: language, link, summary line, expiry, footer, unsubscribe', () => {
  const m = readyEmail({ lang: 'de', shareUrl: 'https://j/s/abc', expiresAt: now + 7 * DAY, summary: { changes: 12 }, unsubUrl: 'https://j/u?x' })
  assert.equal(m.subject, STRINGS.de.readySubject)
  for (const s of ['https://j/s/abc', '12 Elemente', '2026', 'Erstellt mit IFC Viewer Online', 'https://j/u?x']) assert.ok(m.text.includes(s), s)
  assert.ok(m.html.includes('href="https://j/u?x"'))
})

test('no email copy mentions AI or a lifetime deal; offer is -30 % annual with deadline', () => {
  for (const l of LOCALES) assert.ok(!/lifetime|\bai\b|artificial|claude|gpt/.test(JSON.stringify(STRINGS[l]).toLowerCase()), l)
  const m = lifecycleEmail('trial_d14', { lang: 'en', trialUntil: now, offerUntil: Date.UTC(2027, 2, 31), pricingUrl: 'https://p/', unsubUrl: 'https://u' })
  assert.ok(m.text.includes('-30 %') && m.text.includes('March 31, 2027') && m.text.includes('first 50 purchases') && m.text.includes('paid yearly'))
  const noOffer = lifecycleEmail('trial_d14', { lang: 'en', trialUntil: now, offerUntil: null, pricingUrl: 'https://p/', unsubUrl: 'https://u' })
  assert.ok(!noOffer.text.includes('-30 %'))
})

test('ready mail via Resend: locale, html, List-Unsubscribe header, sent once', async () => {
  addDone('a', { locale: 'ja', summary: JSON.stringify({ elements: 4200 }) })
  await cleanup(env); await cleanup(env)
  assert.equal(calls.length, 1)
  const b = calls[0].body
  assert.equal(calls[0].url, 'https://api.resend.com/emails')
  assert.equal(b.subject, STRINGS.ja.readySubject)
  assert.equal(b.from, env.JOBS_MAIL_FROM)
  assert.ok(b.text.includes('4200') && b.html)
  assert.match(b.headers['List-Unsubscribe'], /^<https:\/\/jobs\.test\/u\?e=a%40x\.com&t=/)
  assert.equal(b.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click')
})

test('no JOBS_UNSUB_SECRET -> nothing is sent (no LEAD fallback), one clear error per cron', async () => {
  delete env.JOBS_UNSUB_SECRET
  env.LEAD_UNSUB_SECRET = 'l'.repeat(32)
  const errs = []; const orig = console.error; console.error = (...a) => errs.push(a.join(' '))
  try { addDone('a'); addTrial('t', 3); const r = await cleanup(env); assert.equal(r.mail, 'no_unsub_secret') } finally { console.error = orig }
  assert.equal(calls.length, 0)
  assert.equal(errs.length, 1); assert.match(errs[0], /JOBS_UNSUB_SECRET/)
})

test('expiry notice: localized, unsubscribe link + headers, once', async () => {
  env.DB.raw.prepare("INSERT INTO jobs (id,user_id,email,kind,status,created_at,share_id,expires_at,locale,email_sent_at) VALUES ('e','u','e@x.com','honey_compare','done',?,'sh_e',?,'it',1)")
    .run(now, now + 2 * DAY)
  await cleanup(env); await cleanup(env)
  assert.equal(calls.length, 1)
  const b = calls[0].body
  assert.equal(b.subject, EXPIRY_STRINGS.it[0])
  assert.ok(b.text.includes('/s/sh_e') && b.text.includes('/u?e=e%40x.com&t=') && b.html)
  assert.match(b.headers['List-Unsubscribe'], /\/u\?e=e%40x\.com/)
  assert.ok(LOCALES.every((l) => EXPIRY_STRINGS[l]?.length === 2))
})

test('unsubscribed users get no ready, retry or expiry mail', async () => {
  env.DB.raw.prepare("INSERT INTO unsubscribes (email, at) VALUES ('a@x.com', 1), ('e@x.com', 1)").run()
  addDone('a')
  env.DB.raw.prepare("INSERT INTO jobs (id,user_id,email,kind,status,created_at,share_id,expires_at,locale,email_sent_at) VALUES ('e','u','E@x.com','honey_compare','done',?,'sh_e',?,'en',1)")
    .run(now, now + 2 * DAY)
  await cleanup(env); await cleanup(env)
  assert.equal(calls.length, 0)
})

test('daily mail cap is respected across ready and trial mails', async () => {
  env.DAILY_MAIL_CAP = '2'
  addDone('a'); addDone('b'); addDone('c'); addTrial('t1', 3)
  await cleanup(env)
  assert.equal(calls.length, 2)
  now += DAY / 2 // next UTC day
  await cleanup(env)
  assert.equal(calls.length, 4)
})

test('trial schedule: d3, d10, d14 (+offer), d30, each once, in the user language', async () => {
  addTrial('t', 3, { locale: 'fr' })
  await cleanup(env); await cleanup(env)
  assert.deepEqual(calls.map((c) => c.body.subject), [STRINGS.fr.d3Subject])
  now += 7 * DAY; await cleanup(env); await cleanup(env)
  assert.equal(calls.at(-1).body.subject, STRINGS.fr.d10Subject)
  assert.ok(calls.at(-1).body.text.includes('https://www.ifcvieweronline.eu/fr/pricing/'))
  now += 4 * DAY; await cleanup(env)
  assert.equal(calls.at(-1).body.subject, STRINGS.fr.d14Subject)
  assert.ok(calls.at(-1).body.text.includes('-30 %'))
  now += 16 * DAY; await cleanup(env); await cleanup(env)
  assert.equal(calls.at(-1).body.subject, STRINGS.fr.d30Subject)
  assert.equal(calls.length, 4)
  now += 20 * DAY; await cleanup(env)
  assert.equal(calls.length, 4)
})

test('missed stages are skipped, not sent late; paid accounts get no nudges', async () => {
  addTrial('late', 11); addTrial('paid', 3, { plan: 'pro' })
  await cleanup(env)
  assert.deepEqual(calls.map((c) => c.body.subject), [STRINGS.en.d10Subject])
})

test('failed send is retried next hour, not marked sent', async () => {
  addTrial('t', 3)
  globalThis.fetch = async () => new Response('', { status: 429 })
  await cleanup(env)
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM mail_log').get().n, 0)
  globalThis.fetch = okFetch
  await cleanup(env)
  assert.equal(calls.length, 1)
})

test('unsubscribe link: bad token rejected, valid token stops trial mails', async () => {
  addTrial('t', 3)
  const bad = await worker.fetch(new Request('https://jobs.test/u?e=t%40x.com&t=nope'), env, { waitUntil() {} })
  assert.equal(bad.status, 400)
  const t = await unsubToken(env.JOBS_UNSUB_SECRET, 't@x.com')
  const get = await worker.fetch(new Request(`https://jobs.test/u?e=t%40x.com&t=${t}`), env, { waitUntil() {} })
  assert.equal(get.status, 200)
  assert.match(await get.text(), /<form method="post"/)
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM unsubscribes').get().n, 0) // GET never unsubscribes
  const ok = await worker.fetch(new Request(`https://jobs.test/u?e=t%40x.com&t=${t}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click' }), env, { waitUntil() {} })
  assert.equal(ok.status, 200)
  await cleanup(env)
  assert.equal(calls.length, 0)
})

test('sendMail without key does not call Resend', async () => {
  assert.equal(await sendMail({ ...env, RESEND_API_KEY: '' }, 'a@x.com', 's', 't'), false)
  assert.equal(calls.length, 0)
})

test('a converted model is named in the subject and body, in every locale', () => {
  const base = { shareUrl: 'https://jobs.test/s/x', expiresAt: now + 7 * DAY, summary: null, unsubUrl: 'https://jobs.test/u' }
  for (const lang of LOCALES) {
    assert.equal(MODEL_READY_STRINGS[lang].length, 2)
    const m = readyEmail({ ...base, lang, modelName: 'Hospital Título nº1.ifc' })
    assert.ok(m.subject.includes('Hospital Título nº1') && !m.subject.includes('.ifc'), lang)
    assert.ok(m.text.includes('Hospital Título nº1'), lang)
  }
  const odd = readyEmail({ ...base, lang: 'en', modelName: '<b>$&\r\nBcc: x.frag' })
  assert.ok(!/[\r\n]/.test(odd.subject) && odd.subject.includes('$&'))
  assert.ok(!odd.html.includes('<b>'))
  assert.equal(readyEmail({ ...base, lang: 'en', modelName: null }).subject, STRINGS.en.readySubject)
})

test('the cron retry names a converted model and leaves other kinds generic', async () => {
  addDone('cmp'); addDone('big')
  env.DB.raw.prepare("UPDATE jobs SET kind='large_frag', files=? WHERE id='big'").run(JSON.stringify([{ role: 'frag', name: 'Torre.frag', key: 'out/big/model.frag' }]))
  await cleanup(env)
  assert.deepEqual(calls.map((c) => c.body.subject).sort(), [STRINGS.en.readySubject, '“Torre” is ready to open'].sort())
})
