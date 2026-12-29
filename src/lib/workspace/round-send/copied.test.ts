// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = 'ifc-ws-round-copied', load = async () => { vi.resetModules(); return import('./copied') }
beforeEach(() => localStorage.clear())
describe('what was already copied', () => {
  it('is remembered by version and person, the last time, also after closing the page', async () => {
    const m = await load()
    m.took('d1', 'Marta Muñoz', 'message', '2026-12-24T10:00:00.000Z'); m.took('d1', ' marta muñoz ', 'bcf', '2026-12-24T11:00:00.000Z'); m.took('d1', 'Pau', 'mail', '2026-12-24T10:30:00.000Z')
    const again = await load()
    expect(Object.values(again.takenIn('d1'))).toEqual([{ at: '2026-12-24T11:00:00.000Z', how: 'bcf' }, { at: '2026-12-24T10:30:00.000Z', how: 'mail' }]); expect(again.takenIn('d2')).toEqual({})
  })
  it('sixty versions, the oldest go first; what is broken is nothing', async () => {
    const m = await load()
    for (let k = 0; k < 61; k++) m.took(`d${k}`, 'M', 'message', `2026-12-24T10:${String(k % 60).padStart(2, '0')}:${k > 59 ? '30' : '00'}.000Z`.replace('T10:00:30', 'T11:00:00'))
    expect([Object.keys(JSON.parse(localStorage.getItem(KEY)!) as object).length, m.takenIn('d0'), Object.keys(m.takenIn('d60')).length]).toEqual([60, {}, 1])
    localStorage.setItem(KEY, '{no'); expect((await load()).takenIn('d1')).toEqual({})
  })
})
