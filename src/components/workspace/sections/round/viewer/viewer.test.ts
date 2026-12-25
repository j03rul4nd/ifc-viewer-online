import { endsInOrder, restOf } from './ends'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANGS } from '../../projects/strings'
import { DICT, viewerT } from './strings'

describe('words of the before / after viewer', () => {
  const used = new Set<string>()
  for (const f of readdirSync(__dirname).filter((x) => x.endsWith('.tsx'))) {
    const code = readFileSync(resolve(__dirname, f), 'utf8')
    for (const call of code.matchAll(/\bv\(([^()]*)/g)) for (const m of call[1].matchAll(/'([^']+)'/g)) if (m[1] !== 'before') used.add(m[1])
  }
  it('every text has nine translations with the same values in it, and none is left over', () => {
    const params = (s: string): string => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join()
    for (const [en, row] of Object.entries(DICT)) {
      expect(row, en).toHaveLength(LANGS.length)
      for (const t of row) { expect(t.trim(), en).not.toBe(''); expect(params(t), en).toBe(params(en)) }
    }
    expect(used.size).toBeGreaterThan(5)
    expect([...used].filter((k) => !DICT[k])).toEqual([])
    expect(Object.keys(DICT).filter((k) => !used.has(k))).toEqual([])
  })
  it('follows the language', () => {
    expect(viewerT('es-ES', 'Before')).toBe('Antes'); expect(viewerT('es', 'After')).toBe('Después')
    expect(viewerT('en', 'Opening {{name}}…', { name: 'v3' })).toBe('Opening v3…')
  })
})

it('a clash names first, and in the first colour, the element its sentence is about', () => {
  const el = (d: number, g: string) => ({ d, g, n: g, c: 'IfcWall' }), run = { clashes: [{ a: el(0, 'w'), b: el(1, 'ground') }, { a: el(0, 'x'), b: el(1, 'y') }], causes: [{ main: el(1, 'ground'), clashes: [0] }, { clashes: [1] }] } as unknown as Parameters<typeof endsInOrder>[0]
  expect([0, 1].map((k) => endsInOrder(run, k).map((e) => e.g))).toEqual([['ground', 'w'], ['x', 'y']])
})
it('the others of the same decision are painted too, each one in the colour of its side, the nearest first', () => {
  const el = (d: number, g: string) => ({ d, g, n: g, c: 'IfcWall' }), at = (x: number) => [x, 0, 0]
  const run = { clashes: [{ a: el(0, 'w'), b: el(1, 'p1'), at: at(0) }, { a: el(1, 'p3'), b: el(0, 'w'), at: at(9) }, { a: el(0, 'w2'), b: el(1, 'p2'), at: at(2) }, { a: el(0, 'no'), b: el(1, 'no'), at: at(1) }], causes: [{ clashes: [0, 1, 2] }, { clashes: [3] }] } as unknown as Parameters<typeof restOf>[0]
  expect(restOf(run, 0)).toEqual([['w2'], ['p2', 'p3']])
  expect(restOf(run, 3)).toEqual([[], []])
})
