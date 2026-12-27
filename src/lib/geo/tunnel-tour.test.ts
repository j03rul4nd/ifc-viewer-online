import { describe, expect, it } from 'vitest'
import { alongTunnel, atMetre, chainage, marks, openSide, systemOf, tourCamera, tourPaint, tradeOf } from './tunnel-tour'

const line = [{ x: 0, y: 0, z: 0 }, { x: 100, y: 2, z: 0 }, { x: 100, y: 2, z: 100 }]

describe('travelling a tunnel', () => {
  it('knows the system of an element by its class', () => {
    for (const [c, s] of [['IFCLIGHTFIXTURE', 'electrical'], ['IfcCableCarrierSegment', 'electrical'], ['IFCFAN', 'ventilation'], ['IFCPIPESEGMENT', 'water'], ['IFCSIGNAL', 'safety'], ['IFCPAVEMENT', 'road'], ['IFCWALL', 'structure'], ['IFCBUILDINGELEMENTPROXY', 'structure']]) expect(systemOf(c)).toBe(s)
    for (const c of ['IFCSPACE', 'IFCPIPESEGMENTTYPE', 'IFCALIGNMENTSEGMENT', 'IFCREFERENT', 'IFCMATERIALLAYER', 'IFCPROPERTYSET']) expect(systemOf(c)).toBeNull()
  })
  it('keeps the file of one trade together, and takes one with everything apart', () => {
    const safety = tradeOf(new Map([['IFCSIGN', 41], ['IFCSIGNAL', 18], ['IFCPIPESEGMENT', 34], ['IFCMEMBER', 7]]), 'tunnel-safety.ifc')
    expect(safety).toBe('safety')
    expect(systemOf('IFCPIPESEGMENT', safety)).toBe('safety')
    expect(tradeOf(new Map([['IFCBUILDINGELEMENTPROXY', 300]]), 'T2_VENTILACION_r03.ifc')).toBe('ventilation')
    expect(tradeOf(new Map([['IFCLIGHTFIXTURE', 104], ['IFCPAVEMENT', 4], ['IFCWALL', 20]]), 'Road tunnel.ifc')).toBeNull()
    // The lamps somebody left in the file of the walls are still lamps.
    expect(systemOf('IFCLIGHTFIXTURE', 'structure')).toBe('electrical')
  })
  it('finds the place so many metres in, and stays on the line at both ends', () => {
    expect(atMetre(line, 50).p.x).toBeCloseTo(50, 0)
    expect(atMetre(line, 150).p.z).toBeCloseTo(50, 0)
    expect(atMetre(line, 9999).p).toEqual(line[2])
    expect(atMetre(line, -5).p).toEqual(line[0])
  })
  it('writes the chainage as the road does, and only when the files give one', () => {
    expect(chainage(12340)).toBe('12+340')
    expect(chainage(7)).toBe('0+007')
    expect(marks(200, 12340).map((m) => m.text)).toEqual(['12+350', '12+375', '12+400', '12+425', '12+450', '12+475', '12+500', '12+525'])
    expect(marks(200, null)[0]).toEqual({ m: 0, text: '0' })
    for (const l of [30, 87, 400, 2300, 14_000]) { const n = marks(l, 0).length; expect(n).toBeGreaterThan(2); expect(n).toBeLessThan(10) }
  })
  it('takes the files that run along it, and leaves the house beside the road', () => {
    expect(alongTunnel(line, { center: { x: 50, z: 50 }, size: { x: 110, z: 110 } })).toBe(true)
    expect(alongTunnel(line, { center: { x: 30, z: 2 }, size: { x: 20, z: 10 } })).toBe(true)
    expect(alongTunnel(line, { center: { x: 20, z: 80 }, size: { x: 30, z: 30 } })).toBe(false)
  })
  it('paints one system strongly and leaves something to see it against', () => {
    expect(tourPaint('ventilation', 'open', null)).toBeNull()
    expect(tourPaint('structure', 'open', null)!.opacity).toBeLessThan(0.2)
    expect(tourPaint('ventilation', 'open', 'ventilation')!.opacity).toBe(1)
    expect(tourPaint('road', 'open', 'ventilation')!.opacity).toBe(1)
    expect(tourPaint('road', 'open', 'water')!.opacity).toBeLessThan(0.5)
    // Inside, a wall that is see-through leaves one in the sky.
    expect(tourPaint('structure', 'inside', 'electrical')).toBeNull()
    expect(tourPaint('water', 'inside', 'electrical')!.opacity).toBeLessThan(0.2)
  })
  it('looks ahead from the right-hand lane, also at the end', () => {
    const c = tourCamera(line, 20, 'inside')
    expect(c.target.x).toBeGreaterThan(c.eye.x + 10)
    expect(c.eye.z).toBeGreaterThan(0.5)
    const e = tourCamera(line, 200, 'inside')
    expect(Math.hypot(e.target.x - e.eye.x, e.target.z - e.eye.z)).toBeGreaterThan(8)
    expect(tourCamera(line, 20, 'open').eye.y).toBeGreaterThan(10)
  })
  it('looks into the open hill from its lower side, over the ground there', () => {
    // The hill climbs to +z, which is the right-hand side of a line along +x.
    const hill = (_x: number, z: number): number => z
    const straight = [{ x: 0, y: 0, z: 0 }, { x: 200, y: 0, z: 0 }]
    expect(openSide(straight, hill)).toBe(-1)
    expect(tourCamera(straight, 50, 'open', -1, hill).eye.z).toBeLessThan(0)
    expect(tourCamera(straight, 50, 'open', 1, hill).eye.y).toBeCloseTo(28)
    expect(tourCamera(straight, 50, 'open', 1, () => 200).eye.y).toBe(15)
  })
})
