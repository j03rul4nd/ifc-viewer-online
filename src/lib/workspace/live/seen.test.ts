import { describe, expect, it } from 'vitest'
import type { ApiNotice, ApiPassed } from '../../cloud/together-api'
import { seenBy } from './seen'

const here = { project: 'p1', kind: 'project' as const, id: '' }, since = '2026-12-27T10:00:00.000Z', before = '2026-12-27T09:59:00.000Z', after = '2026-12-27T10:01:00.000Z'
const passed = (over: Partial<ApiPassed> = {}, at = before): ApiNotice => ({ id: 'n', kind: 'passed', from: 'ana', project: 'p1', thing: null, title: '', body: '', key: 'k', times: 1, at, passed: { id: 'x', note: '', files: [], things: [{ thing: { kind: 'project', project: 'p1' }, title: 'Campus' }], ...over } as ApiPassed })
const told = (over: Partial<ApiNotice>): ApiNotice => ({ id: 'n', kind: 'given', from: 'ana', project: 'p1', thing: { kind: 'task', project: 'p1', id: 't-1' }, title: 'x', body: '', key: 'k', times: 1, at: before, ...over })

describe('what is seen by opening the thing', () => {
  it('a project that was passed, by going to it', () => { expect(seenBy(passed(), here, since)).toBe(true); expect(seenBy(passed(), { ...here, project: 'p2' }, since)).toBe(false) })
  it('not when it came with the page already open', () => { expect(seenBy(passed({}, after), here, since)).toBe(false); expect(seenBy(told({ at: after }), { kind: 'task', project: 'p1', id: 't-1' }, since)).toBe(false) })
  it('not what brought a line or files: they have to be read', () => { expect(seenBy(passed({ note: 'Look at the stairs' }), here, since)).toBe(false); expect(seenBy(passed({ files: [{}] as unknown as ApiPassed['files'] }), here, since)).toBe(false) })
  it('a task that was given, by opening it; and a review waits until it is done', () => {
    const o = { kind: 'task' as const, project: 'p1', id: 't-1' }
    expect(seenBy(told({}), o, since)).toBe(true); expect(seenBy(told({ kind: 'look' }), o, since)).toBe(false); expect(seenBy(told({}), { ...o, id: 't-2' }, since)).toBe(false)
  })
})
