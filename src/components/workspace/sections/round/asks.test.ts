import { describe, expect, it } from 'vitest'
import { countedAbove, type Left } from './asks'

const cause = (id: string, done = false): Left => ({ id, group: 'new', about: 'cause', severity: 'error', size: 1, ...(done ? { done: { by: 'Ana', person: true, what: 'accept' } } : {}) }) as Left
const v = (...left: Left[]) => ({ left })

describe('a clash that two disciplines have', () => {
  it('is said in the second one, with the one that has it already', () => {
    const a = v(cause('cause:1'), cause('cause:2')), s = v(cause('cause:3'))
    expect(countedAbove(v(cause('cause:1'), cause('cause:3'), cause('cause:4')), [a, s])).toEqual({ n: 2, of: [a, s] })
  })
  it('counts it once when two above have it, and never one that is decided or of another kind', () => {
    const a = v(cause('cause:1')), b = v(cause('cause:1'))
    expect(countedAbove(v(cause('cause:1')), [a, b]).n).toBe(1)
    expect(countedAbove(v(cause('cause:1', true)), [a])).toEqual({ n: 0, of: [] })
    expect(countedAbove(v({ ...cause('x'), about: 'problems' } as Left), [v({ ...cause('x'), about: 'problems' } as Left)]).n).toBe(0)
  })
})
