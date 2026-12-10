import { describe, it, expect } from 'vitest'
import { cssColor, cssNumber } from './css-safe'

describe('tracker theme sanitising', () => {
  it('keeps colour tokens', () => {
    for (const c of ['#fff', '#100f0c', '#11223344', 'rgb(1, 2, 3)', 'hsla(10, 50%, 50%, .5)', 'teal']) expect(cssColor(c)).toBe(c)
  })
  it('drops anything that could break out of the rule', () => {
    for (const c of ['red;}body{display:none', '#fff}</style><script>', 'url(x)', 'rgb(1,2,3);x', 1, null]) expect(cssColor(c)).toBeUndefined()
  })
  it('numbers only', () => {
    expect(cssNumber(12)).toBe(12)
    expect(cssNumber('8')).toBe(8)
    expect(cssNumber('4px;}x{')).toBeUndefined()
    expect(cssNumber(-1)).toBeUndefined()
    expect(cssNumber(Infinity)).toBeUndefined()
  })
})
