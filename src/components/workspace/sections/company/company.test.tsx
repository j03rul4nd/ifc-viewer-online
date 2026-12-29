// The people of the company and the projects they share: words, dates and the invitation's address.
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DICT, companyT } from './strings'
import { ago } from './ago'
import { isJoin } from './JoinPage'
import { lastOf } from './ShareLine'
import { joinUrl } from './People'

const DIR = 'src/components/workspace/sections/company/'
const files = readdirSync(DIR).filter((x) => /\.tsx?$/.test(x) && !x.includes('.test.') && x !== 'strings.ts').map((f) => [f, readFileSync(DIR + f, 'utf8')] as const)
  .concat([['../round/TeamPage.tsx', [...readFileSync(`${DIR}../round/TeamPage.tsx`, 'utf8').matchAll(/live \? (t\('[^']+'\))/g)].map((m) => m[1]).join('\n')], ['../ClientPages.tsx', readFileSync(`${DIR}../ClientPages.tsx`, 'utf8').split('\n').filter((l) => l.includes('sub={online')).join('\n').replace(/: round.*/, '')]])

describe('words of the company', () => {
  it('has the nine other languages in every row, with the same gaps to fill', () => {
    const gaps = (s: string): string[] => [...new Set(s.match(/\{\{\w+\}\}/g) ?? [])].sort()
    for (const [en, rest] of Object.entries(DICT)) {
      expect(rest, en).toHaveLength(9)
      for (const x of rest) { expect(x.trim(), en).not.toBe(''); expect(gaps(x), `${en} → ${x}`).toEqual(gaps(en)) }
    }
    expect(companyT('es-ES', 'Come in')).toBe('Entrar')
  })
  it('has every text the screens ask for, and none that nobody asks for', () => {
    const asked = new Set<string>()
    for (const [f, src] of files) for (const m of src.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) { expect(DICT[m[1]], `${f}: ${m[1]}`).toBeDefined(); asked.add(m[1]) }
    expect(Object.keys(DICT).filter((k) => !asked.has(k))).toEqual([])
  })
})

describe('the company', () => {
  it('says how long ago in the language of the screen', () => {
    const now = Date.parse('2026-12-25T12:00:00.000Z')
    expect(ago('2026-12-25T11:59:40.000Z', 'es', now)).toBe('este minuto')
    expect(ago('2026-12-25T11:55:00.000Z', 'es', now)).toBe('hace 5 minutos')
    expect(ago('2026-12-24T11:00:00.000Z', 'en', now)).toBe('yesterday')
    expect(ago('2026-11-01T11:00:00.000Z', 'en', now)).toBe('Nov 1, 2026')
  })
  it('the invitation goes after the #, where no server reads it', () => {
    const u = new URL(joinUrl('https://x.test', 'inv_1'))
    expect([u.pathname + u.search, u.hash]).toEqual(['/workspace/join', '#t=inv_1'])
    expect([isJoin('/workspace/join'), isJoin('/es/workspace/join/'), isJoin('/workspace/projects/join')]).toEqual([true, true, false])
  })
})
it('the last change is of whoever made it, also when the list of the company is of some minutes ago', () => {
  const p = { id: 'p', name: 'Casa', rev: 7, with_files: false, mine: true, updated_by: 'Dolors', by_me: false, updated_at: '2026-12-28T09:00:00.000Z' }, s = { rev: 9, at: '2026-12-28T09:05:00.000Z', by: 'Nil', byMe: false }
  expect(lastOf(p, s)).toMatchObject({ updated_by: 'Nil', updated_at: s.at }); expect(lastOf(p, { ...s, by: null, byMe: true })).toMatchObject({ by_me: true }); expect(lastOf(p, { ...s, rev: 6 })).toBe(p); expect(lastOf(p, undefined)).toBe(p); expect(lastOf(undefined, s)).toBeUndefined()
})
