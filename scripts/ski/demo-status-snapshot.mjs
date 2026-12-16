#!/usr/bin/env node
// Demo status snapshot — FOR OUR OWN DEMO RECORDING ONLY.
//
// Fetches the public Grandvalira status page ONCE per manual run, parses it to
// the lift-status schema and saves fixtures/ski/grandvalira-status-<date>.json.
// - Local only: never scheduled, never deployed, never called from the app.
// - The product uses a resort-provided feed under contract (paid connector),
//   not this page. There is no public API or licence for this page.
// Usage: node scripts/ski/demo-status-snapshot.mjs [--from-file page.html]

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseGrandvaliraStatus } from './status-parser.mjs'

const URL = 'https://www.grandvalira.com/ca/estacio/estat-de-pistes'
const USER_AGENT = 'ifcvieweronline-demo-snapshot/1.0 (manual one-off run; contact via ifcvieweronline.eu)'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

async function main() {
  const i = process.argv.indexOf('--from-file')
  let html
  if (i > 0) html = readFileSync(process.argv[i + 1], 'utf8')
  else {
    const res = await fetch(URL, { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    html = await res.text()
  }
  const now = new Date()
  const snap = { ...parseGrandvaliraStatus(html, now), source: URL, note: 'Demo-only snapshot; not for redistribution.' }
  const dir = join(root, 'fixtures', 'ski')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `grandvalira-status-${now.toISOString().slice(0, 10)}.json`)
  writeFileSync(file, JSON.stringify(snap, null, 2) + '\n')
  console.log(`${snap.lifts.length} lifts, ${snap.runs.length} runs -> ${file}`)
}

main().catch((e) => { console.error(e.message); process.exit(1) })
