import { describe, expect, it } from 'vitest'
import { axisLength, middleLine, offAxis, tunnelAxes, type AxisPoint } from './tunnel-axis'

const line = (n: number, f: (s: number) => AxisPoint, step = 4): AxisPoint[] => Array.from({ length: n }, (_, i) => f(i * step))
const straight = line(51, (s) => ({ x: s, y: 2 + s * 0.02, z: 0 }))

describe('tunnel-axis', () => {
  it('follows a carriageway round a bend, on its middle and its level', () => {
    const R = 150, cells: AxisPoint[] = []
    for (let a = 0; a < 1.4; a += 0.006) for (let r = R - 4; r <= R + 4; r += 0.8) cells.push({ x: r * Math.sin(a), y: a * 3, z: R - r * Math.cos(a) })
    const l = middleLine(cells)
    expect(axisLength(l)).toBeGreaterThan(195); expect(axisLength(l)).toBeLessThan(216)
    for (const p of l) expect(Math.abs(Math.hypot(p.x, R - p.z) - R)).toBeLessThan(1.2)
    expect(Math.abs(l[l.length - 1].y - l[0].y)).toBeGreaterThan(3.7)
  })
  it('is one axis for the files of one bore, said by the alignment', () => {
    const axes = tunnelAxes([
      { id: 'structure', modelIds: ['structure', 'road', 'fans'], boreLines: [straight.slice(20)] },
      { id: 'road', modelIds: ['structure', 'road', 'fans'], alignments: [{ points: straight.map((p) => ({ ...p, z: 0.4 })), startPkM: 1200 }] },
    ])
    expect(axes).toHaveLength(1)
    expect(axes[0]).toMatchObject({ modelIds: ['structure', 'road', 'fans'], startPkM: 1200 })
    expect(axes[0].points).toHaveLength(51)
  })
  it('takes the part of a long road that goes with the tunnel, at its own station', () => {
    const road = line(501, (s) => ({ x: s, y: 0, z: 0 })), [a] = tunnelAxes([{ id: 'a', boreLines: [road.slice(200, 250)], alignments: [{ points: road, startPkM: 5000 }] }])
    expect(a.points[0].x).toBeCloseTo(700, -1); expect(a.startPkM).toBeCloseTo(5000 + a.points[0].x)
    expect(axisLength(a.points)).toBeLessThan(410)
  })
  it('keeps twin tubes apart, and says no stationing nobody gave', () => {
    const axes = tunnelAxes([{ id: 'a', boreLines: [straight, straight.map((p) => ({ ...p, z: 18 }))] }])
    expect(axes.map((a) => a.id)).toEqual(['a', 'a#2'])
    expect(axes.every((a) => a.startPkM === null)).toBe(true)
  })
  it('leaves out an alignment that goes through no tunnel of the models', () => {
    const axes = tunnelAxes([{ id: 'a', boreLines: [straight], alignments: [{ points: straight.map((p) => ({ ...p, z: 300 })), startPkM: 0 }] }])
    expect(axes).toHaveLength(1)
    expect(offAxis(axes[0].points, 40, 0)).toBeLessThan(0.1)
  })
})
