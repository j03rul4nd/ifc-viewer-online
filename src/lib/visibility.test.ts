import { describe, expect, it } from 'vitest'
import { expandWithDecomp, hostsOf } from './visibility'

describe('parts and what they are part of', () => {
  // 1 stair → 2 railing, 3 flight → 4 step
  const m = new Map([[1, [2, 3]], [3, [4]]])
  it('goes down to every part and up to every host, nearest first', () => {
    expect(expandWithDecomp(1, m)).toEqual([1, 2, 3, 4])
    expect(hostsOf(4, m)).toEqual([3, 1])
    expect(hostsOf(1, m)).toEqual([])
    expect(hostsOf(2, undefined)).toEqual([])
  })
  it('a file that goes round in circles does not hang it', () => {
    expect(hostsOf(1, new Map([[1, [2]], [2, [1]]]))).toEqual([2])
    expect(hostsOf(1, new Map([[1, [1]]]))).toEqual([])
  })
})
