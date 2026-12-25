import { beforeEach, describe, expect, it } from 'vitest'
import { addComment, asOf, mergeIssues, newIssue, patchIssue, readIssue, sameThing, type Issue } from './model'

const said = (id: string, at: string) => ({ id, at, by: 'Marta', what: 'done' as const, label: 'v3', deliveryId: 'd3' })
const issue = (): Issue => newIssue({ title: 'Muro sin tipo' }, 1, 'Joel', '2026-12-24T10:00:00.000Z')!

describe('what people answered', () => {
  it('is read back, and what is not an answer is left out', () => {
    const i = { ...issue(), said: [said('a', '1'), { id: 'b' }, null, { ...said('c', '2'), what: 'closed' }] }
    expect(readIssue(JSON.parse(JSON.stringify(i)))!.said).toEqual([said('a', '1')])
    expect('said' in readIssue(issue())!).toBe(false)
    expect('said' in readIssue({ ...issue(), said: 'x' })!).toBe(false)
  })
  it('two copies of an issue keep the answers of both, whichever changed last', () => {
    const i = issue(), here = { ...i, updated: '9', said: [said('b', '2')] }, there = { ...i, updated: '1', said: [said('a', '1'), said('b', '2')] }
    expect(mergeIssues([here], [there], () => 9)[0]).toMatchObject({ updated: '9', said: [{ id: 'a' }, { id: 'b' }] })
    expect('said' in mergeIssues([i], [i], () => 9)[0]).toBe(false)
  })
})

it('two issues that two people made about the same clash are found when their copies are joined', () => {
  const of = (n: number, o: Partial<Issue>): Issue => ({ guid: `g${n}`, n, projectId: 'p', status: 'open', elements: [], ...o }) as Issue
  const clash = (...pairs: string[]): Partial<Issue> => ({ clash: { cause: 'c', pairs } }), all = [of(1, clash('|A~S|B')), of(2, clash('|A~S|B', '|C~S|D')), of(3, clash('|X~S|Y')), of(4, { ...clash('|A~S|B'), projectId: 'other' }), of(5, { ...clash('|A~S|B'), status: 'closed' })]
  expect(sameThing(all, new Set(['g2', 'g3', 'g4', 'g5']))).toEqual([[1, 2]])
})

it('as it was before a moment: what came later has not happened, and one made later is not there', () => {
  const one = patchIssue(patchIssue({ ...issue(), assignee: 'Marta' }, { status: 'resolved' }, 'Joel', '2026-12-25T10:00:00.000Z'), { status: 'open' }, 'v4', '2026-12-28T10:00:00.000Z', 'round')
  expect([asOf(one, '2026-12-26T00:00:00.000Z')?.status, asOf(one, '2026-12-24T12:00:00.000Z')?.status, asOf(one, '2026-12-30T00:00:00.000Z')?.status, asOf(one, '2026-12-01T00:00:00.000Z')]).toEqual(['resolved', 'open', 'open', null])
})

describe('two copies of the same issue', () => {
  const at = (n: number): string => `2026-12-30T10:0${n}:00.000Z`, base = newIssue({ title: 'Pipe', due: '2026-12-30' }, 2, 'Ana', at(0))!
  const both = (a: Issue, b: Issue): void => { for (const x of [mergeIssues([a], [b], () => 9)[0], mergeIssues([b], [a], () => 9)[0]]) seen.push(x) }, seen: Issue[] = []
  beforeEach(() => { seen.length = 0 })

  it('a later comment does not undo the day and the priority of a colleague', () => {
    both(addComment(base, 'Mine, later', 'Ana', at(5)), addComment(patchIssue(base, { due: '2027-01-08', priority: 'high' }, 'Jorge', at(1)), 'His', 'Jorge', at(2)))
    for (const x of seen) { expect(x).toMatchObject({ due: '2027-01-08', priority: 'high', updated: at(5) }); expect(x.comments.map((c) => c.text)).toEqual(['His', 'Mine, later']) }
  })
  it('changed by both: the last one, and the history has both', () => {
    both(patchIssue(base, { due: '2027-01-15' }, 'Ana', at(3)), addComment(patchIssue(base, { due: '2027-01-08' }, 'Jorge', at(1)), 'x', 'Jorge', at(6)))
    for (const x of seen) { expect(x.due).toBe('2027-01-15'); expect(x.events.filter((e) => e.what === 'due').map((e) => e.to)).toEqual(['2027-01-08', '2027-01-15']) }
  })
  it('a day taken off stays off, and joined again nothing changes', () => {
    const his = patchIssue(base, { due: null }, 'Jorge', at(1)); both(addComment(base, 'Later', 'Ana', at(5)), his)
    for (const x of seen) { expect(x.due).toBeNull(); expect(mergeIssues([x], [his], () => 9)[0]).toEqual(x) }
  })
  it('the title and the text, that leave no line in the history', () => {
    both(addComment(patchIssue(base, { description: 'Hers' }, 'Ana', at(2)), 'Later', 'Ana', at(5)), patchIssue(patchIssue(base, { title: 'Pipe in the corridor' }, 'Jorge', at(3)), { description: 'His' }, 'Jorge', at(1)))
    for (const x of seen) expect(x).toMatchObject({ title: 'Pipe in the corridor', description: 'Hers' })
  })
})
