import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dropNote, leftOut, noteTaking } from './left-out'

describe('photos that never got in', () => {
  beforeEach(() => localStorage.clear())
  it('says how many, once nobody is adding them', () => {
    const at = vi.spyOn(Date, 'now').mockReturnValue(1_000_000); noteTaking('p', 51, 32)
    expect(leftOut('p')).toBe(0); at.mockReturnValue(1_030_000); expect(leftOut('p')).toBe(19); expect(leftOut('q')).toBe(0)
    noteTaking('p', 51, 51); expect(leftOut('p')).toBe(0); at.mockRestore()
  })
  it('a note that cannot be read says nothing', () => { localStorage.setItem('ifc:workspace-taking:p', '{'); expect(leftOut('p')).toBe(0); dropNote('p'); expect(localStorage.length).toBe(0) })
})
