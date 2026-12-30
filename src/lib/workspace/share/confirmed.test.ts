import { describe, expect, it } from 'vitest'
import { outOf } from './confirmed'

describe('whether the company has what is passed', () => {
  const p = { was: { 'd|v1': 'a', 'i|g1': 'b' }, held: [{ thing: 'd|v2', title: 'v2' }, { thing: 'i|g1', title: 'x' }] }
  it('says it by what was agreed with the server, and by nothing else', () => {
    const of = (kind: 'version' | 'review' | 'issue' | 'task' | 'photo', id: string, project = 'p') => outOf({ kind, project, id }, { p })
    expect([of('version', 'v1'), of('review', 'v2'), of('version', 'v3'), of('issue', 'g1'), of('task', 't-2026'), of('photo', 'x'), of('version', 'v9', 'other')]).toEqual(['yes', 'held', 'soon', 'yes', 'soon', 'yes', 'yes'])
  })
})
