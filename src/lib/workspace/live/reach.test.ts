import { afterEach, describe, expect, it, vi } from 'vitest'
import { answered, awayNow, netGone } from './reach'

const line = (on: boolean): void => { vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(on) }
afterEach(() => { answered('shared', null); answered('together', null); vi.restoreAllMocks() })
describe('whether the company can be reached', () => {
  it('no net is only said when the browser knows it; if not, that our server does not answer', () => {
    line(false); answered('shared', 'network'); expect(awayNow()?.why).toBe('net')
    line(true); answered('shared', 'network'); expect(awayNow()?.why).toBe('server')
    answered('shared', null); expect(awayNow()).toBeNull(); answered('shared', 'internal'); expect(awayNow()?.why).toBe('server')
  })
  it('it is over when both questions are answered, and it says since when it was the first time', () => {
    line(true); answered('shared', 'internal'); const since = awayNow()!.since; answered('together', 'internal'); answered('shared', null); expect(awayNow()).not.toBeNull(); expect(awayNow()!.since).toBe(since)
    answered('together', null); expect(awayNow()).toBeNull()
  })
  it('one may not, or has to wait a moment: the server is there', () => {
    for (const c of ['forbidden', 'rate_limited', 'unauthorized'] as const) { answered('shared', c); expect(awayNow()).toBeNull() }
    netGone(); expect(awayNow()?.why).toBe('net')
  })
})
