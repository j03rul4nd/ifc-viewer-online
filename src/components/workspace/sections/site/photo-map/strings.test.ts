import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANGS } from '../../projects/strings'
import { DICT as SITE } from '../strings'
import { DICT } from './strings'

const src = readdirSync(__dirname).filter((f) => /\.tsx?$/.test(f) && !/test|strings/.test(f)).map((f) => readFileSync(join(__dirname, f), 'utf8')).join('\n')
const asked = new Set([...src.matchAll(/\b(?:t|many)\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1])), holes = (s: string): string => [...new Set([...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))].sort().join()

describe('words of the map of the photos', () => {
  it('has a row for each text that is asked, and no other', () => { expect([...asked].filter((k) => !DICT[k] && !SITE[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !asked.has(k) || SITE[k])).toEqual([]) })
  it('says each one in every language, with the same holes', () => { for (const [k, r] of Object.entries(DICT)) { expect(r, k).toHaveLength(LANGS.length); for (const x of r) { expect(x.trim(), k).not.toBe(''); expect(holes(x), k).toBe(holes(k)) } } })
})
