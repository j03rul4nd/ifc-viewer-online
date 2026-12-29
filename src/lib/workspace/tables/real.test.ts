// @vitest-environment node
// With tables of others, that are not in the repository. TABLES_DIR=<folder> vitest run <this file>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { headOf } from './head'
import { readTable } from './read'

const dir = process.env.TABLES_DIR
const files = dir ? (readdirSync(dir, { recursive: true }) as string[]).filter((f) => /\.(xls[xm]?|csv|tsv)$/i.test(f)) : []
describe.skipIf(!files.length)('tables of others', () => {
  it('are all read', () => {
    const said: string[] = [], fell: string[] = []
    for (const f of files) {
      const at = performance.now()
      try {
        const t = readTable(new Uint8Array(readFileSync(join(dir!, f))), f)
        said.push(`${f} · ${Math.round(performance.now() - at)} ms · ${t.sheets.length} sheets · hidden ${t.hidden.length}${t.macros ? ' · macros' : ''}`, ...t.sheets.map((s) => { const h = headOf(s.rows); return `    ${s.name} · ${s.total}×${s.columns}${s.unsaved.length ? ` · unsaved ${s.unsaved.length}` : ''} · headings ${h}: ${(s.rows[h - 1] ?? []).filter(Boolean).slice(0, 7).map((c) => c.slice(0, 22).replace(/\s+/g, ' ')).join(' | ')}` }))
      } catch (e) { fell.push(`${f}: ${e instanceof Error ? e.message : String(e)}`) }
    }
    if (process.env.TABLES_OUT) writeFileSync(process.env.TABLES_OUT, [...said, '', ...fell].join('\n'))
    expect(fell).toEqual([])
  }, 110_000)
})
