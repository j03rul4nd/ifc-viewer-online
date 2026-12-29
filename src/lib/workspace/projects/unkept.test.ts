import { expect, it } from 'vitest'
import { mergeIssues, newIssue, patchIssue, type Issue } from '../issues/model'
import { createWork, patchWork } from '../work/model'
import { issuesAside, workAside } from './unkept'
import { mergeWork } from './written'

const at = (d: number): string => `2026-12-${d}T10:00:00.000Z`
it('of an issue described on two computers, the text that did not stay is said; one that is only older is not', () => {
  const base = { ...newIssue({ title: 'Door' }, 2, 'Ana')!, created: at(10), updated: at(10) } as Issue, say = (i: Issue, description: string, d: number): Issue => ({ ...patchIssue(i, { description }, 'x'), updated: at(d), wrote: { description: at(d) } })
  const mine = say(base, 'Two holes are missing on the left', 14), hers = say(base, 'Two holes are missing', 12), out = mergeIssues([mine], [hers], () => 9)
  expect(out[0].description).toBe('Two holes are missing on the left'); expect(issuesAside([mine], [hers], out).unkept).toMatchObject([{ key: `i-${base.guid}`, n: 2, what: 'text', text: 'Two holes are missing' }])
  expect(issuesAside([mine], [base], mergeIssues([mine], [base], () => 9)).unkept).toEqual([])
})
it('what had a number that is taken here says its new one', () => {
  const a = newIssue({ title: 'Mine' }, 3, 'Ana')!, b = newIssue({ title: 'Crooked door' }, 3, 'Berta')!
  expect(issuesAside([a], [b], mergeIssues([a], [b], () => 4)).renumbered).toEqual([{ title: 'Crooked door', was: 3, now: 4 }])
})
it('of a task too', () => {
  const [l] = createWork([], { title: 'Doors', author: 'm1', body: 'x' }, at(10)), mine = patchWork(l, l[0].n, { body: 'Mine' }, at(14)), hers = patchWork(l, l[0].n, { body: 'Hers' }, at(12))
  expect(workAside(mine, hers, mergeWork(mine, hers)).unkept.map((x) => [x.what, x.text])).toEqual([['text', 'Hers']]); expect(workAside(mine, l, mergeWork(mine, l)).unkept).toEqual([])
})
