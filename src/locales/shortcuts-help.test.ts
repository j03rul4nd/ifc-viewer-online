// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// The shortcuts help asks for its labels by name; a name with no text shows as "shortcuts.keys.x".
const src = readFileSync(new URL('../components/KeyboardHelpModal.tsx', import.meta.url), 'utf8')
const keys = [...src.matchAll(/\bk\('([^']+)'\)/g)].map((m) => m[1])
const groups = [...src.matchAll(/\bg\('([^']+)'\)/g)].map((m) => m[1])
const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']

describe('keyboard shortcuts help', () => {
  it.each(LANGS)('has every label in %s', (lang) => {
    const d = JSON.parse(readFileSync(new URL(`./${lang}/common.json`, import.meta.url), 'utf8')).shortcuts
    expect(keys.length).toBeGreaterThan(10)
    expect(keys.filter((k) => !d.keys[k])).toEqual([])
    expect(groups.filter((g) => !d.groups[g])).toEqual([])
  })
})
