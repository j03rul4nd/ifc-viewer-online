import { describe, it, expect } from 'vitest'
import { runClashTests, broadPhase, elementBoxes, findDuplicates, buildBoxTree, queryBoxTree } from './engine'
import { clashKey, defaultMatrix, reconcile, type ClashElement, type ClashResult } from './model'
import {
  applyIgnore, groupIssues, gridCell, ignoreReason, issueStatus, pairTolerance, pairClearance, previewSlice,
  shortId, stableUuid, DUPLICATE_TEST, FREE_PREVIEW_ISSUES,
} from './quality'
import { sectionBoxCuts } from './frame'
import { clashesToBcfTopics } from './export'

function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Float32Array {
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6], [1, 2, 6], [1, 6, 5], [0, 4, 7], [0, 7, 3]]
  return Float32Array.from(f.flatMap((t) => t.flatMap((i) => v[i])))
}
function soup(items: Float32Array[]) {
  const offsets = [0]
  let n = 0
  for (const it of items) { n += it.length; offsets.push(n) }
  const positions = new Float32Array(n)
  let o = 0
  for (const it of items) { positions.set(it, o); o += it.length }
  return { positions, offsets: Uint32Array.from(offsets) }
}
const el = (index: number, over: Partial<ClashElement> = {}): ClashElement => ({
  index, modelId: 'm', fileName: 'f.ifc', discipline: 'A', localId: index, category: 'IFCWALL', storey: 'L1', system: '—', guid: `g${index}`, ...over,
})
const res = (a: ClashElement, b: ClashElement, point: [number, number, number], test = 't1', over: Partial<ClashResult> = {}): ClashResult => ({
  key: clashKey(test, a, b), test, kind: 'hard', a, b, distance: 0, depth: 0.05, point, ...over,
})

describe('broad phase (box tree)', () => {
  it('finds exactly the overlapping pairs against brute force', () => {
    const items: Float32Array[] = []
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 300; i++) { const x = rnd() * 50, y = rnd() * 10, z = rnd() * 50; items.push(box(x, y, z, x + rnd() * 3, y + rnd() * 3, z + rnd() * 3)) }
    const { positions, offsets } = soup(items)
    const boxes = elementBoxes(positions, offsets)
    const A = [...Array(150).keys()], B = [...Array(150).keys()].map((i) => i + 150)
    const got = new Set(broadPhase(boxes, A, B, 0.05).map(([a, b]) => `${a}-${b}`))
    const want = new Set<string>()
    for (const a of A) for (const b of B) {
      let ok = true
      for (let k = 0; k < 3; k++) if (boxes[a * 6 + k] > boxes[b * 6 + 3 + k] + 0.05 || boxes[b * 6 + k] > boxes[a * 6 + 3 + k] + 0.05) ok = false
      if (ok) want.add(`${a}-${b}`)
    }
    expect(got).toEqual(want)
  })
  it('all against all reports each pair once', () => {
    const { positions, offsets } = soup([box(0, 0, 0, 1, 1, 1), box(0.5, 0, 0, 1.5, 1, 1), box(5, 5, 5, 6, 6, 6)])
    const boxes = elementBoxes(positions, offsets)
    expect(broadPhase(boxes, [0, 1, 2], [0, 1, 2], 0)).toHaveLength(1)
  })
  it('an empty tree answers nothing', () => {
    const boxes = new Float32Array([0, 0, 0, 1, 1, 1])
    const out: number[] = []
    queryBoxTree(buildBoxTree(boxes, []), boxes, 0, 0, out)
    expect(out).toEqual([])
  })
})

describe('narrow phase on triangles', () => {
  it('a duct through a beam is a hard clash with depth; a 3 mm brush under 10 mm tolerance is not', () => {
    const { positions, offsets } = soup([
      box(0, 0, 0, 4, 0.4, 0.2), // beam
      box(1, -1, 0.05, 1.3, 1, 0.15), // duct through it
      box(3, 0.4 - 0.003, 0, 3.2, 0.6, 0.2), // brushing the top by 3 mm
    ])
    const out = runClashTests({ positions, offsets, modelIndex: [0, 1, 1], tests: [{ id: 't', kind: 'hard', tolerance: 0.01, a: [0], b: [1, 2] }] })
    expect(out.map((c) => c.b)).toEqual([1])
    expect(out[0].depth).toBeGreaterThan(0.05)
  })
  it('clearance reports the gap below the requirement only', () => {
    const { positions, offsets } = soup([box(0, 0, 0, 1, 1, 1), box(1.03, 0, 0, 2, 1, 1), box(1.2, 0, 0, 2, 1, 1)])
    const out = runClashTests({ positions, offsets, modelIndex: [0, 1, 1], tests: [{ id: 'c', kind: 'clearance', tolerance: 0.05, a: [0], b: [1, 2] }] })
    expect(out).toHaveLength(1)
    expect(out[0].distance).toBeCloseTo(0.03, 3)
  })
  it('same assembly is never tested', () => {
    const { positions, offsets } = soup([box(0, 0, 0, 1, 1, 1), box(0.5, 0, 0, 1.5, 1, 1)])
    const out = runClashTests({ positions, offsets, modelIndex: [0, 1], group: [3, 3], tests: [{ id: 't', kind: 'hard', tolerance: 0, a: [0], b: [1] }] })
    expect(out).toEqual([])
  })
  it('flags duplicate elements of one class', () => {
    const { positions, offsets } = soup([box(0, 0, 0, 1, 3, 0.2), box(0.002, 0, 0, 1.002, 3, 0.2), box(0, 0, 0, 1, 3, 0.2), box(4, 0, 0, 5, 3, 0.2)])
    const boxes = elementBoxes(positions, offsets)
    expect(findDuplicates(boxes, offsets, [0, 0, 1, 0], [0, 1, 2, 3])).toEqual([[0, 1]])
    const out = runClashTests({ positions, offsets, modelIndex: [0, 0, 0, 0], classIndex: [0, 0, 1, 0], duplicates: [0, 1, 2, 3], tests: [] })
    expect(out.map((c) => [c.test, c.a, c.b])).toEqual([[DUPLICATE_TEST, 0, 1]])
  })
})

describe('tolerances per discipline pair', () => {
  it('are order free and fall back to 10 mm', () => {
    expect(pairTolerance('S', 'M')).toBe(pairTolerance('M', 'S'))
    expect(pairTolerance('X', 'Y')).toBe(0.01)
    expect(pairClearance('A', 'S')).toBeNull()
  })
  it('the default matrix uses them and adds soft clashes', () => {
    const m = defaultMatrix(['A', 'S', 'M'])
    expect(m.tests.find((t) => t.name === 'M × S')!.tolerance).toBe(0.005)
    expect(m.tests.some((t) => t.kind === 'clearance' && t.tolerance === 0.05)).toBe(true)
  })
})

describe('ignore rules', () => {
  it('drops openings, insulation on a host and one system against itself', () => {
    const wall = el(1), opening = el(2, { category: 'IFCOPENINGELEMENT' })
    const pipe = el(3, { category: 'IFCPIPESEGMENT', system: 'CW-01', discipline: 'P' }), fitting = el(4, { category: 'IFCPIPEFITTING', system: 'CW-01', discipline: 'P' })
    const lagging = el(5, { category: 'IFCCOVERING', name: 'Pipe insulation 25' })
    expect(ignoreReason(res(wall, opening, [0, 0, 0]))).toBe('opening')
    expect(ignoreReason(res(pipe, fitting, [0, 0, 0]))).toBe('same_system')
    expect(ignoreReason(res(pipe, lagging, [0, 0, 0]))).toBe('insulation')
    expect(ignoreReason(res(wall, pipe, [0, 0, 0]))).toBeNull()
    const { kept, ignored } = applyIgnore([res(wall, opening, [0, 0, 0]), res(wall, pipe, [0, 0, 0])])
    expect(kept).toHaveLength(1)
    expect(ignored.opening).toBe(1)
  })
  it('two coverings clashing are kept', () => {
    expect(ignoreReason(res(el(1, { category: 'IFCCOVERING' }), el(2, { category: 'IFCCOVERING' }), [0, 0, 0]))).toBeNull()
  })
})

describe('issues', () => {
  it('one duct through a row of beams a hand apart is one issue; a far clash is another', () => {
    const duct = el(10, { category: 'IFCDUCTSEGMENT', name: 'Duct 400' })
    const beams = [1, 2, 3].map((i) => el(i, { category: 'IFCBEAM' }))
    const list = [
      res(duct, beams[0], [0, 3, 0]), res(duct, beams[1], [1.2, 3, 0]), res(duct, beams[2], [2.4, 3, 0]),
      res(el(20), el(21), [40, 0, 40]),
    ]
    const issues = groupIssues(list)
    expect(issues.map((i) => i.clashes.length)).toEqual([3, 1])
    expect(issues[0].lead.localId).toBe(10)
  })
  it('the same pair from two tests is one issue', () => {
    const a = el(1), b = el(2)
    const issues = groupIssues([res(a, b, [0, 0, 0], 't1'), res(a, b, [9, 0, 0], 't2')])
    expect(issues).toHaveLength(1)
  })
  it('issue ids survive a rerun with new order and new local ids', () => {
    const a = el(1), b = el(2), c = el(3)
    const run1 = groupIssues([res(a, b, [0, 0, 0]), res(c, a, [0.5, 0, 0])]).map((i) => i.id)
    const a2 = el(101, { guid: 'g1' }), b2 = el(102, { guid: 'g2' }), c2 = el(103, { guid: 'g3' })
    const run2 = groupIssues([res(c2, a2, [0.5, 0, 0]), res(b2, a2, [0, 0, 0])]).map((i) => i.id)
    expect(run2).toEqual(run1)
  })
  it('issue status is the most urgent member', () => {
    const [i] = groupIssues([res(el(1), el(2), [0, 0, 0]), res(el(1), el(3), [0.2, 0, 0])])
    const recs = { [i.clashes[0].key]: { status: 'approved' as const, firstSeen: '', lastSeen: '' }, [i.clashes[1].key]: { status: 'active' as const, firstSeen: '', lastSeen: '' } }
    expect(issueStatus(i, recs)).toBe('active')
  })
  it('grid cells read like drawing grids', () => {
    expect(gridCell([0.5, 0, -0.5], 8)).toBe('A1')
    expect(gridCell([17, 0, -9], 8)).toBe('C2')
  })
})

describe('stable ids and decisions across versions', () => {
  it('short ids and BCF guids depend only on the GlobalId pair', () => {
    const k1 = clashKey('t1', el(1), el(2)), k2 = clashKey('t1', el(2, { localId: 99 }), el(1, { localId: 77 }))
    expect(shortId(k1)).toBe(shortId(k2))
    expect(shortId(k1)).toMatch(/^C-[0-9A-F]{6}$/)
    expect(stableUuid(k1)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    const r = res(el(1), el(2), [0, 0, 0])
    expect(clashesToBcfTopics([r], {}, (x) => x)[0].guid).toBe(clashesToBcfTopics([r], {}, (x) => x)[0].guid)
  })
  it('an approved clash stays approved on the next model version; a fixed one resolves', () => {
    const r1 = res(el(1), el(2), [0, 0, 0]), r2 = res(el(1), el(3), [5, 0, 0])
    const v1 = reconcile({}, [r1, r2], new Set(['t1']), '2026-01-01')
    v1[r1.key] = { ...v1[r1.key], status: 'approved', note: 'accepted by MEP' }
    const r1b = res(el(11, { guid: 'g1' }), el(12, { guid: 'g2' }), [0, 0, 0])
    const v2 = reconcile(v1, [r1b], new Set(['t1']), '2026-01-02')
    expect(v2[r1b.key].status).toBe('approved')
    expect(v2[r1b.key].note).toBe('accepted by MEP')
    expect(v2[r2.key].status).toBe('resolved')
  })
})

describe('section box and preview', () => {
  it('six inward cuts around the pair, padded', () => {
    const cuts = sectionBoxCuts({ min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 2, z: 3 } }, 0.5)
    expect(cuts).toHaveLength(6)
    expect(cuts[0]).toEqual({ point: { x: -0.5, y: 0, z: 0 }, normal: { x: 1, y: 0, z: 0 } })
    expect(cuts[5]).toEqual({ point: { x: 0, y: 0, z: 3.5 }, normal: { x: 0, y: 0, z: -1 } })
  })
  it('free preview keeps the first issues and the real total', () => {
    const items = [...Array(57).keys()]
    expect(previewSlice(items, false)).toEqual({ shown: items.slice(0, FREE_PREVIEW_ISSUES), hidden: 37 })
    expect(previewSlice(items, true).hidden).toBe(0)
  })
})
