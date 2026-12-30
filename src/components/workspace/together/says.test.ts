// @vitest-environment node
import { expect, it } from 'vitest'
import type { ApiNotice } from '../../../lib/cloud/together-api'
import { togetherT } from './strings'
import { groupsOf, manyOf, sayOf } from './says'

const n = (id: string, kind: ApiNotice['kind'], thing: string, more: Partial<ApiNotice> = {}): ApiNotice => ({ id, kind, from: 'user_b', project: 'p', thing: { kind: 'issue', project: 'p', id: thing }, title: thing, body: '', key: id, times: 1, at: `2026-12-27T10:00:0${id}.000Z`, ...more })
it('one person in one thing is one line, with their words, and all of it goes away together', () => {
  const g = groupsOf([n('2', 'named', 'a', { body: '@Ana' }), n('1', 'given', 'a')])
  expect(g).toHaveLength(1); expect(g[0].l[0].id).toBe('2'); expect(g[0].same.map((x) => x.id)).toEqual(['2', '1'])
})
it('three of a kind are one line; two are two; what was passed is never put together', () => {
  expect(groupsOf([n('1', 'given', 'a'), n('2', 'given', 'b')])).toHaveLength(2)
  expect(groupsOf([n('1', 'given', 'a'), n('2', 'given', 'b'), n('3', 'given', 'c')]).map((x) => x.l.length)).toEqual([3])
  expect(groupsOf(['1', '2', '3'].map((x) => n(x, 'passed', x)))).toHaveLength(3)
})
it('three things passed at once say three, and not only the first', () => {
  const t = (id: string) => ({ thing: { kind: 'issue' as const, project: 'p', id }, title: id }), file = { h: 'h', n: 'a.ifc', s: 1 }
  const passed = { id: 'x', from: 'user_b', note: '', at: '', sent: true, until: '', taken_back: false, over: false, edited: false, to: [] }
  const three = n('1', 'passed', 'a', { passed: { ...passed, things: [t('a'), t('b'), t('c')], files: [] } })
  expect(manyOf(three)).toBe(3); expect(sayOf(togetherT.bind(null, 'es'), three, 'Bruno')).toBe('Bruno te ha pasado 3 cosas')
  // The project that goes with a file has no title: it is where it is of, not one more thing.
  expect(manyOf(n('2', 'passed', 'a.ifc', { passed: { ...passed, things: [{ ...t('a'), title: '' }], files: [file] } }))).toBe(1)
})
