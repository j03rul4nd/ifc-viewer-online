// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { DICT } from './strings'

const root = join(__dirname, '..'), raw = readFileSync(join(__dirname, 'strings.ts'), 'utf8').replace(/\r\n/g, '\n')
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : /\.tsx?$/.test(e.name) && !/test|strings/.test(e.name) ? [join(d, e.name)] : []))

it('each row has its ten languages, once, with the same gaps', () => {
  const rows = raw.split('const SHEET = `\n')[1].split('\n`')[0].split('\n'), gaps = (s: string): string => [...new Set(s.match(/\{\{\w+\}\}/g) ?? [])].sort().join()
  for (const r of rows) { const c = r.split('|'); expect(c.length, r).toBe(10); for (const x of c) { expect(x.trim(), r).toBeTruthy(); expect(gaps(x), r).toBe(gaps(c[0])) } }
  expect(new Set(rows.map((r) => r.split('|')[0])).size).toBe(rows.length)
})
it('every text that a page asks for is there, and there is none left over', () => {
  const asked = new Set<string>()
  for (const f of files(root)) {
    const t = readFileSync(f, 'utf8')
    if (/\buseW\b/.test(t)) for (const m of t.matchAll(/\bw\((?:[^()'"]*\? )?'((?:[^'\\]|\\.)+)'(?: : '((?:[^'\\]|\\.)+)')?/g)) for (const x of m.slice(1)) if (x) asked.add(x)
    for (const m of t.matchAll(/\/\* w \*\/ '((?:[^'\\]|\\.)+)'/g)) asked.add(m[1])
  }
  expect([...asked].filter((t) => !DICT[t])).toEqual([])
  expect(Object.keys(DICT).filter((t) => !asked.has(t))).toEqual([])
})
