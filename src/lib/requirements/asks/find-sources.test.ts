import { describe, expect, it } from 'vitest'
import { countryOf, findSources } from './find-sources'
import { ready, SOURCES } from './sources'

const words = (s: { country: string; asks: readonly string[] }): string => `${s.country === 'AT' ? 'Österreich' : s.country === 'ES' ? 'España' : ''} ${s.asks.includes('fire') ? 'Resistencia al fuego' : ''}`
const ids = (look: Parameters<typeof findSources>[1], home = ''): string[] => findSources(SOURCES, look, words, home).map((s) => s.id)

describe('published rules', () => {
  it('are one each, with something they ask, a safe link and no word twice', () => {
    expect(new Set(SOURCES.map((s) => s.id)).size).toBe(SOURCES.length)
    for (const s of SOURCES) { expect(s.asks.length, s.id).toBeGreaterThan(0); expect(new Set(s.asks).size, s.id).toBe(s.asks.length); expect(s.url, s.id).toMatch(/^https?:\/\/\S+$/) }
  })
  it('are not only Spanish', () => {
    expect(new Set(SOURCES.map((s) => s.country)).size).toBeGreaterThan(26)
    for (const c of ['IL', 'EU', 'PL', 'SE', 'CZ', 'CA']) expect(ids({}, c)[0], c).toMatch(new RegExp(`^${c.toLowerCase()}-`))
  })
  it('are found by who, where and what, without accents and in any order', () => {
    expect(ids({ q: 'málaga' })).toEqual(['sas-malaga-hospital-2025'])
    expect(ids({ q: 'MALAGA hospital' })).toEqual(['sas-malaga-hospital-2025'])
    expect(ids({ q: 'osterreich fuego' }).sort()).toEqual(['at-ch-bim-regelwerk', 'at-regelwerk'])
    expect(ids({ q: 'nothing like this' })).toEqual([])
  })
  it('put first what is of their country, and there what is ready', () => {
    const l = ids({}, 'ES'), n = SOURCES.filter((s) => s.country === 'ES').length
    expect(l.slice(0, n).every((id) => SOURCES.find((s) => s.id === id)!.country === 'ES')).toBe(true)
    expect(l.slice(0, 3).every((id) => ready(SOURCES.find((s) => s.id === id)!))).toBe(true)
    expect(l).toHaveLength(SOURCES.length)
    expect(ids({}, 'DE')[0]).toMatch(/^de-/)
  })
  it('are filtered by country, by what they ask, ready here and real tenders', () => {
    expect(ids({ country: '-' })).toEqual(['annex91'])
    expect(ids({ country: 'DE' }).length).toBeGreaterThan(3)
    expect(ids({ only: 'here' })).toHaveLength(SOURCES.filter(ready).length)
    expect(ids({ only: 'tender', country: 'NL' })).toHaveLength(3)
    expect(ids({ topic: 'heat' }).every((id) => SOURCES.find((s) => s.id === id)!.asks.includes('heat'))).toBe(true)
  })
  it('know the country of a person', () => {
    expect(countryOf(['de-AT', 'de'])).toBe('AT'); expect(countryOf(['en', 'he'])).toBe('IL'); expect(countryOf(['ca'])).toBe('ES'); expect(countryOf(['en'])).toBe('')
  })
})
