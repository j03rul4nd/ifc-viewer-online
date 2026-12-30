// @vitest-environment node
// The papers of the exam are the ones the table was written for. The table is
// only written again with WRITE_TRUTH=1, and whoever does it says why.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { makeNotes, truthText } from './notes'

const at = join(process.cwd(), 'src/lib/workspace/papers/exam/notes-truth.tsv')
it('120 delivery notes of 9 suppliers in 4 languages, as the table says', () => {
  const l = makeNotes(), text = truthText(l.map((n) => n.truth))
  if (process.env.WRITE_TRUTH && !existsSync(at)) writeFileSync(at, text)
  expect(text).toBe(readFileSync(at, 'utf8'))
  expect(l).toHaveLength(120); expect(new Set(l.map((n) => n.truth.supplier)).size).toBe(9); expect(new Set(l.map((n) => n.truth.lang)).size).toBe(4)
  expect(l.filter((n) => n.truth.kind === 'scan')).toHaveLength(12); expect(l.filter((n) => n.truth.currency === 'USD' && n.truth.kind === 'text')).toHaveLength(1)
  const same = new Map<string, number>(); for (const { truth: t } of l) { const k = `${t.supplier}|${t.number}`; same.set(k, (same.get(k) ?? 0) + 1) } expect([...same.values()].filter((n) => n === 2)).toHaveLength(1)
  expect(l.reduce((n, x) => n + x.bytes.length, 0)).toBeLessThan(6e6)
})
