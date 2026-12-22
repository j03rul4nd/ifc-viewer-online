import { describe, it, expect } from 'vitest'
import { modelNearScan, scanNeedsFraming } from './pc-framing'

const box = (x0: number, x1: number) => ({ min: { x: x0, y: x0, z: x0 }, max: { x: x1, y: x1, z: x1 } })

describe('scanNeedsFraming', () => {
  it('frames a 1 km tile around a 20 m building (camera would sit inside the scan)', () => {
    expect(scanNeedsFraming(box(-500, 500), box(-10, 10))).toBe(true)
  })
  it('frames a scan that lies away from the model', () => {
    expect(scanNeedsFraming(box(100, 120), box(-10, 10))).toBe(true)
  })
  it('keeps the camera for a detail scan inside the model', () => {
    expect(scanNeedsFraming(box(-5, 5), box(-10, 10))).toBe(false)
  })
  it('frames when there is no model; never without a scan', () => {
    expect(scanNeedsFraming(box(0, 1), null)).toBe(true)
    expect(scanNeedsFraming(null, box(0, 1))).toBe(false)
  })
})

describe('modelNearScan', () => {
  const box = (x0: number, x1: number) => ({ min: { x: x0, y: 0, z: 0 }, max: { x: x1, y: 10, z: 10 } })
  it('includes an overlapping or adjacent model', () => {
    expect(modelNearScan(box(0, 1000), box(400, 420))).toBe(true)
    expect(modelNearScan(box(0, 1000), box(1100, 1120))).toBe(true)
  })
  it('leaves out a model far from the tile', () => {
    expect(modelNearScan(box(0, 1000), box(5000, 5020))).toBe(false)
  })
})
