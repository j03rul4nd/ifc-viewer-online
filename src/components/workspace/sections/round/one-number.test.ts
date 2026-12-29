import { describe, expect, it } from 'vitest'
import type { ApiColleague } from '../../../../lib/cloud/together-api'
import type { Entry } from '../../../../lib/workspace/work/work-all'
import { openOf } from '../../together/LeftOpen'
import type { Told } from './asks'
import type { VersionRead } from './reads'
import { askedOf } from './ToDecide'

const told = (id: string, text: string, of: string[]): Told => ({ id, text, parts: [], error: true, of })
const v = (d: string, label: string, l: Told[]): VersionRead => ({ project: { id: 'casa', deliveries: [{ id: 'a1', label: 'Architecture v1' }, { id: 'a2', label: 'Architecture v2' }, { id: 'f1', label: 'Plumbing v1' }] }, d: { id: d, label }, left: l.map((x) => ({ id: x.id, about: 'cause' })), told: l } as unknown as VersionRead)
describe('one thing with one number', () => {
  // Plumbing was crossed with Architecture v1, and then Architecture v2 came and was crossed with it.
  const read = [v('f1', 'v1', [told('c', 'cross 3 times', ['a1', 'f1']), told('only', 'cross 5 times', ['a1', 'f1'])]), v('a2', 'v2', [told('c', 'cross 2 times', ['a2', 'f1'])])], { rows, pins } = askedOf(read, (d) => d.label)
  it('a clash measured with an old version says what the ones of now give, in both models and in the picture', () => { expect([...rows.values()].map((l) => l.find((x) => x.id === 'c')!.label)).toEqual(['cross 2 times', 'cross 2 times']); expect(pins.find((x) => x.id === 'c')!.label).toBe('cross 2 times') })
  it('one that only the old one gives says of which version it is', () => { expect(rows.get('f1')!.map((x) => x.label)).toContain('cross 5 times · Architecture v1') })
  it('what a person has open is the same in the page of the team and when they are taken out: also what is only on this computer', () => {
    const e = (projectId: string, o: object = {}): Entry => ({ key: projectId, title: 'x', projectId, who: ['Quim'], col: 'todo', kind: 'task', labels: [], text: 'x', due: '2026-12-30', of: { work: {} }, ...o } as unknown as Entry), quim: ApiColleague = { id: 'q', name: 'Quim' }
    expect(openOf([e('casa'), e('only-here'), e('done', { col: 'done' }), e('put aside', { aside: { why: 'x' } })], quim, [quim]).map((x) => x.projectId)).toEqual(['casa', 'only-here'])
  })
})
