import { describe, expect, it } from 'vitest'
import { conceptWord } from './concept-word'

describe('conceptWord', () => {
  it('reads the word a concept address ends in', () => {
    expect(conceptWord('http://data.gwsw.nl/1.5/totaal/Beton')).toBe('Beton')
    expect(conceptWord('http://data.gwsw.nl/1.5/totaal/GemengdRiool')).toBe('Gemengd riool')
    expect(conceptWord('https://example.org/def#road_edge')).toBe('road edge')
  })
  it('leaves a page alone', () => {
    for (const u of ['https://example.org', 'https://example.org/Beton', 'https://example.org/a/list.html', 'https://example.org/a/b?id=3', 'https://example.org/a/42']) expect(conceptWord(u)).toBeNull()
  })
})
