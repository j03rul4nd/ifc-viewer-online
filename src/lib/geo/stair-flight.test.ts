import { describe, expect, it } from 'vitest'
import { FLIGHT_RISERS, handrailSides, LANDING_M, RISER_M, stairRampM, stairTreads, tauten, treadAt } from './stair-flight'

const profile = (length: number, height: (s: number) => number, ds = 0.5) => {
  const n = Math.round(length / ds) + 1
  const s = Array.from({ length: n }, (_, i) => (length * i) / (n - 1))
  return { s, z: s.map(height) }
}
const risers = (t: { z: number }[]) => t.slice(1).map((v, i) => v.z - t[i].z)

describe('steps on a slope', () => {
  it.each([[1, 'up'], [-1, 'down']] as const)('climbs in equal risers and meets both ends (%i, %s)', (sign, _way) => {
    const { s, z } = profile(30, (x) => 5 + sign * 0.4 * x)
    const f = stairTreads(s, z)!
    expect(f.treads[0].z).toBe(z[0])
    expect(f.treads[f.treads.length - 1].z).toBe(z[z.length - 1])
    expect(f.treads[0].s0).toBe(0)
    expect(f.treads[f.treads.length - 1].s1).toBe(30)
    for (const r of risers(f.treads)) expect(sign * r).toBeCloseTo(f.riserM, 6)
    expect(f.riserM).toBeGreaterThan(0.15)
    expect(f.riserM).toBeLessThan(0.18)
    // No gap and no overlap between treads.
    f.treads.slice(1).forEach((t, i) => expect(t.s0).toBeCloseTo(f.treads[i].s1, 9))
  })

  it('never puts a tread under the ground, nor high above it', () => {
    const height = (x: number) => 3 * Math.sin(x / 9) + 0.25 * x + (x > 20 ? 1.5 : 0) * Math.min(1, (x - 20) / 3)
    const { s, z } = profile(60, height, 0.3)
    const f = stairTreads(s, z)!
    for (let i = 0; i < s.length; i++) {
      const gap = treadAt(f.treads, s[i]) - z[i]
      expect(gap).toBeGreaterThan(-f.riserM * 0.55)
      expect(gap).toBeLessThan(f.riserM + LANDING_M)
    }
  })

  it('uses the mapped count when a person could climb it, the usual riser when not', () => {
    const { s, z } = profile(40, (x) => 0.4 * x) // 16 m
    expect(stairTreads(s, z, 92)).toMatchObject({ counted: true })
    expect(stairTreads(s, z, 92)!.treads).toHaveLength(93)
    const absurd = stairTreads(s, z, 307)!
    expect(absurd.counted).toBe(false)
    expect(absurd.riserM).toBeGreaterThan(RISER_M.min)
    expect(absurd.riserM).toBeLessThan(RISER_M.max)
  })

  it('rests on a landing between long flights, and lengthens treads where the slope eases', () => {
    const { s, z } = profile(40, (x) => 0.4 * x)
    const long = stairTreads(s, z)!.treads.filter((t) => t.s1 - t.s0 >= LANDING_M * 0.95)
    expect(long.length).toBeGreaterThanOrEqual(Math.floor(97 / FLIGHT_RISERS) - 1)
    const eased = profile(30, (x) => (x < 10 ? 0.4 * x : x < 16 ? 4 : 4 + 0.4 * (x - 16)))
    const flat = stairTreads(eased.s, eased.z)!.treads
    expect(Math.max(...flat.map((t) => t.s1 - t.s0))).toBeGreaterThan(5)
  })

  it('pulls the relief straight without ever going under it', () => {
    const g = Float64Array.from({ length: 60 }, (_, i) => (i < 20 ? 0.02 * i : 0.4 + 0.25 * (i - 20)) + (i > 30 && i < 36 ? 0.3 : 0))
    const z = g.slice()
    tauten(z, 200)
    const bend = (v: Float64Array) => Math.max(...Array.from(v).slice(1, -1).map((h, i) => Math.abs(v[i] - 2 * h + v[i + 2])))
    expect(z[0]).toBe(g[0])
    expect(z[59]).toBe(g[59])
    z.forEach((h, i) => expect(h).toBeGreaterThanOrEqual(g[i]))
    expect(bend(z)).toBeLessThan(bend(g) * 0.6)
  })

  it('invents no steps on flat ground', () => {
    const { s, z } = profile(20, () => 12)
    expect(stairTreads(s, z, 30)).toBeNull()
  })

  it('reads handrails and ramps as tagged', () => {
    expect(handrailSides({})).toBeUndefined()
    expect(handrailSides({ handrail: 'no' })).toEqual({ left: false, right: false, centre: false })
    expect(handrailSides({ handrail: 'left' })).toEqual({ left: true, right: false, centre: false })
    expect(handrailSides({ 'handrail:center': 'yes' })).toEqual({ left: false, right: false, centre: true })
    expect(stairRampM({ ramp: 'separate', 'ramp:wheelchair': 'separate' })).toBe(0)
    expect(stairRampM({ 'ramp:wheelchair': 'yes' })).toBe(1)
    expect(stairRampM({ 'ramp:bicycle': 'yes' })).toBeCloseTo(0.35)
  })
})
