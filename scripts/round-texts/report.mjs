// What was found, one line for each place: the same fault in several screens,
// languages and widths is one thing to put right. ./known.json has the ones that
// were looked at and stay, each with its reason.
//   node scripts/round-texts/report.mjs <folder of run> [--all]     of all the parts together

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const known = JSON.parse(readFileSync(new URL('./known.json', import.meta.url), 'utf8'))
const isKnown = (f) => f.kind === 'cut?' || known.some((k) => k.kind === f.kind && f.where.startsWith(k.where) && (!k.screen || f.screen.startsWith(k.screen)) && (!k.mode || k.mode === f.mode) && (!k.detail || f.detail.includes(k.detail)))
const some = (set, most = 4) => { const l = [...set]; return l.length > most ? `${l.slice(0, most).join()}+${l.length - most}` : l.join() }

export function report(faults, name, seen = '', all = process.argv.includes('--all')) {
  const by = new Map()
  for (const f of faults) { const k = `${f.kind}|${f.where}|${isKnown(f)}`, g = by.get(k) ?? { ...f, known: isKnown(f), screens: new Set(), langs: new Set(), widths: new Set() }; by.set(k, g); g.screens.add(f.screen); g.langs.add(f.lang); g.widths.add(f.width) }
  const list = [...by.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.where.localeCompare(b.where)), bad = list.filter((f) => !f.known)
  for (const f of all ? list : bad) console.log(`${f.known ? 'known ' : ''}${f.kind.padEnd(8)} ${f.where} — ${f.detail} «${f.text}» [${some(f.screens)}] [${some(f.langs, 10)}] [${some(f.widths, 5)}]`)
  console.log(`${name}: ${seen} · ${bad.length} faults not known, ${list.length - bad.length} known or to look at`)
  process.exitCode = bad.length ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2], files = readdirSync(dir).filter((f) => /^faults-.*\.json$/.test(f))
  report(files.flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8'))), `${files.length} parts`)
}
