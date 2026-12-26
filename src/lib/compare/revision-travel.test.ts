// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { diffRevisions } from './revision-diff'
import type { GeoFingerprint, ModelSnapshot, SnapElement } from './types'

// A wall of 4.8 m: its drawing starts at an end in one version and at the middle in the next.
const wall = (geo: Partial<GeoFingerprint>): ModelSnapshot => ({
  id: 'x', fileName: 'x.ifc', schema: 'IFC4', projectGid: 'p', capturedAt: 0, sourceBytes: 1, geometry: true, unreadable: 0,
  elements: [{ expressId: 1, globalId: 'W', ifcClass: 'IFCWALL', name: 'W', attributes: { Name: 'W' }, psets: {}, materials: [], storey: 'L1', geo: { h: 'a', c: [0, 0, 0], s: [4.8, 0.6, 0.2], v: 0.576, m: [0, 0, 0], w: [2.4, 0.3, 0.1], x: [1, 0, 0], ...geo } } as SnapElement],
})
const moved = (a: Partial<GeoFingerprint>, b: Partial<GeoFingerprint>, inside = true): unknown[] => { const d = diffRevisions([wall(a)], [wall(b)], { inside }); return d.changes.map((c) => [c.kind, c.summary.params]) }

describe('how far a piece went is measured on the piece', () => {
  it('drawn from its middle instead of from its end: it has not moved', () => {
    expect(moved({}, { h: 'b', c: [2.4, 0, 0.1] })).toEqual([])
    // The viewer that everybody has says what it said.
    expect(moved({}, { h: 'b', c: [2.4, 0, 0.1] }, false)).toEqual([['moved', { mm: 2402, dir: expect.any(String) }]])
  })
  it('drawn from another place and moved as well: only what it moved', () => { expect(moved({}, { h: 'b', c: [2.6, 0, 0.1], m: [0.2, 0, 0] })).toEqual([['moved', { mm: 200, dir: 'E' }]]) })
  it('turned round its middle: it turns, and its middle goes nowhere', () => {
    const d = diffRevisions([wall({})], [wall({ h: 'b', c: [2.5, 0, 2.5], x: [0, 0, 1], s: [0.2, 0.6, 4.8], m: [2.3, 0, -2.3], w: [0.1, 0.3, 2.4] })], { inside: true }).changes[0]
    expect([d.kind, Math.round((d.delta!.moveDistance ?? 0) * 1000), Math.abs(d.delta!.rotationDeg!)]).toEqual(['moved', 0, 90])
  })
  it('a square post drawn with its axes turned has not turned, and half a turn is said', () => {
    const post = { s: [0.4, 3, 0.4] as [number, number, number], v: 0.48, w: [0.2, 1.5, 0.2] as [number, number, number] }
    expect(moved(post, { ...post, h: 'b', c: [0.4, 0, 0], x: [0, 0, 1] })).toEqual([]); expect(moved(post, { ...post, h: 'b', c: [0.4, 0, 0.4], x: [-1, 0, 0] })).toEqual([['moved', expect.objectContaining({ mm: 0 })]])
  })
  it('without a box, as before', () => { expect(moved({ m: undefined, w: undefined }, { h: 'b', c: [0.3, 0, 0], m: undefined, w: undefined })).toEqual([['moved', { mm: 300, dir: 'E' }]]) })
})

describe('the holes of a wall written again with another identifier', () => {
  const model = (gid: string, holes: Array<[string, string]>): ModelSnapshot => {
    const w = wall({}); w.elements[0].globalId = gid
    return { ...w, elements: [...w.elements, ...holes.map(([g, n], i) => ({ ...w.elements[0], expressId: 10 + i, globalId: g, ifcClass: 'IFCOPENINGELEMENT', name: n, attributes: { Name: n }, geo: null, storey: null, partOf: [{ relation: 'IFCRELVOIDSELEMENT', parentExpressId: 1, parentClass: 'IFCWALL' }] }) as unknown as SnapElement)] }
  }
  const said = (a: ModelSnapshot, b: ModelSnapshot, openings = true): string[] => diffRevisions([a], [b], { inside: true, openings }).changes.map((c) => `${c.kind} ${c.name}`).sort()
  it('as many and with the same names, they are the ones it had', () => {
    expect(said(model('W', [['h1', 'Bath'], ['h2', 'Door']]), model('W2', [['k2', 'Door'], ['k1', 'Bath']]))).toEqual([])
    expect(said(model('W', [['h1', 'Bath']]), model('W', [['k1', 'Bath']]))).toEqual([])
  })
  it('one more, one less or another name is said', () => {
    expect(said(model('W', [['h1', 'Bath']]), model('W2', [['k1', 'Bath'], ['k2', 'Door']])).length).toBeGreaterThan(0)
    expect(said(model('W', [['h1', 'Bath']]), model('W2', [['k1', 'Door']])).length).toBeGreaterThan(0)
  })
})
