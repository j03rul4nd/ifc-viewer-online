import { describe, expect, it } from 'vitest'
import { alongTunnel, atMetre, chainage, marks, systemOf, tourCamera } from './tunnel-tour'

const line = [{ x: 0, y: 0, z: 0 }, { x: 100, y: 2, z: 0 }, { x: 100, y: 2, z: 100 }]

describe('travelling a tunnel', () => {
  it('knows the system of an element by its class, and by its file when the class says nothing', () => {
    expect(systemOf('IFCLIGHTFIXTURE')).toBe('electrical')
    expect(systemOf('IfcCableCarrierSegment')).toBe('electrical')
    expect(systemOf('IFCFAN')).toBe('ventilation')
    expect(systemOf('IFCPIPESEGMENT')).toBe('water')
    expect(systemOf('IFCSIGNAL')).toBe('safety')
    expect(systemOf('IFCPAVEMENT')).toBe('road')
    expect(systemOf('IFCWALL', 'tunnel-structure.ifc')).toBe('structure')
    expect(systemOf('IFCBUILDINGELEMENTPROXY', 'T2_VENTILACION_r03.ifc')).toBe('ventilation')
    expect(systemOf('IFCBUILDINGELEMENTPROXY', 'tunnel-electrical.ifc')).toBe('electrical')
    // The bracket that carries a fan is in the fans' file.
    expect(systemOf('IFCMEMBER', 'tunnel-ventilation.ifc')).toBe('ventilation')
    expect(systemOf('IFCBUILDINGELEMENTPROXY', 'model.ifc')).toBe('structure')
    expect(systemOf('IFCSPACE', 'model.ifc')).toBeNull()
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
  it('looks ahead from the right-hand lane, also at the end', () => {
    const c = tourCamera(line, 20, 'inside')
    expect(c.target.x).toBeGreaterThan(c.eye.x + 10)
    expect(c.eye.z).toBeGreaterThan(0.5)
    const e = tourCamera(line, 200, 'inside')
    expect(Math.hypot(e.target.x - e.eye.x, e.target.z - e.eye.z)).toBeGreaterThan(8)
    expect(tourCamera(line, 20, 'open').eye.y).toBeGreaterThan(10)
  })
})
