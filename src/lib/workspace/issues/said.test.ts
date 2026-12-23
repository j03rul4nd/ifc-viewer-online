import { describe, expect, it } from 'vitest'
import { mergeIssues, newIssue, readIssue, type Issue } from './model'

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
