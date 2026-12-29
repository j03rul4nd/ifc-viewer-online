import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { ModelSnapshot, SnapElement } from '../types'
import { DICT } from '../../../components/compare/any/strings'
import { pairOf } from './chain'
import { reportDiff } from './report'

const el = (g: string, n: string, x: number, step: number): SnapElement => ({ expressId: step, globalId: g, ifcClass: 'IFCWALL', name: n, storey: 'P1', attributes: {}, psets: {}, geo: { h: `${g}${x}`, c: [x, 0, 0], s: [4, 0.2, 3], v: 2.4 } }) as unknown as SnapElement
const snap = (fileName: string, elements: SnapElement[]): ModelSnapshot => ({ id: fileName, fileName, schema: 'IFC4', elements, geometry: true, unit: 1 }) as unknown as ModelSnapshot
const many = Array.from({ length: 8 }, (_, i) => el(`same${i}`, `W${i}`, i * 5, 100 + i))

it('the report has the changes of the screen, neither one more nor one less, and where each is in its file', () => {
  const a = snap('a.ifc', [...many, el('gone', 'Trastero', 50, 1), el('moved', 'Pasillo', 60, 2)]), b = snap('b.ifc', [...many, el('moved', 'Pasillo', 60.2, 7), el('new', 'Baño', 70, 8)])
  const { model } = pairOf(a, b), d = reportDiff(a, b, model, { base: 'v1', head: 'v2' })
  expect(d.changes.map((c) => [c.kind, c.name]).sort()).toEqual(model.changes.map((c) => [c.kind, c.el.n]).sort())
  expect(d.changes.length).toBe(3)
  const of = (k: string) => d.changes.find((c) => c.kind === k)!
  expect([of('removed').baseExpressId, of('moved').headExpressId, of('added').headExpressId]).toEqual([1, 7, 8])
  expect([d.baseLabel, d.headLabel]).toEqual(['v1', 'v2'])
  expect(of('moved').summary).toEqual(model.changes.find((c) => c.kind === 'moved')!.summary)
})
it('a direction is said as in the rounds', () => {
  const round = readFileSync(join(__dirname, '../../../components/workspace/sections/round/clash/strings.ts'), 'utf8').split(/\r?\n/).filter((l) => /^(up|down)wards\|/.test(l))
  // Only these two: of the ones on the plan, the picture shows where to.
  expect(round).toHaveLength(2)
  for (const l of round) { const [en, ...rest] = l.split('|'); expect(DICT[en]).toEqual(rest) }
})
