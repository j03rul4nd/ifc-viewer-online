import { beforeEach, expect, it } from 'vitest'
import { firstSteps, isAway, putAway, showsFirst, withOthers, type FirstOf } from './first-steps'
import type { Issue } from './issues/model'
import type { Project } from './projects/model'
import { took } from './round-send/copied'

const project = (id: string, n: number): Project => ({ id, name: id, deliveries: Array.from({ length: n }, (_, i) => ({ id: `${id}-${n - i}`, label: `P0${n - i}`, at: `2026-12-2${n - i}T10:00:00.000Z` })) }) as unknown as Project
const issue = (assignee: string, projectId = 'a'): Issue => ({ n: 1, guid: 'g', title: 'x', assignee, projectId, status: 'open' }) as unknown as Issue
const of = (x: Partial<FirstOf>): string => firstSteps({ projects: [], issues: [], tasks: [], me: 'Ana', meIn: 'me', ...x }).filter((s) => s.done).map((s) => s.id).join()
beforeEach(() => localStorage.clear())

it('each one ticks itself when it really happened, and not before', () => {
  const one = [project('a', 1)]
  expect(of({})).toBe(''); expect(of({ projects: [project('a', 0)] })).toBe(''); expect(of({ projects: one })).toBe('bring')
  // To oneself, or in a project that is not one's own, is not giving it to somebody.
  expect(of({ projects: one, issues: [issue('ana'), issue(''), issue('Marta', 'example')] })).toBe('bring'); expect(of({ projects: one, tasks: [{ assignees: ['me'] }] })).toBe('bring')
  expect(of({ projects: one, issues: [issue('Marta')] })).toBe('bring,give'); expect(of({ projects: one, tasks: [{ assignees: ['me', 'Olga'] }] })).toBe('bring,give')
  took('a-1', 'Marta', 'message'); expect(of({ projects: one, issues: [issue('Marta')] })).toBe('bring,give,tell')
  expect(of({ projects: [project('a', 2)], issues: [issue('Marta')] })).toBe('bring,give,tell,next')
})
it('is said to who is new, and goes away alone', () => {
  const show = (projects: Project[], issues: Issue[] = []): boolean => showsFirst(firstSteps({ projects, issues, tasks: [], me: 'Ana' }), projects)
  expect(show([])).toBe(false); expect(show([project('b', 1)])).toBe(true); expect(show([project('b', 5)])).toBe(false)
  took('c-2', 'Marta', 'mail'); expect(show([project('c', 2)], [issue('Marta', 'c')])).toBe(false)
  expect(isAway()).toBe(false); putAway(); expect(isAway()).toBe(true)
})
it('knows what is with somebody else', () => { expect(withOthers({ projects: [project('a', 1)], me: 'Ana', issues: [issue('Marta'), issue('Ana'), issue('Luis', 'other')] }).map((i) => i.assignee)).toEqual(['Marta']) })
