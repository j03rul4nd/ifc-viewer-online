import { describe, expect, it } from 'vitest'
import { addDelivery, createProject, type Project } from '../projects/model'
import { createWork, type WorkItem } from '../work/model'
import { answered, settled, unsettled } from './questions'

const start = (): Project => {
  let l = createProject([], { name: 'Casa', check: { kind: 'profile', id: 'quality' } }, '2026-12-24T00:00:00.000Z')[0]
  for (const stream of ['A', 'A~oB', 'P']) l = addDelivery(l, l[0].id, { fileName: 'x.ifc', size: 1, sha256: stream, score: 80, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: 'k', ...{ stream } }, null)[0]
  return l[0]
}
const p = start(), link = (n: number) => [{ type: 'options' as const, id: p.deliveries[n].id, parent: p.id, label: 'See' }]
const ask = (who: string[], n = 1, ask = true): WorkItem[] => createWork([], { title: 'Which one?', author: 'm1', assignees: who, projectId: p.id, links: link(n), ...(ask ? { ask: true } : {}) }, '2026-12-24T10:00:00.000Z')[0]
const name = (id: string): string => (id === 'm1' ? 'Clara' : id), said = { who: ' pau costa', text: 'B: light', name }

describe('a question about the options', () => {
  it('does not wait any more for who has answered, and ends with the last one', () => {
    const one = answered(ask(['Pau Costa', 'Marta']), p, 'A', said)[0]
    expect([one.state, one.assignees]).toEqual(['open', ['Marta']])
    expect(one.events.find((e) => e.what === 'comment')).toMatchObject({ who: 'Pau Costa', body: 'B: light' })
    const last = answered([one], p, 'A~oB', { ...said, who: 'Marta' })[0]
    expect([last.state, last.assignees]).toEqual(['done', ['Marta']])
    expect(answered(ask(['m1']), p, 'A', { ...said, who: 'Clara' })[0].state).toBe('done')
  })
  it('leaves alone the ones of others, of another discipline, and what is not a question', () => {
    for (const l of [ask(['Marta']), ask(['Pau Costa'], 2), ask(['Pau Costa'], 1, false)]) expect(answered(l, p, 'A', said)).toBe(l)
    const task = ask(['Pau Costa'], 1, false); expect(settled(task, p, 'A', { by: 'Clara', text: 'x', at: '2026-12-25T10:00:00.000Z' })).toBe(task)
  })
  it('ends when it is decided, and waits again if the decision is taken back', () => {
    const at = '2026-12-25T10:00:00.000Z', done = settled(ask(['Pau Costa', 'Marta']), p, 'A', { by: 'Clara', text: 'B was chosen', at })
    expect([done[0].state, done[0].assignees]).toEqual(['done', ['Pau Costa', 'Marta']])
    expect(unsettled(done, p, 'A', { by: 'Clara', at })[0].state).toBe('open')
    // One that somebody ended by hand is not opened.
    expect(unsettled(done, p, 'A', { by: 'Clara', at: '2026-12-25T11:00:00.000Z' })).toBe(done)
    // A colleague with the clock ahead wrote in it before: the decision is noted after that, and it is still known by its moment.
    const late = settled(ask(['Pau Costa']).map((i) => ({ ...i, updated: '2026-12-25T23:00:00.000Z' })), p, 'A', { by: 'Clara', text: 'A2', at }); expect(late[0].events[late[0].events.length - 1].at > at).toBe(true); expect(unsettled(late, p, 'A', { by: 'Clara', at })[0].state).toBe('open')
  })
})
