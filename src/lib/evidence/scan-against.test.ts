import { describe, expect, it } from 'vitest'
import { against, allMoved, extra } from './scan-against'

/** A wall 5 m long and 20 cm thick, and a column. */
const plan = { lines: Float32Array.from([0, 0, 5, 0, 5, 0, 5, 0.2, 5, 0.2, 0, 0.2, 0, 0.2, 0, 0, 8, 3, 8.5, 3, 8.5, 3, 8.5, 3.5, 8.5, 3.5, 8, 3.5, 8, 3.5, 8, 3]), of: Uint16Array.from([0, 0, 0, 0, 1, 1, 1, 1]), elements: [{ g: 'wall', n: 'W', c: 'IFCWALL' }, { g: 'column', n: 'C', c: 'IFCCOLUMN' }] }
const row = (x1: number, y1: number, x2: number, y2: number): number[] => { const n = Math.round(Math.hypot(x2 - x1, y2 - y1) / 0.03), out: number[] = []; for (let i = 0; i <= n; i++) out.push(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n + Math.sin(i * 3) * 0.004); return out }
const of = (l: ReturnType<typeof against>, g: string): ReturnType<typeof against>[number] | undefined => l.find((x) => x.g === g)

describe('what is built, against the plan', () => {
  it('a wall in its place, seen from one side: its back is not a wall that is thinner', () => { const w = of(against(plan, row(0, 0, 5, 0)), 'wall')!; expect(w.main.off).toBeLessThan(0.02); expect(w.faces).toHaveLength(1) })
  it('one built 12 cm lower says how much and which way', () => { const w = of(against(plan, row(0, -0.12, 5, -0.12)), 'wall')!; expect(w.main.off).toBeCloseTo(0.12, 1); expect(w.main.dy).toBeCloseTo(-1, 5); expect(w.main.dx).toBeCloseTo(0, 5) })
  it('a cupboard against a wall that is also seen does not move it', () => { expect(of(against(plan, [...row(0, 0, 5, 0), ...row(1, -0.25, 3.4, -0.25)]), 'wall')!.main.off).toBeLessThan(0.02) })
  it('built one thickness to the side, its other face is just on the line: it is not in its place', () => {
    const w = of(against(plan, [...row(0, 0, 5, 0), ...row(0, -0.2, 5, -0.2)]), 'wall')!; expect(w.main.off).toBeCloseTo(0.2, 1); expect(w.main.dy).toBeCloseTo(-1, 5)
    const up = of(against(plan, [...row(0, 0.2, 5, 0.2), ...row(0, 0.4, 5, 0.4)]), 'wall')!; expect(up.main.off).toBeCloseTo(0.2, 1); expect(up.main.dy).toBeCloseTo(1, 5)
    // In its place and seen from both sides, or with a long cupboard as deep as the wall in front of a part of it.
    expect(of(against(plan, [...row(0, 0, 5, 0), ...row(0, 0.2, 5, 0.2)]), 'wall')!.main.off).toBeLessThan(0.02)
    expect(of(against(plan, [...row(0, 0, 2.5, 0), ...row(2.5, -0.2, 5, -0.2)]), 'wall')!.main.off).toBeLessThan(0.02)
  })
  it('moved along itself it stands out at one end as much as it is short at the other', () => {
    const at = (d: number): number[] => [...row(d, 0, 5 + d, 0), ...row(d, 0.2, 5 + d, 0.2), ...row(d, 0, d, 0.2), ...row(5 + d, 0, 5 + d, 0.2)]
    const w = of(against(plan, at(0.2)), 'wall')!; expect(w.main.off).toBeCloseTo(0.2, 1); expect(w.main.dx).toBeCloseTo(1, 5); expect(w.main.dy).toBeCloseTo(0, 5)
    const b = of(against(plan, at(-0.15)), 'wall')!; expect(b.main.off).toBeCloseTo(0.15, 1); expect(b.main.dx).toBeCloseTo(-1, 5)
    // In its place, longer, or with an end that nobody saw: it has not moved.
    for (const l of [at(0), [...row(0, 0, 5.2, 0), ...row(0, 0.2, 5.2, 0.2)], [...row(0.3, 0, 5, 0), ...row(0.3, 0.2, 5, 0.2)]]) expect(of(against(plan, l), 'wall')!.main.off).toBeLessThan(0.02)
    // Another wall of the plan goes on where it ends, and its other end was not seen.
    const two = { lines: Float32Array.from([...plan.lines.slice(0, 16), 5, 0, 5.2, 0, 5.2, 0, 5.2, 0.2, 5.2, 0.2, 5, 0.2]), of: Uint16Array.from([0, 0, 0, 0, 2, 2, 2]), elements: [...plan.elements, { g: 'next', n: 'N', c: 'IFCWALL' }] }
    expect(of(against(two as typeof plan, [...row(0.2, 0, 5.2, 0), ...row(0.2, 0.2, 5.2, 0.2)]), 'wall')!.main.off).toBeLessThan(0.02)
  })
  it('where a wall meets it the front is short on the plan: its rest is not measured from the back', () => {
    // 12 cm thick; the front (y = 0) has only its last metre and a half, the back (y = -0.12) is whole.
    const short = { ...plan, lines: Float32Array.from([3.5, 0, 5, 0, 5, 0, 5, -0.12, 5, -0.12, 0, -0.12]), of: Uint16Array.from([0, 0, 0]) }
    const w = of(against(short, row(0, 0.1, 5, 0.1)), 'wall')!; for (const f of w.faces) expect(f.off).toBeCloseTo(0.1, 1); expect(w.main.off).toBeLessThan(0.12); expect(w.main.dy).toBeCloseTo(1, 5)
  })
  it('all of them moved as much and to the same side is one thing, and one that did not move is enough of five', () => {
    const x = (off: number, dx: number, g = 'g'): Parameters<typeof allMoved>[0][number] => { const main = { off, dx, dy: 0, seen: 1, metres: 3, at: { x: 0, y: 0 } }; return { g, faces: [main], main } }
    expect(allMoved([x(0.2, -1), x(0.19, -1), x(0.21, -1), x(0.2, -1), x(0.2, -1), x(0, 1)])?.off).toBeCloseTo(0.2, 1)
    expect(allMoved([x(0.2, -1), x(0.2, 1), x(0.2, -1), x(0.2, 1), x(0.2, -1)])).toBeNull(); expect(allMoved([x(0.2, -1), x(0.2, -1)])).toBeNull(); expect(allMoved([x(0, 1), x(0, 1), x(0, 1), x(0, 1), x(0.2, 1)])).toBeNull()
  })
  it('what nobody scanned is not said', () => { const l = against(plan, row(0, 0, 5, 0)); expect(of(l, 'column')).toBeUndefined(); expect(of(against(plan, row(0, 0, 1, 0)), 'wall')).toBeUndefined() })
  it('a partition that nobody drew is said once, with its length', () => { const l = extra(plan, [...row(0, 0, 5, 0), ...row(2, 2, 2, 4), 7, 7]); expect(l).toHaveLength(1); expect(l[0].long).toBeCloseTo(2, 1); expect(l[0].y).toBeCloseTo(3, 1) })
})
