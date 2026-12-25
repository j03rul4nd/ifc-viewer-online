import { describe, expect, it } from 'vitest'
import { inspectionOf, type Looked, type Span } from './inspection'

const at = (m: number, off = 0): Span => ({ from: m, to: m, off })
const p = (id: string, visit: string, of: string | null, m: number | null, note = ''): Looked => ({ id, visit, of, note, at: m === null ? null : at(m) })
const PIERS: Record<string, Span> = { P1: at(30), P2: at(60), P3: at(90) }, span = (g: string): Span | null => PIERS[g] ?? null
const said = (l: ReturnType<typeof inspectionOf>): string[] => l.map((r) => `${r.of ?? '-'}@${r.at ? r.at.from : '?'}:${r.now.map((x) => x.id)}<${r.before ? `${r.before.visit}:${r.before.photos.map((x) => x.id)}` : ''}`)

describe('the table of an inspection', () => {
  it('goes along the axis, each thing with what was seen the last time', () => {
    const l = [p('a', 'v1', 'P2', 61), p('b', 'v1', 'P1', 29), p('c', 'v2', 'P2', 58), p('d', 'v2', 'P1', 33), p('e', 'v2', 'P1', 31)]
    expect(said(inspectionOf(l, 'v2', ['v1', 'v2'], span))).toEqual(['P1@30:d,e<v1:b', 'P2@60:c<v1:a'])
    // The first one has nothing before, and does not know of what came after.
    expect(said(inspectionOf(l, 'v1', ['v1', 'v2'], span))).toEqual(['P1@30:b<', 'P2@60:a<'])
  })
  it('what was looked at the last time and not now is said, and what nobody has looked at since long ago is found', () => {
    const l = [p('a', 'v1', 'P3', 90), p('b', 'v2', 'P1', 30), p('c', 'v2', 'P2', 60), p('d', 'v3', 'P1', 30), p('e', 'v3', 'P3', 90)]
    expect(said(inspectionOf(l, 'v3', ['v1', 'v2', 'v3'], span))).toEqual(['P1@30:d<v2:b', 'P2@60:<v2:c', 'P3@90:e<v1:a'])
  })
  it('a photo of which nobody said what it shows goes by its place, and is of nothing', () => {
    const l = [p('a', 'v1', null, 40), p('b', 'v2', null, 44), p('c', 'v2', null, 41), p('d', 'v2', null, 47), p('e', 'v2', null, null)]
    expect(said(inspectionOf(l, 'v2', ['v1', 'v2'], span))).toEqual(['-@41:c,b<', '-@47:d<', '-@?:e<'])
  })
  it('one that is not in the models of today keeps its row, where its photos were taken', () => {
    expect(said(inspectionOf([p('a', 'v1', 'OLD', 12), p('b', 'v2', 'OLD', null)], 'v2', ['v1', 'v2'], span))).toEqual(['OLD@12:b<v1:a'])
    expect(said(inspectionOf([p('a', 'v1', 'OLD', 12)], 'v1', ['v1'], span))).toEqual(['OLD@12:a<'])
  })
  it('a visit that is not there has no table', () => expect(inspectionOf([p('a', 'v1', 'P1', 30)], 'x', ['v1'], span)).toEqual([]))
})
