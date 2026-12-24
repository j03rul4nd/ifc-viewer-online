// Every text of the photos of the site, in the ten languages, and none left over.

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANGS } from '../projects/strings'
import { DICT } from './strings'

const src = readdirSync(__dirname).filter((f) => /\.tsx?$/.test(f) && !/strings|test/.test(f)).map((f) => readFileSync(join(__dirname, f), 'utf8')).join('\n')
const asked = new Set([...src.matchAll(/\b(?:t|many)\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
const holes = (s: string): string => [...new Set([...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))].sort().join()

describe('words of the photos of the site', () => {
  it('has a row for each text that is asked, and no other', () => { expect([...asked].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !asked.has(k))).toEqual([]) })
  it('is only asked with the text written there: any other way it gets past the test above', () => { expect([...src.matchAll(/\b(?:t|many)\((?!')[^)]{0,40}/g)].map((m) => m[0])).toEqual([]) })
  it('says each one in every language, with the same holes', () => {
    expect(Object.entries(DICT).filter(([, r]) => r.length !== LANGS.length || r.some((x) => !x.trim())).map(([k]) => k)).toEqual([])
    expect(Object.entries(DICT).flatMap(([k, r]) => r.flatMap((x) => x.split('/').filter((y) => k.includes('/') && holes(y) !== holes(k)).map(() => k)).concat(r.filter((x) => holes(x) !== holes(k)).map(() => k)))).toEqual([])
  })
})
