// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { JOIN_M, viewpointsOf, type Stood } from './viewpoints'
import { beside, dayOf, daysOf, NO_DAY, strip, toDay, toWay, wayThrough } from './ways'

interface Shot { id: string; group: string | null; at: string | null; eye: [number, number, number] | null; look: number | null; storey: string; margin: number; sphere?: true }
const T = JSON.parse(readFileSync('fixtures/same-place/truth.json', 'utf8')) as { days: string[]; photos: Shot[]; groups: Record<string, string[]>; nearest: Record<string, Array<[string, number] | 0 | null>>; holes: Record<string, string[]> }
const stood = T.photos.flatMap((p): Stood[] => (p.eye ? [{ id: p.id, level: p.storey, at: { x: p.eye[0], y: p.eye[1] }, margin: p.margin, when: p.at, look: p.look, ...(p.sphere ? { around: true as const } : {}) }] : []))
const all = viewpointsOf(stood), hundred = all.find((v) => v.list.some((s) => s.id === 'foto-001'))!, of = (id: string): Stood => stood.find((s) => s.id === id)!

describe('which photos are one place', () => {
  it('the ones that the truth says, and no others', () => {
    const got = all.map((v) => v.list.map((s) => s.id).sort().join()).sort()
    expect(got).toEqual(Object.values(T.groups).map((l) => [...l].sort().join()).sort())
  })
  it('in whatever order they come', () => { const back = viewpointsOf([...stood].reverse()); expect(back.map((v) => [...v.list.map((s) => s.id)].sort().join()).sort()).toEqual(all.map((v) => [...v.list.map((s) => s.id)].sort().join()).sort()) })
  it('says how much it joins, its last photo, and which ones a phone put', () => {
    expect(hundred.wide).toBeGreaterThan(1.5); expect(hundred.wide).toBeLessThanOrEqual(2)
    expect(of(hundred.last).when!.slice(0, 10)).toBe(T.days[11]); expect(hundred.loose).toEqual({ n: 1, m: 8 })
  })
  it('a corridor with a photo every half metre is several places, and none is wider than it can be', () => {
    const l = viewpointsOf(Array.from({ length: 60 }, (_, i): Stood => ({ id: `c${i}`, level: 'a', at: { x: i / 2, y: 0 }, margin: 0.5, when: null, look: null })))
    expect(l.length).toBeGreaterThan(8); expect(l.length).toBeLessThan(25)
    for (const v of l) for (const s of v.list) expect(Math.hypot(s.at.x - v.centre.x, s.at.y - v.centre.y)).toBeLessThanOrEqual(JOIN_M)
    expect(l.reduce((n, v) => n + v.list.length, 0)).toBe(60)
  })
  it('five thousand of a whole site do not stop the page', () => {
    let k = 7; const r = (): number => (k = (k * 16807) % 2147483647) / 2147483647
    const l = Array.from({ length: 5000 }, (_, i): Stood => ({ id: `s${i}`, level: `l${i % 4}`, at: { x: Math.floor(r() * 12) * 5 + r(), y: Math.floor(r() * 8) * 5 + r() }, margin: 1, when: null, look: null })), t = performance.now(), v = viewpointsOf(l), ms = performance.now() - t
    expect(v.reduce((n, x) => n + x.list.length, 0)).toBe(5000); expect(ms).toBeLessThan(1500)
  })
})

describe('from one to another', () => {
  it('to each of the other days, the one the truth says, with its degrees: 1,100 times', () => {
    let n = 0
    for (const [id, l] of Object.entries(T.nearest)) l.forEach((want, d) => {
      if (want === 0) return
      const got = toDay(hundred.list, of(id), T.days[d]); n++
      // The phone that is 8 m off is of the group too, and the truth has it: it looks at 92.
      if (want) { expect(got, `${id} ${T.days[d]}`).toMatchObject({ at: 'photo', id: want[0] }); expect((got as { by: number }).by).toBeCloseTo(want[1], 1) } else expect(got.at, `${id} ${T.days[d]}`).toBe('none')
    })
    expect(n).toBe(1100)
  })
  it('a day that nobody looked there says so, with what there is and where to go', () => {
    const s = toDay(hundred.list, hundred.list.find((x) => dayOf(x) === T.days[3] && x.look !== null && Math.abs(x.look - 270) < 6)!, T.days[4])
    expect(s).toMatchObject({ at: 'none', day: T.days[4], n: 5, next: { day: T.days[5] }, prev: { day: T.days[3] } })
    expect(Math.abs((s as { near: { by: number } }).near.by)).toBeGreaterThan(25)
  })
  it('the way through the days leaves out the ones with nobody', () => { for (const [w, l] of Object.entries(T.holes)) expect(wayThrough(hundred.list, Number(w)).map((x) => x.day)).toEqual(T.days.filter((d) => !l.includes(d))) })
  it('turning keeps the day, and says when there is nothing there', () => {
    const a = hundred.list.find((x) => dayOf(x) === T.days[4] && x.look !== null && Math.abs(x.look - 90) < 6)!
    const r = toWay(hundred.list, a, 135); expect(r.at).toBe('photo'); expect(dayOf(of((r as { id: string }).id))).toBe(T.days[4])
    expect(toWay(hundred.list, a, 225)).toMatchObject({ at: 'none', day: T.days[4], n: 5 })
    const round: string[] = []; for (let s = a; ;) { round.push(s.id); const b = beside(hundred.list, s, 1)!; if (b.id === a.id) break; s = of(b.id) } expect(round).toHaveLength(5)
  })
  it('the ones without a date are apart and last, and never on a day', () => {
    const d = daysOf(hundred.list); expect(d.map((x) => x.day)).toEqual([...T.days, NO_DAY]); expect(d[12].list.map((s) => s.id).sort()).toEqual(['sin-fecha-1', 'sin-fecha-2'])
    expect(wayThrough(hundred.list, 88).some((x) => x.id === 'sin-fecha-1')).toBe(false)
    expect(toDay(hundred.list, of('sin-fecha-1'), T.days[0])).toMatchObject({ at: 'photo' })
  })
  it('one without a direction goes to the day without saying any degrees, and is last in its list', () => {
    expect(toDay(hundred.list, of('sin-direccion-1'), T.days[0])).toMatchObject({ at: 'photo', by: null })
    const l = strip(daysOf(hundred.list)[3].list, 90); expect(l[l.length - 1]).toMatchObject({ s: { id: 'sin-direccion-1' }, by: null })
  })
})
