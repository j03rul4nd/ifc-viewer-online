// The recorded morning of the Tokyo demo, from the answers of the public Toei feed as they came.
//
//     node scripts/samples/toei-recording.mjs answers.jsonl public/models/tokyo/toei-morning-2026-12-28.json [from] [to]
//
// Each line of the input is {t: ms, trains: [...]}, one answer every 30 s. `from` and `to` are hours in Tokyo (7:20).
// Data: Bureau of Transportation, Tokyo Metropolitan Government / Association for Open Data of Public
// Transportation, CC BY 4.0. Nothing is changed but the fields we do not use, left out.
import { readFileSync, writeFileSync } from 'node:fs'
import { recordingOf } from '../../src/lib/twin/device-record.ts'

const [, , from, out, a, b] = process.argv
const FIELDS = ['owl:sameAs', 'dc:date', 'odpt:railway', 'odpt:railDirection', 'odpt:trainNumber', 'odpt:fromStation', 'odpt:toStation', 'odpt:delay']
const hour = (s) => { const [h, m = 0] = String(s).split(':').map(Number); return h + m / 60 }
const tokyo = (t) => ((t / 3_600_000 + 9) % 24)
const lines = readFileSync(from, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((l) => l.trains?.length && (!a || tokyo(l.t) >= hour(a)) && (!b || tokyo(l.t) < hour(b)))
const rec = recordingOf(lines.map((l) => ({ t: l.t, items: l.trains })), FIELDS, {
  credit: 'Bureau of Transportation, Tokyo Metropolitan Government / Association for Open Data of Public Transportation',
  licence: 'CC BY 4.0', source: 'https://ckan.odpt.org/dataset/r_train_location-toei',
})
const json = JSON.stringify(rec)
writeFileSync(out, json)
const gaps = lines.slice(1).map((l, i) => l.t - lines[i].t)
console.log(lines.length, 'answers', new Date(lines[0].t).toISOString(), 'to', new Date(lines[lines.length - 1].t).toISOString(), 'trains', Math.min(...lines.map((l) => l.trains.length)), 'to', Math.max(...lines.map((l) => l.trains.length)), 'longest gap', gaps.length ? Math.max(...gaps) / 1000 : 0, 's', (json.length / 1024).toFixed(0), 'KB')
