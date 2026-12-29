import { describe, expect, it } from 'vitest'
import type { Project } from '../../../../lib/workspace/projects/model'
import { comingOf, leftOf } from './cut'
import { createSession, type Line } from './session'

const line = (o: Partial<Line>): Line => ({ id: 1, name: 'a.ifc', at: 1000, pct: 0, state: 'waiting', ...o })
describe('the browser closed half way', () => {
  it('what is on the way is what has not ended; a version made again has its place already', () => {
    expect(comingOf([line({}), line({ name: 'b.ifc', state: 'working' }), line({ name: 'c.ifc', state: 'done' }), line({ name: 'd.ifc', state: 'failed' }), line({ name: 'e.ifc', make: 'd1' })]).map((x) => x.name)).toEqual(['a.ifc', 'b.ifc'])
  })
  it('one that is the same file as a version, waiting to be read about, is not on the way', () => {
    const asking = (kind: string): Line => line({ state: 'asking', opened: { proposal: { kind } } as unknown as Line['opened'] })
    expect([comingOf([asking('twin')]).length, comingOf([asking('ask')]).length]).toEqual([0, 1])
  })
  it('one that is a version already is not lost; an older version with the same name is not it', () => {
    const at = Date.parse('2026-12-24T10:00:00Z'), p = { id: 'p', deliveries: [{ id: 'd1', fileName: 'a.ifc', at: '2026-12-24T10:00:00.000Z' }, { id: 'd0', fileName: 'b.ifc', at: '2026-12-01T10:00:00.000Z' }] } as unknown as Project
    expect(leftOf([{ name: 'a.ifc', at }, { name: 'b.ifc', at }], [p])).toEqual({ lost: [{ name: 'b.ifc', at }], saved: [{ projectId: 'p', deliveryId: 'd1', kept: true }] })
  })
  it('it is said in its line, until somebody closes it', () => {
    const s = createSession(async () => { throw new Error() })
    s.lost([{ name: 'b.ifc', at: 5 }]); expect(s.get()[0]).toMatchObject({ name: 'b.ifc', state: 'failed', trouble: 'closed' })
    // Loaded again before it is read, it is still there to say.
    expect(comingOf(s.get())).toEqual([{ name: 'b.ifc', at: 5 }])
    s.close(s.get()[0].id); expect(s.get()).toEqual([])
  })
})
