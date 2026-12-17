// ─── Reception data for the paid-feature pictures (local backend only) ───────
// Replays the test the articles describe against ifc-cloud-api on this machine
// (docs/PAID_LOCAL.md): one project, four suppliers, the Hotel Vela IFC files
// delivered, validated by the viewer's own engine and decided by a person. The
// seventh delivery is made on the supplier page itself, by capture.cjs.
//
//   PAID_LOCAL_API=http://127.0.0.1:8787 RUNNER_TOKEN=… node scripts/seo/proof-captures/seed-reception.mjs <out.json>
//
// Needs a fresh database (seed-local-roles.mjs) and `node scripts/local-runner/build.mjs`.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const API = process.env.PAID_LOCAL_API ?? ''
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(API)) { console.error('Refusing: PAID_LOCAL_API must be on localhost.'); process.exit(1) }
/** PAID_LOCAL_USER: an owner of org_localdemo; their id is what the register prints. */
const OWNER = { Authorization: `Bearer dev:${process.env.PAID_LOCAL_USER ?? 'user_localowner'}:org_localdemo` }
async function call(method, path, body, headers = OWNER) {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body && JSON.stringify(body) })
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(`${method} ${path} ${r.status} ${JSON.stringify(j)}`)
  return j
}
/** The blocked process misses the server closing its idle sockets: let it notice before the next call. */
const drain = async () => { execFileSync(process.execPath, ['scripts/local-runner/dist/runner.mjs', '--drain'], { env: { ...process.env, IFC_API_URL: API }, stdio: 'inherit' }); await new Promise((ok) => setTimeout(ok, 500)) }

const { requirement_set: set } = await call('POST', '/reception/requirements', {
  name: 'Hotel Vela', min_score: 80,
  // The early files carry the old project code: they arrive, and the name check flags them.
  content: JSON.stringify({ project: 'HVL', naming: false, due_day: 4, due_hour: 12, client: 'Promotora Frente Marítimo', place: 'Barcelona', profile: 'EIR Hotel Vela', profile_version: 1 }),
})
const tokens = {}
for (const [k, name, discipline] of [['ARQ', 'Estudio Litoral Arquitectura', 'Architecture'], ['EST', 'Estructuras Barceloneta', 'Structure'], ['MEP', 'Instal·lacions Port Vell', 'MEP'], ['FAC', 'Fachadas Mar Bella', 'Facade']])
  tokens[k] = (await call('POST', '/reception/suppliers', { name, discipline })).token

const MAIL = 'site.manager@example.com'
await call('POST', '/mail/contacts', { email: MAIL, name: 'Site manager', lang: 'en', consent_source: 'local capture' })
const action = { type: 'queue_mail', to: MAIL, subject: '{{name}}: {{score}}', body: '{{name}}: {{score}}' }
const automations = {}
for (const score of [80, 95])
  automations[score] = (await call('POST', '/automations', { name: `below ${score}`, enabled: true, trigger: 'delivery.validated', conditions: { score_below: score }, actions: [action], minutes_saved: 10 })).automation.id
await call('POST', '/webhooks/endpoints', { url: 'https://hooks.constructora-mediterranea.example/ifc', events: ['delivery.received', 'validation.completed'] }).catch((e) => console.log(String(e)))

async function deliver(who, file_name, bytes) {
  const h = { 'X-Supplier-Token': tokens[who] }
  const r = await call('POST', '/reception/deliveries', { requirement_slug: set.slug, file_name, file_hash: createHash('sha256').update(bytes).digest('hex'), size_bytes: bytes.length, source: 'page' }, h)
  const put = await fetch(r.upload.url, { method: 'PUT', body: bytes })
  if (!put.ok) throw new Error(`storage ${put.status}`)
  await call('POST', `/reception/deliveries/${r.delivery.id}/uploaded`, {}, h)
  await new Promise((ok) => setTimeout(ok, 1200))
  return r.delivery.id
}
const VELA = 'public/models/hotel-vela/BCN-IVO-ZZ-XX-M3-'
const ifc = (letter, note = '') => Buffer.concat([readFileSync(`${VELA}${letter}-0002.ifc`), Buffer.from(note && `\n/* ${note} */\n`)])
const id = {}
id.A2 = await deliver('ARQ', 'BCN-IVO-ZZ-XX-M3-A-0002.ifc', ifc('A'))
id.S2 = await deliver('EST', 'BCN-IVO-ZZ-XX-M3-S-0002.ifc', ifc('S'))
id.M2 = await deliver('MEP', 'BCN-IVO-ZZ-XX-M3-M-0002.ifc', ifc('M'))
// A ZIP with the wrong extension: returned before anything is validated.
id.F1 = await deliver('FAC', 'BCN-IVO-ZZ-XX-M3-F-0001.ifc', Buffer.from('PK\x03\x04 not an IFC file'))
await drain()
id.M3 = await deliver('MEP', 'BCN-IVO-ZZ-XX-M3-M-0003.ifc', ifc('M', 'second version'))
id.A3 = await deliver('ARQ', 'BCN-IVO-ZZ-XX-M3-A-0003.ifc', ifc('A', 'second version'))
await drain()
const verdict = (d, v, reason) => call('POST', `/reception/deliveries/${d}/decision`, { verdict: v, ...(reason ? { reason } : {}) })
await verdict(id.A2, 'accepted'); await verdict(id.S2, 'accepted')
await verdict(id.M2, 'rejected', 'Replaced by M-0003: the level 2 air handling unit was 40 cm off the structure.')
await verdict(id.M3, 'accepted'); await verdict(id.A3, 'accepted')
await call('POST', '/onboarding/dismiss', { dismissed: true })
const { deliveries } = await call('GET', '/reception/deliveries')
for (const d of deliveries) console.log(d.file_name, d.score, d.verdict, d.reason ?? '')
writeFileSync(process.argv[2] ?? 'reception-seed.json', JSON.stringify({ slug: set.slug, setId: set.id, tokens, id, automations }, null, 1))
