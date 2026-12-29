import { expect, it } from 'vitest'
import type { Issue } from '../issues/model'
import type { Project } from '../projects/model'
import { isOfModels, ofModels, readOf, streamsOfIssue, writeOf } from './pieces'

const has = new Map([['S', new Set(['p1', 'x'])], ['', new Set(['w1', 'x'])], ['M', null]].map(([k, v]) => [k, v && new Map([...(v as Set<string>)].map((g) => [g, {}]))] as [string, ReadonlyMap<string, unknown> | null]))
const issue = (elements: Issue['elements'], over: Partial<Issue> = {}): Issue => ({ elements, ...over }) as Issue, p = { deliveries: [] } as unknown as Project
it('each piece is of the model that has it; of two, of the one that was said, and of none is not a guess', () => {
  const x = ofModels(issue([{ g: 'p1' }, { g: 'w1' }, { g: 'x' }, { g: 'gone' }]), has)
  expect(x.by.map((m) => [m.stream, m.pieces.map((e) => e.g)])).toEqual([['S', ['p1']], ['', ['w1']]]); expect(x.twice).toEqual([{ streams: ['S', ''], pieces: [{ g: 'x' }] }]); expect(x.away.map((e) => e.g)).toEqual(['gone']); expect(x.sure).toBe(false)
  expect(ofModels(issue([{ g: 'x', m: '' }]), has)).toMatchObject({ by: [{ stream: '' }], twice: [] })
  // It was said, and that model does not have it any more: it is looked for again.
  expect(ofModels(issue([{ g: 'p1', m: 'M' }]), has).by.map((m) => m.stream)).toEqual(['S'])
})
it('of a list of models: with a piece in one of them, or said by hand, or made from it', () => {
  const of = (i: Issue): string[] => [...streamsOfIssue(i, p, has)]
  expect(of(issue([{ g: 'x' }]))).toEqual(['S', '']); expect(of(issue([], { models: ['M'] }))).toEqual(['M']); expect(of(issue([{ g: 'gone' }], { clash: { cause: 'c', pairs: ['A|a~S|b'] } }))).toEqual(['A', 'S']); expect(of(issue([]))).toEqual([])
  expect(isOfModels(new Set(['S']), new Set(['S', 'M']))).toBe(true); expect(readOf(writeOf(['', 'S~oB', 'a,b']))).toEqual(['', 'S~oB', 'a,b'])
})
