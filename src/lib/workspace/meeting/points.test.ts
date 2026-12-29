// The agenda that should come out, written before looking at what does
// (docs/MEETING_AND_CLIENT.md, A).
import { beforeEach, describe, expect, it } from 'vitest'
import type { Issue } from '../issues/model'
import type { Handover } from '../work/extra'
import type { Entry } from '../work/work-all'
import { agendaOf, moved, type Crossing } from './points'

const today = '2026-12-27'
let n = 0
const one = (title: string, e: Partial<Entry> = {}): Entry => ({ key: `t-${++n}`, kind: 'task', n, title, who: ['Ana'], by: 'm1', col: 'todo', due: '', start: '', hours: 0, projectId: 'p', project: 'House', labels: [], high: false, after: [], rank: 0, created: `2026-12-01T10:00:00.${String(n).padStart(3, '0')}Z`, updated: '', ended: '', talk: 0, of: { work: {} as never }, ...e })
const issue = (title: string, i: Partial<Issue>, e: Partial<Entry> = {}): Entry => { const who = e.who ?? ['Marta']; return one(title, { kind: 'problem', who, ...e, of: { issue: { guid: title, n, status: 'open', assignee: who[0] ?? '', comments: [], events: [], said: [], ...i } as unknown as Issue } }) }
const said = (what: 'done' | 'question' | 'not-mine', by = 'Marta') => ({ id: `s-${what}`, at: '2026-12-20T10:00:00.000Z', by, what, label: 'v1', deliveryId: 'd' })
const sent = (title: string, state: Handover['state'], e: Partial<Entry> = {}): Entry => one(title, { kind: 'delivery', col: state === 'ready' ? 'review' : state === 'accepted' ? 'done' : 'doing', ...e, of: { delivery: {} as never, project: {} as never, handover: { state } as Handover } })
const cross = (key: string, size: number, severity: Crossing['severity'] = 'warning'): Crossing => ({ key, deliveryId: 'd', title: `Cross ${key}`, size, severity })
const see = (a: ReturnType<typeof agendaOf>): string[] => a.points.map((p) => `${p.why}: ${'entry' in p.of ? p.of.entry.title : 'crossing' in p.of ? p.of.crossing.title : 'option' in p.of ? p.of.option.title : p.of.line}`)
beforeEach(() => { n = 0 })

describe('what goes to the meeting', () => {
  it('what needs several people, then what has waited, then what is serious and of nobody', () => {
    const walls = one('Build the wall', { who: ['Pau'] }), entries = [
      one('Paint'), one('Order glass', { due: '2026-12-20' }), one('Crane', { high: true, who: [] }), one('Doors', { high: true }),
      walls, one('Plaster', { after: ['t-1'] }), one('Whose', { after: ['t-2'] }),
      issue('Hole', { said: [said('not-mine')] }), issue('Slab', { said: [said('question')] }), issue('Beam', { said: [said('done')] }), issue('Stair', { status: 'closed' }, { col: 'done', ended: '2026-12-21T10:00:00.000Z' }), issue('Roof', { status: 'closed' }, { col: 'done', ended: '2026-12-21T10:00:00.000Z' }),
      sent('v3', 'returned'), sent('v2', 'ready'), sent('v1', 'accepted'), one('Which tile', { kind: 'question' }),
    ]
    const a = agendaOf({ entries, crossings: [cross('a', 3), cross('b', 9), cross('c', 1, 'error')], options: [{ stream: 'S~oA', title: 'Option A' }], still: new Set(['t-11']), today })
    expect(new Set(see(a))).toEqual(new Set(['clash: Cross c', 'clash: Cross b', 'clash: Cross a', 'option: Option A', 'asks: Which tile', 'back: v3', 'still: Stair', 'asks: Slab', 'not-mine: Hole', 'waits: Plaster', 'late: Order glass', 'serious: Crane']))
    expect(see(a)[0]).toBe('clash: Cross c'); expect(see(a).slice(-2)).toEqual(['late: Order glass', 'serious: Crane'])
    // Paint, Doors, the wall, "Whose" (it waits for the same person), Beam (one looks at it) and v2 (one looks at it).
    expect(a.alone).toBe(6)
  })
  it('what was answered, or passed on, is not asked again', () => {
    const answered = issue('Slab', { said: [said('question')], comments: [{ guid: 'c', at: '2026-12-21', by: 'Ana', text: 'Yes', re: 's-question' }] as Issue['comments'] }), passed = issue('Hole', { said: [said('not-mine')] }, { who: ['Luis'] })
    const a = agendaOf({ entries: [answered, passed], today }); expect(a.points).toEqual([]); expect(a.alone).toBe(2)
  })
  it('the same cause seen from its two models is one point', () => { expect(agendaOf({ entries: [], crossings: [cross('a', 3), { ...cross('a', 3), deliveryId: 'other' }], today }).points).toHaveLength(1) })
  it('nothing to decide is nothing', () => { expect(agendaOf({ entries: [one('Paint')], today })).toEqual({ points: [], alone: 1, off: [] }) })
})

describe('what a person does to it', () => {
  it('takes one off, puts one first and adds two; made again, all of it stays, and what is new comes after', () => {
    const entries = [one('Paint'), one('Glass', { due: '2026-12-20' }), one('Iron', { due: '2026-12-22' }), one('Crane', { high: true, who: [] })]
    const touch = { off: ['t-3'], added: ['t-1', 'gone'], lines: [{ key: 'l-1', text: 'Holidays' }], first: ['t-4', 't-1'] }
    const a = agendaOf({ entries, today, touch }); expect(see(a)).toEqual(['serious: Crane', 'added: Paint', 'late: Glass', 'added: Holidays']); expect(a.off.map((p) => p.key)).toEqual(['t-3']); expect(a.alone).toBe(0)
    expect(see(agendaOf({ entries: [...entries, one('Sand', { due: '2026-12-01' })], today, touch }))).toEqual(['serious: Crane', 'added: Paint', 'late: Sand', 'late: Glass', 'added: Holidays'])
  })
  it('one place up or down, and never out of the list', () => {
    const { points } = agendaOf({ entries: [], crossings: [cross('a', 3), cross('b', 2)], today }); expect(moved(points, 'x:b', -1)).toEqual(['x:b', 'x:a']); expect(moved(points, 'x:a', -1)).toEqual(['x:a', 'x:b']); expect(moved(points, 'no', 1)).toEqual(['x:a', 'x:b'])
  })
})
