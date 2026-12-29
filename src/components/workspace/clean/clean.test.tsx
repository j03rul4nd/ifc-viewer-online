// @vitest-environment jsdom
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import type { Project } from '../../../lib/workspace/projects/model'
import type { VersionRead } from '../sections/round/reads'
import { firstOf } from '../sections/round/TodayPage'
import FirstTime from '../sections/round/FirstTime'
import { StandingText, byNeed, standingOf } from './ProjectCards'

const p = (id: string, o: object = {}): Project => ({ id, name: id, updated: '2026-12-01', deliveries: [{ id: 'd' }], ...o }) as unknown as Project
const v = (id: string, state: string, left: object[] = []): VersionRead => ({ project: { id }, d: { id: 'd' }, state, left }) as unknown as VersionRead
const say = (s: Parameters<typeof StandingText>[0]['s']): string => renderToStaticMarkup(createElement(StandingText, { s })).replace(/<[^>]+>/g, '')
const none = { versions: [], reading: false, late: 0, open: 0 }

it('how a project is, in words; and nothing while it is not known', () => {
  expect(standingOf(p('a'), { ...none, reading: true })).toBeNull(); expect(say(null)).toBe('')
  expect(say(standingOf(p('a', { deliveries: [] }), none))).toBe('No model yet')
  expect(say(standingOf(p('a', { deliveries: [] }), { ...none, tasks: 2, late: 1 }))).toBe('1 thing late · 2 tasks to finish')
  expect(say(standingOf(p('a', { deliveries: [] }), { ...none, did: true }))).toBe('Nothing pending')
  const calm = [v('a', 'ready')], asks = [v('a', 'ready', [{ id: '1', group: 'new', about: 'cause' }, { id: '2', group: 'new', about: 'cause' }])]
  expect(say(standingOf(p('a'), { ...none, versions: calm }))).toBe('Nothing pending')
  expect(say(standingOf(p('a'), { ...none, versions: asks, late: 1 }))).toBe('1 thing late · 2 things to decide')
  expect(say(standingOf(p('a'), { ...none, versions: calm, open: 3 }))).toBe('3 open problems')
  // Never "nothing pending" of what nobody has looked at.
  for (const s of ['none', 'stale', 'other', 'lost', 'unread']) expect(say(standingOf(p('a'), { ...none, versions: [v('a', s)] })), s).toBe('To be looked at')
  expect(say(standingOf(p('a'), none))).toBe('To be looked at')
})
it('what is late goes first, then the last that moved', () => {
  const l = [{ p: p('old', { updated: '2026-01-01' }), s: null }, { p: p('new'), s: null }, { p: p('late', { updated: '2025-01-01' }), s: { late: 1, left: 0, open: 0, look: false, empty: false } }]
  expect(l.sort(byNeed).map((x) => x.p.id)).toEqual(['late', 'new', 'old'])
})
it('Today shows five, and the copy that is missing is never behind "Show more"', () => {
  const l = [...Array.from({ length: 9 }, () => ({ why: 'review' as const })), { why: 'backup' as const }]
  expect(firstOf(l).map((x) => x.why)).toEqual(['review', 'review', 'review', 'review', 'backup'])
  expect(firstOf(l.slice(6)).length).toBe(4); expect(firstOf(l.slice(0, 9)).length).toBe(5)
})
it('the first day: one main button, the word IFC explained, and less than sixty words', () => {
  const html = renderToStaticMarkup(createElement(FirstTime)), words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean)
  expect(html).toContain('An IFC file is the building in 3D'); expect(words.length).toBeLessThan(60)
  expect(html.match(/bg-\[var\(--accent\)\] /g)?.length ?? 1).toBe(1)
})
