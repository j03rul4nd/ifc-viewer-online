import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { GeomsFbUtils } from '@thatopen/fragments'
import { installFastShells, type Shell, type ShellInput, type ShellUtils } from './shell-data'

// The engine's helpers are static methods that call each other through `this`:
// a copy of them stays the original while another copy is replaced.
function copyOfEngine(): ShellUtils {
  const copy: Record<string, unknown> = {}
  for (const key of Object.getOwnPropertyNames(GeomsFbUtils)) {
    if (!['length', 'name', 'prototype'].includes(key)) copy[key] = (GeomsFbUtils as unknown as Record<string, unknown>)[key]
  }
  return copy as unknown as ShellUtils
}
const original = copyOfEngine()
const fast = copyOfEngine()
const slowPath = vi.fn(original.getShellData)
fast.getShellData = slowPath
installFastShells(fast)

const SETTINGS = { threshold: 3000, precision: 1e6, normalPrecision: 1e7, planePrecision: 1000, faceThreshold: 0.6 }

function run(u: ShellUtils, input: ShellInput) {
  try {
    const s: Shell = u.getShellData(input)
    return JSON.stringify({ ...s, profiles: [...s.profiles], holes: [...s.holes] })
  } catch (e) { return String(e) }
}
function input(geometry: THREE.BufferGeometry, over: Partial<ShellInput> = {}): ShellInput {
  const flat = geometry.index ? geometry : geometry.clone()
  const position = flat.getAttribute('position').array as Float32Array
  const index = flat.index ? new Uint32Array(flat.index.array) : Uint32Array.from({ length: position.length / 3 }, (_, i) => i)
  return { position, normals: flat.getAttribute('normal').array as Float32Array, index, raw: false, settings: SETTINGS, ...over }
}
function same(i: ShellInput): string {
  const expected = run(original, i)
  expect(run(fast, i)).toBe(expected)
  return expected
}
const plate = (holes: number): THREE.BufferGeometry => {
  const shape = new THREE.Shape([[0, 0], [holes + 1, 0], [holes + 1, 2], [0, 2]].map(([x, y]) => new THREE.Vector2(x, y)))
  for (let h = 0; h < holes; h++) shape.holes.push(new THREE.Path().absarc(h + 1, 1, 0.3, 0, Math.PI * 2))
  return new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false, curveSegments: 6 })
}

describe('installFastShells', () => {
  it('builds the same shells as the engine, without its slow path', () => {
    slowPath.mockClear()
    const shapes = [
      new THREE.BoxGeometry(1, 2, 3), new THREE.BoxGeometry(1, 2, 3, 4, 3, 2), new THREE.PlaneGeometry(3, 3, 12, 12),
      new THREE.CylinderGeometry(1, 1, 4, 32), new THREE.CylinderGeometry(1, 0.4, 4, 24, 3), new THREE.TorusGeometry(2, 0.5, 12, 24),
      new THREE.SphereGeometry(1, 24, 16), new THREE.IcosahedronGeometry(2, 3), plate(0), plate(1), plate(9),
    ]
    let withHoles = 0
    for (const shape of shapes) if (!same(input(shape)).includes('"holes":[]')) withHoles++
    expect(withHoles).toBeGreaterThan(1)
    expect(slowPath).not.toHaveBeenCalled()
  })

  it('agrees on shapes too big to outline, raw ones and categories with their own angle', () => {
    const big = input(new THREE.SphereGeometry(1, 70, 60))
    expect(big.position.length / 3).toBeGreaterThan(SETTINGS.threshold)
    same(big)
    same(input(new THREE.TorusGeometry(2, 0.5, 12, 24), { raw: true }))
    const settings = { ...SETTINGS, categoryFaceThresholds: new Map([[7, 0.95]]) }
    same(input(new THREE.CylinderGeometry(1, 1, 4, 12), { settings, category: 7 }))
    same(input(new THREE.CylinderGeometry(1, 1, 4, 12), { settings, category: 7, raw: true }))
  })

  it('agrees on broken geometry, errors included', () => {
    // Triangles thrown at random over a small grid: shared, repeated, crossed and degenerate.
    let seed = 7
    const next = (n: number): number => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
    const seen = new Set<string>()
    for (let round = 0; round < 2500; round++) {
      const side = 2 + next(4), flat = next(3) > 0
      const position: number[] = [], normals: number[] = []
      for (let v = 0; v < 6 + next(30); v++) {
        position.push(next(side) - 1, next(side) - 1, flat ? 0 : next(side))
        normals.push(...(flat ? [0, 0, 1] : [[1, 0, 0], [0, 1, 0], [0, 0, -1]][next(3)]))
      }
      const index = Uint32Array.from({ length: 3 * (1 + next(40)) }, () => next(position.length / 3))
      const out = same({ position: new Float32Array(position), normals: new Float32Array(normals), index, raw: next(9) === 0, settings: SETTINGS })
      seen.add(out.startsWith('{') ? 'shell' : out)
    }
    expect(seen.has('shell')).toBe(true)
    same(input(new THREE.BoxGeometry(1, 1, 1), { position: new Float32Array(72).fill(NaN) }))
    same(input(new THREE.BoxGeometry(1, 1, 1), { position: new Float32Array(72) }))
  })

  it('leaves an engine without these helpers alone', () => {
    expect(() => installFastShells(undefined)).not.toThrow()
    const other = { getShellData: () => 1 }
    installFastShells(other)
    expect(other.getShellData()).toBe(1)
  })
})
