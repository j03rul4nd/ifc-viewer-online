import { expect, it } from 'vitest'
import { ME, type Entry } from '../../../../lib/workspace/work/work-all'
import { ofTheWeek } from './ThisWeek'

const e = (key: string, due: string, who: string[] = [], col = 'todo'): Entry => ({ key, due, who, col }) as unknown as Entry
it('today and the six days after, the nearest first and mine first of one day; what is late, done or without a day is not here', () => {
  const l = [e('later', '2027-01-03'), e('last', '2027-01-02'), e('late', '2026-12-26'), e('done', '2026-12-28', [], 'done'), e('none', ''), e('Ana', '2026-12-29', ['Ana']), e('mine', '2026-12-29', ['Ana', ME]), e('today', '2026-12-27')]
  expect(ofTheWeek(l, '2026-12-27').map((x) => x.key)).toEqual(['today', 'mine', 'Ana', 'last'])
})
