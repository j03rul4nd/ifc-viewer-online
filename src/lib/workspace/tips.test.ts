import { beforeEach, describe, expect, it } from 'vitest'
import { keepTips, mayShow, NO_TIPS, over, readTips, seen } from './tips'

const D = '2026-12-27', NEXT = '2026-12-28'
describe('a tip, once', () => {
  beforeEach(() => localStorage.clear())
  it('one a day: the second one waits for another day, and the first one is not said again', () => {
    expect(mayShow(NO_TIPS, 'two-versions', D)).toBe(true)
    const k = seen(NO_TIPS, 'two-versions', D)
    expect(mayShow(k, 'two-versions', D)).toBe(true); expect(mayShow(k, 'drop-it', D)).toBe(false)
    expect(mayShow(k, 'two-versions', NEXT)).toBe(false); expect(mayShow(k, 'drop-it', NEXT)).toBe(true)
  })
  it('closed, or done, it is gone for good', () => { const k = over(seen(NO_TIPS, 'a-name', D), 'a-name'); expect(mayShow(k, 'a-name', D)).toBe(false); expect(over(k, 'a-name')).toBe(k) })
  it('what is kept comes back, and what is broken counts as nothing', () => {
    const k = over(seen(NO_TIPS, 'a-name', D), 'drop-it'); expect(keepTips(k)).toBe(true); expect(readTips()).toEqual(k)
    for (const bad of ['{', '7', 'null', '{"on":{"x":"y","a-name":3},"gone":["zzz"]}']) { localStorage.setItem('ws-tips', bad); expect(readTips()).toEqual(NO_TIPS) }
  })
})
