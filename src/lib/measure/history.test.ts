import { describe, expect, it } from 'vitest'
import { createHistory } from './history'

describe('history', () => {
  it('steps back and forward', () => {
    const h = createHistory<string>()
    h.push('a'); h.push('b')
    expect(h.undo('c')).toBe('b')
    expect(h.undo('b')).toBe('a')
    expect(h.undo('a')).toBeNull()
    expect(h.redo('a')).toBe('b')
    expect(h.redo('b')).toBe('c')
    expect(h.redo('c')).toBeNull()
  })
  it('a new change drops the redo branch', () => {
    const h = createHistory<string>()
    h.push('a'); h.undo('b'); h.push('a')
    expect(h.canRedo()).toBe(false)
  })
  it('joins repeats of one edit, not edits of different things or after a pause', () => {
    let now = 0
    const h = createHistory<number>(60, 1000, () => now)
    h.push(1, 'note'); now = 500; h.push(2, 'note'); now = 900; h.push(3, 'name')
    expect(h.undo(4)).toBe(3)
    expect(h.undo(3)).toBe(1)
    expect(h.undo(1)).toBeNull()
    h.push(1, 'note'); now = 5000; h.push(2, 'note')
    expect(h.undo(3)).toBe(2)
  })
  it('keeps only the newest steps', () => {
    const h = createHistory<number>(2)
    h.push(1); h.push(2); h.push(3)
    expect([h.undo(4), h.undo(3), h.undo(2)]).toEqual([3, 2, null])
  })
})
