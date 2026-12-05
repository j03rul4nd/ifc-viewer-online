import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error untyped local .mjs helper
import { parseGrandvaliraStatus, stateFromAria } from '../status-parser.mjs'

const html = readFileSync(join(__dirname, 'fixtures', 'grandvalira-status-sample.html'), 'utf8')

describe('grandvalira status parser', () => {
  it('maps aria labels to states', () => {
    expect(stateFromAria('Telecabina - Obert')).toBe('open')
    expect(stateFromAria('Telesquí - Previsió d&#039;obertura')).toBe('scheduled')
    expect(stateFromAria('Telecorda - Tancat')).toBe('closed')
    expect(stateFromAria('Parcialment obert')).toBe('open')
  })
  it('parses lifts, runs and counters from the saved excerpt', () => {
    const s = parseGrandvaliraStatus(html, new Date('2026-12-04T08:00:00Z'))
    expect(s.resortId).toBe('grandvalira')
    expect(s.updatedAt).toBe('2026-12-04T08:00:00.000Z')
    const byName = Object.fromEntries(s.lifts.map((l: { name: string; status: string }) => [l.name, l.status]))
    expect(byName['TC10 Els Pioners']).toBe('open')
    expect(byName['TK Les Abelletes']).toBe('scheduled')
    expect(byName['TK Pic Negre']).toBe('closed')
    expect(s.lifts.every((l: { id: string }) => l.id.startsWith('el-pas-de-la-casa:'))).toBe(true)
    expect(s.runs.length).toBeGreaterThan(0)
    expect(s.runs.some((r: { status: string }) => r.status === 'open')).toBe(true)
    expect(s.counters['facilities-progress']).toEqual({ open: 4, total: 73 })
    expect(s.counters['facilities-progress_el-pas-de-la-casa']).toEqual({ open: 3, total: 11 })
  })
})
