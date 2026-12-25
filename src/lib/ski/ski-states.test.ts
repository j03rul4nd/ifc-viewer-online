import { describe, expect, it } from 'vitest'
import { STALE_MS, SIM_DAY_S, countStates, dayMinute, readState, simulateSkiDay, statesOf } from './ski-states'

const lifts = Array.from({ length: 40 }, (_, i) => ({ id: `w${i}`, ref: `T${i}`, name: `Lift ${i}`, lengthM: 300 + i * 50 }))
const pistes = Array.from({ length: 80 }, (_, i) => ({ id: `p${i}`, name: i % 3 ? `Run ${i}` : undefined }))
const NOW = 1_800_000_000_000 - (1_800_000_000_000 % (SIM_DAY_S * 1000))
const atMinute = (m: number): number => NOW + ((m - 480) / 570) * SIM_DAY_S * 1000
const day = (m: number) => { const t = atMinute(m); return statesOf(simulateSkiDay(lifts, pistes, t), lifts, pistes, t) }

describe('states of lifts and pistes', () => {
  it('takes a word nobody knows for unknown, not for closed', () => {
    expect([readState('Obert'), readState('tancat'), readState('wind hold'), readState('previst'), readState('xyz'), readState(null), readState(false)])
      .toEqual(['open', 'closed', 'hold', 'scheduled', 'unknown', 'unknown', 'closed'])
  })
  it('leaves what is not in the answer unknown, and everything once the answer is old', () => {
    const a = { updatedAt: new Date(NOW).toISOString(), lifts: [{ id: 'x', osmRef: 'T3', name: 'Lift 3', status: 'open' }], runs: [] }
    const s = statesOf(a, lifts, pistes, NOW + 1000)
    expect(s.lifts.get('w3')).toBe('open')
    expect(countStates(s.lifts)).toEqual({ open: 1, shut: 0, unknown: 39 })
    expect(countStates(statesOf(a, lifts, pistes, NOW + STALE_MS + 1).lifts).unknown).toBe(40)
    expect(countStates(statesOf(null, lifts, pistes, NOW).lifts).unknown).toBe(40)
  })
  it('opens in the morning, stops for wind, closes, and always leaves some unreported', () => {
    expect(Math.round(dayMinute(atMinute(700)))).toBe(700)
    const dawn = day(490), noon = day(680), wind = day(780), night = day(1040)
    expect(countStates(dawn.lifts).open).toBe(0)
    expect(countStates(noon.lifts).open).toBeGreaterThan(30)
    expect([...wind.lifts.values()].filter((s) => s === 'hold').length).toBeGreaterThan(12)
    expect(countStates(wind.lifts).open).toBeGreaterThan(10)
    expect(countStates(night.lifts).open).toBe(0)
    for (const d of [dawn, noon, wind, night]) { expect(countStates(d.lifts).unknown).toBeGreaterThan(0); expect(countStates(d.runs).unknown).toBeGreaterThan(0) }
    expect(countStates(noon.runs).shut).toBeGreaterThan(0)
  })
  it('says of every piece of a run what is said of one', () => {
    const cut = [{ id: 'a', name: 'Llebre' }, { id: 'b', name: 'Llebre' }, { id: 'c' }]
    const a = { updatedAt: new Date(NOW).toISOString(), lifts: [], runs: [{ id: 'x', name: 'Llebre', status: 'closed' }] }
    expect([...statesOf(a, [], cut, NOW).runs.values()]).toEqual(['closed', 'closed', 'unknown'])
    const t = atMinute(780), s = statesOf(simulateSkiDay([], cut, t), [], cut, t).runs
    expect(s.get('a')).toBe(s.get('b'))
  })
  it('says that it is simulated', () => {
    expect(simulateSkiDay(lifts, pistes, NOW)).toMatchObject({ simulated: true, resortId: 'simulated' })
  })
})
