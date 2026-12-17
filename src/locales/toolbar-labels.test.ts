import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// Two menus side by side with the same word cannot be told apart (it happened in Thai: Validate and Check).
const DIR = join(__dirname)
const langs = readdirSync(DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)

describe('top bar labels', () => {
  it.each(langs)('%s: Validate and the menus have different names', (lang) => {
    const t = JSON.parse(readFileSync(join(DIR, lang, 'toolbar.json'), 'utf8'))
    const names = [t.validate, t.menu.check, t.tools].filter(Boolean)
    expect(names.length).toBe(new Set(names).size)
  })
})
