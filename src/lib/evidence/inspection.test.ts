import { describe, expect, it } from 'vitest'
import { inspectionOf, type Looked, type Span } from './inspection'

const at = (m: number, off = 0): Span => ({ from: m, to: m, off })
const p = (id: string, visit: string, of: string | null, m: number | null, note = ''): Looked => ({ id, visit, of, note, at: m === null ? null : at(m) })
const PIERS: Record<string, Span> = { P1: at(30), P2: at(60), P3: at(90) }, span = (g: string): Span | null => PIERS[g] ?? null
const said = (l: ReturnType<typeof inspectionOf>): string[] => l.map((r) => `${r.of ?? '-'}@${r.at ? r.at.from : '?'}:${r.now.map((x) => x.id)}<${r.before.map((b) => `${b.visit}:${b.photos.map((x) => x.id)}${b.solved ? '!' : ''}`).join('+')}`)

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
  it('what was written of a thing stays until it is solved, however many visits go by without looking at it', () => {
    const l = [p('a', 'v1', 'P1', 30, 'crack'), p('b', 'v1', 'P3', 90), p('c', 'v2', 'P2', 60), p('d', 'v3', 'P2', 60)], v = ['v1', 'v2', 'v3', 'v4']
    // P3 had nothing written, and other things were looked at after it.
    expect(said(inspectionOf(l, 'v3', v, span))).toEqual(['P1@30:<v1:a', 'P2@60:d<v2:c']); expect(said(inspectionOf(l, 'v4', v, span))).toEqual(['P1@30:<v1:a', 'P2@60:<v3:d'])
  })
  it('a photo without a word does not close it, and the last word is the one beside it', () => {
    const l = [p('a', 'v1', 'P1', 30, 'crack'), p('b', 'v2', 'P1', 30), p('c', 'v3', 'P1', 30)]
    expect(said(inspectionOf(l, 'v3', ['v1', 'v2', 'v3'], span))).toEqual(['P1@30:c<v1:a'])
  })
  it('solved: it is still in the report where it was said, and not in the next one; written again, it is open again', () => {
    const v = ['v1', 'v2', 'v3', 'v4', 'v5'], l = [{ ...p('a', 'v1', 'P1', 30, 'crack'), settled: 2 }, p('b', 'v2', 'P2', 60), p('c', 'v3', 'P2', 60), p('d', 'v4', 'P2', 60, 'rust')], at = (x: typeof l, k: string) => inspectionOf(x, k, v, span)
    expect(at(l, 'v2').map((r) => [r.of, r.settled])).toEqual([['P1', undefined], ['P2', undefined]]); expect(at(l, 'v3').map((r) => [r.of, r.settled])).toEqual([['P1', ['a']], ['P2', undefined]]); expect(at(l, 'v4').map((r) => r.of)).toEqual(['P2'])
    expect(said(at([...l, p('e', 'v4', 'P1', 30, 'crack again')], 'v5'))).toEqual(['P1@30:<v4:e', 'P2@60:<v4:d'])
    expect(said(at([...l, p('e', 'v4', 'P1', 30)], 'v4'))).toEqual(['P1@30:e<v1:a!', 'P2@60:d<v3:c'])
  })
  it('two things written of the same piece: the second does not take the first away, and each one is solved by itself', () => {
    const v = ['v1', 'v2', 'v3', 'v4'], l = [p('a', 'v1', 'P1', 30, 'crack'), p('b', 'v2', 'P1', 30, 'graffiti'), p('c', 'v3', 'P1', 30)]
    expect(said(inspectionOf(l, 'v3', v, span))).toEqual(['P1@30:c<v2:b+v1:a']); expect(said(inspectionOf(l, 'v4', v, span))).toEqual(['P1@30:<v2:b+v1:a'])
    // The graffiti was cleaned: the crack stays. Of one visit, only what is still open.
    expect(said(inspectionOf(l.map((x) => (x.id === 'b' ? { ...x, settled: 2 } : x)), 'v4', v, span))).toEqual(['P1@30:<v1:a'])
    expect(said(inspectionOf([{ ...l[0], settled: 1 }, p('d', 'v1', 'P1', 30, 'rust')], 'v3', v, span))).toEqual(['P1@30:<v1:d'])
  })
  it('what is no damage is not brought to every report after it', () => {
    const v = ['v1', 'v2', 'v3'], l: Looked[] = [{ ...p('a', 'v1', 'P1', 30, 'as new'), level: 'none' }, p('b', 'v2', 'P2', 60)]
    expect(said(inspectionOf(l, 'v2', v, span))).toEqual(['P1@30:<v1:a', 'P2@60:b<']); expect(said(inspectionOf(l, 'v3', v, span))).toEqual(['P2@60:<v2:b'])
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
