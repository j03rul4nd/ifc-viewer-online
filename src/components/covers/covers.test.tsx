// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { CoverOf } from '../../lib/covers/recipes'
import type { Project } from '../../lib/workspace/projects/model'
import { NOT_YET, SAMPLE_ONLY } from '../workspace/registry'
import { FUNCTIONS, functionOf, mineOf } from './functions'
import { altOf, whyOf } from './say'
import { coverT, DICT } from './strings'

const here = fileURLToPath(new URL('./', import.meta.url)), raw = readFileSync(`${here}strings.ts`, 'utf8').replace(/\r\n/g, '\n')

describe('the words of the covers', () => {
  it('each row has its ten languages, and the same gaps in all of them', () => {
    const rows = raw.split('const SHEET = `\n')[1].split('\n`')[0].split('\n')
    for (const r of rows) { expect(r.split('|').length, r).toBe(10); const gaps = (s: string): string => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join(); for (const c of r.split('|')) { expect(c.trim(), r).toBeTruthy(); expect(gaps(c), r).toBe(gaps(r.split('|')[0])) } }
    expect(new Set(rows.map((r) => r.split('|')[0])).size).toBe(rows.length)
  })
  it('every text asked for is there', () => {
    const asked = new Set<string>(Object.values(FUNCTIONS).flatMap((f) => [f.says, ...(f.title ? [f.title] : [])]))
    for (const f of readdirSync(here).filter((x) => /\.tsx?$/.test(x) && !/test|strings/.test(x))) for (const m of readFileSync(here + f, 'utf8').matchAll(/\bk\((?:[^()']*\? )?'((?:[^'\\]|\\.)+)'(?: : '([^']+)')?/g)) for (const t of m.slice(1)) if (t) asked.add(t)
    expect(asked.size).toBeGreaterThan(25)
    expect([...asked].filter((t) => !DICT[t])).toEqual([])
  })
  it('one short sentence each', () => { for (const [id, f] of Object.entries(FUNCTIONS)) { expect(f.says.match(/[.]/g)?.length, id).toBe(1); expect(f.says.length, id).toBeLessThan(90) } })
  it('says it in the language of the app', () => { expect(coverT('es-ES', 'Example')).toBe('Ejemplo'); expect(coverT('en', 'A floor of {{name}}, cut from above', { name: 'P01' })).toBe('A floor of P01, cut from above') })
})

describe('what is seen in a picture, in words', () => {
  const k = (t: string, v?: Record<string, unknown>): string => coverT('en', t, v), e = { kind: 'element', project: { name: 'House' }, delivery: { label: 'P02' }, guid: 'g' } as unknown as CoverOf, base = { shape: 'block', cut: false, lost: 0, seen: 1 }
  it('says what was opened, taken out or seen through', () => {
    expect(altOf(k, e, base)).toBe('An element of House P02, in colour.')
    expect(altOf(k, e, { ...base, how: 'cut', taken: 3, little: true })).toBe('An element of House P02, in colour. Its floor is open, to see inside. What stood in the way is not drawn. In a corner, the whole building and where it is.')
    expect(altOf(k, e, { ...base, how: 'through' })).toContain('seen through the building'); expect(altOf(k, e, { ...base, how: 'cut', under: true })).toContain('under the floor')
  })
  it('tells what moved from what is gone', () => { expect(altOf(k, e, { ...base, place: 'moved' })).toContain('in pale blue where it was'); expect(altOf(k, e, { ...base, place: 'gone' })).toContain('not in House P02 any more') })
  it('why there is none, only when it helps', () => { expect(whyOf(k, e, 'no-shape')).toBe('It has no shape in the file'); expect(whyOf(k, e, 'gone')).toBe('It is not in this version'); expect(whyOf(k, e, 'cannot')).toBeNull(); expect(whyOf(k, e, 'nothing')).toBeNull() })
})

describe('what each thing does', () => {
  it('nothing that is not finished has a card of its own in the menu', () => { for (const id of [...NOT_YET, ...SAMPLE_ONLY]) if (id !== 'pages') expect(functionOf(id), id).toBeNull() })
  it('with their model when there is one; the example of the app is not theirs', () => {
    const p = (id: string, at: string, more = {}): Project => ({ id, name: id, deliveries: [{ id: `${id}d`, at }], ...more }) as unknown as Project
    expect(mineOf([p('a', '2026-01-01'), p('b', '2026-02-01'), p('c', '2026-03-01', { example: true }), p('d', '2026-04-01', { archived: true })])?.id).toBe('b')
    expect(mineOf([p('c', '2026-03-01', { example: true })])).toBeUndefined()
  })
  it('each one has a picture of its own in both themes; all together weigh less than 6 MB, and none more than 300 KB', () => {
    const own = Object.keys(FUNCTIONS).filter((id) => id !== 'work'), images = new Set<string>(); expect(own).toHaveLength(13); let all = 0
    for (const e of own) for (const t of ['light', 'dark']) for (const x of ['webp', 'mp4']) { const f = `${here}examples/${e}-${t}.${x}`, n = statSync(f).size; all += n; expect(n, e).toBeGreaterThan(2000); expect(n, e).toBeLessThan(300 * 1024); images.add(readFileSync(f).toString('latin1')) }
    expect(images.size).toBe(own.length * 4); expect(all).toBeLessThan(5.5 * 1024 * 1024)
  })
})
