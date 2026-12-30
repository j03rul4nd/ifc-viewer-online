import { beforeEach, expect, it } from 'vitest'
import type { Entry } from '../work/work-all'
import { counted, forget, leave, left, memory, setMemory } from './memory'

beforeEach(() => localStorage.clear())
const l = [{ created: '2026-12-01T10:00:00.000Z' }, { created: '2026-12-20T10:00:00.000Z' }] as Entry[]
it('nothing is counted when it is off, and from a day on when it was forgotten', () => {
  expect(counted(l)).toHaveLength(2); forget(new Date('2026-12-10T00:00:00Z')); expect(counted(l)).toEqual([l[1]]); setMemory({ ...memory(), off: true }); expect(counted(l)).toEqual([])
  setMemory({}); expect(localStorage).toHaveLength(0)
})
it('"not this time" is for this time only', () => { const x = { title: 'Minutes 3', projectId: 'p', every: 'week' as const }; leave(x, '2026-12-27'); expect(left({ ...x, title: 'minutes 4' }, '2026-12-28')).toBe(true); expect(left(x, '2027-01-01')).toBe(false); expect(left({ ...x, projectId: 'q' }, '2026-12-28')).toBe(false) })
it('what is broken is as nothing', () => { localStorage.setItem('ifc:workspace-suggest', '[1'); expect(memory()).toEqual({}) })
