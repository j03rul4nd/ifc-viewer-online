#!/usr/bin/env node
// List early-access leads by interest/source for 1:1 follow-up.
// Reads the Worker's GET /subscribers (Bearer LEADS_ADMIN_TOKEN). Read-only.
//
//   LEADS_ADMIN_TOKEN=... node scripts/leads/list-leads.mjs [--interest clash] [--source pain:] [--csv]
//   WORKER_URL defaults to the deployed email-capture Worker; use http://127.0.0.1:8787 with `wrangler dev`.
const args = process.argv.slice(2)
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : '' }
const base = (process.env.WORKER_URL || 'https://ifc-viewer-email-capture.joelbenitezdonari.workers.dev').replace(/\/$/, '')
const token = process.env.LEADS_ADMIN_TOKEN
if (!token) { console.error('Set LEADS_ADMIN_TOKEN (same value as the Worker secret).'); process.exit(1) }
const q = new URLSearchParams()
if (opt('interest')) q.set('interest', opt('interest'))
if (opt('source')) q.set('source', opt('source'))
const csv = args.includes('--csv')
if (!csv) q.set('format', 'json')
const res = await fetch(`${base}/subscribers?${q}`, { headers: { Authorization: `Bearer ${token}` } })
if (!res.ok) { console.error(`HTTP ${res.status}`); process.exit(1) }
if (csv) { process.stdout.write(await res.text()); process.exit(0) }
const { subscribers } = await res.json()
const by = new Map()
for (const s of subscribers) { if (!by.has(s.interest)) by.set(s.interest, []); by.get(s.interest).push(s) }
for (const [interest, rows] of by) {
  console.log(`\n## ${interest} (${rows.length})`)
  for (const r of rows) console.log(`${r.created_at.slice(0, 10)}  ${r.email.padEnd(34)} ${r.source.padEnd(40)} ${r.locale}  x${r.count}${r.mailed_at ? '  mailed' : ''}`)
}
if (!subscribers.length) console.log('No leads yet.')
