// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Row } from '../../evidence/rows'
import { askSaid, keptOf, projectsIn } from './keep'
import { readFigure } from './place'

const row = (id: string, v: unknown, kind = 'figure'): Row => ({ id, projectId: '-', kind, said: [{ at: '2026-04-01T10:00:00.000Z', by: 'Ana', from: 'person', set: v }] }) as unknown as Row
const good = { name: 'Doors', ask: 'ask=issues.open.week&project=h&last=12w', pins: ['today'], gone: false }
describe('the graphs that are kept', () => {
  it('by name, without the ones taken off, the ones without a name and the ones nobody can read', () => {
    const l = keptOf([row('b', { ...good, name: 'Ten 10' }), row('c', { ...good, name: 'Ten 9' }), row('a', good), row('d', { ...good, gone: true }), row('e', { ...good, name: '' }), row('f', { ...good, ask: 'ask=nothing.at.all' }), row('g', { ...good, ask: '%%%' }), row('h', good, 'goal')], 'en')
    expect(l.map((k) => k.id)).toEqual(['a', 'c', 'b']); expect(l[0].pins).toEqual(['today']); expect(l[0].place.ask).toMatchObject({ of: 'issues', what: 'open', by: 'week', where: { project: ['h'] } })
  })
  it('one that a later program wrote, without pins, is of nobody', () => { expect(keptOf([row('a', { name: 'x', ask: good.ask })], 'en')[0].pins).toEqual([]) })
  it('what is kept is the question, with what is beside it, and not the point that was being read', () => {
    const p = readFigure('?ask=issues.open.week&project=h&last=12w&at=2026-03-30~all&with=hours.booked.week%3Fproject%3Ds'); expect(p.at).not.toBe(''); const said = askSaid(p); expect(said).not.toContain('at='); expect(readFigure(`?${said}`)).toEqual({ ...p, at: '' }); expect(projectsIn(p)).toEqual(['h', 's'])
  })
})
