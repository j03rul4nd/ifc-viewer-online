import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// UTF-8 saved as if it were Windows-1252 ("納品" became "ç´å“") reached the
// Japanese, Chinese and Thai pricing pages once. Such a run of characters turns
// into valid text when it is decoded again; real text does not.
const CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ'
const byte = (c: string) => (CP1252.includes(c) ? 0x80 + CP1252.indexOf(c) : c.charCodeAt(0))
const RUN = new RegExp(`[${CP1252}\\u0080-\\u00ff]{6,}`, 'g')
// Two shapes the long run misses: one accented letter ("Ã³" for "ó") and a byte that was lost for good ("opci\uFFFDn").
const SHORT = /.{0,6}(?:\uFFFD|Ã[\u0080-\u00bf]|â€).{0,6}/g
function garbled(text: string): string[] {
  return [...(text.match(SHORT) ?? []), ...(text.match(RUN) ?? []).filter((run) => {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from([...run].map(byte))) !== run } catch { return false }
  })]
}

describe('garbled text', () => {
  it('is recognised', () => {
    const bytes = new TextEncoder().encode('納品チェック')
    const broken = [...bytes].map((b) => (b >= 0x80 && b < 0xa0 ? CP1252[b - 0x80] : String.fromCharCode(b))).join('')
    expect(garbled(broken).length).toBeGreaterThan(0)
    expect(garbled('la opci\uFFFDn')).toHaveLength(1)
    expect(garbled('la opciÃ³n')).toHaveLength(1)
    expect(garbled('« importé » — “déjà”… 納品チェック')).toEqual([])
  })
  it.each([['static page', 'public', '.html'], ['locale file', 'src/locales', '.json']])('is in no %s', (_, dir, ext) => {
    const root = join(process.cwd(), dir)
    const bad = (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith(ext)).flatMap((f) => garbled(readFileSync(join(root, f), 'utf8')).slice(0, 1).map((g) => `${f}: ${g.slice(0, 20)}`))
    expect(bad).toEqual([])
  }, 120_000) // reads every page; the default 5 s is short on a busy machine
})
