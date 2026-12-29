// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ASKS } from './asks'
import { LANGS, MARKS, rowOf, wordIn } from './words'

describe('the words of the example', () => {
  it('each one in the ten languages, and with nothing that a file of requirements would trip on', () => {
    for (const k of MARKS) { const r = rowOf(k); expect(r, k).toHaveLength(LANGS.length); for (const t of r) { expect(t.trim(), k).toBeTruthy(); expect(t, k).not.toMatch(/[&<>"\\§]/) } }
    expect(ASKS.flatMap((a) => [`ask.${a}`, `quote.${a}`]).filter((k) => !MARKS.includes(k))).toEqual([])
  })
  it('two asks are never called the same, or one would take the place of the other', () => { LANGS.forEach((_, i) => { const l = ASKS.map((a) => rowOf(`ask.${a}`)[i]); expect(new Set(l).size).toBe(l.length) }) })
  it('in German they are said with respect', () => { for (const k of MARKS) expect(rowOf(k)[4]).not.toMatch(/\b(du|dich|dir|dein|deine|deinen|kannst|hast|bist)\b/i) })
  it('a language of a country is its language, and one that is not there is English', () => { expect(wordIn('es-MX')('asks')).toBe('Lo que pide el cliente'); expect(wordIn('nl')('asks')).toBe('What the client asks') })
})
