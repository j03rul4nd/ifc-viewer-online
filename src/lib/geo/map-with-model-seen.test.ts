import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { ASK_CLOSED_MS, ASK_OPEN_MS, covered, opaqueTiles, SeenJudge, type Pose } from './map-with-model-seen'

const at = (x = 0, deg = 0): Pose => ({ x, y: 2, z: 0, dx: Math.sin((deg * Math.PI) / 180), dy: 0, dz: -Math.cos((deg * Math.PI) / 180) })

describe('is the city to be seen', () => {
  it('leaves it out only when the model covered everything twice, and only on the move', () => {
    const j = new SeenJudge()
    expect(j.hides(at(), true, true)).toBe(false)
    j.answer(true, at())
    expect(j.hides(at(), true, true)).toBe(false)
    j.answer(true, at())
    expect(j.hides(at(), true, true)).toBe(true)
    expect(j.hides(at(), true, false)).toBe(false)   // at rest everything is drawn
  })
  it('one sample of daylight brings it back', () => {
    const j = new SeenJudge()
    j.answer(true, at()); j.answer(true, at()); j.answer(false, at())
    expect(j.hides(at(), true, true)).toBe(false)
  })
  it('an answer is for its own place and heading', () => {
    const j = new SeenJudge()
    j.answer(true, at()); j.answer(true, at())
    expect(j.hides(at(0.3, 4), true, true)).toBe(true)
    expect(j.hides(at(0, 9), true, true)).toBe(false)
    expect(j.hides(at(2), true, true)).toBe(false)
  })
  it('is not asked outside, at rest, or more often than needed', () => {
    const j = new SeenJudge()
    expect(j.due(0, false, true)).toBe(false)
    expect(j.due(0, true, false)).toBe(false)
    expect(j.due(0, true, true)).toBe(true)
    j.asked(0)
    expect(j.due(ASK_CLOSED_MS + 1, true, true)).toBe(false)
    expect(j.due(ASK_OPEN_MS + 1, true, true)).toBe(true)
    j.answer(true, at())
    expect(j.due(ASK_CLOSED_MS + 1, true, true)).toBe(true)
  })
  it('a picture with one half-covered pixel is open', () => {
    const p = new Uint8Array(16).fill(255)
    expect(covered(p)).toBe(true)
    p[7] = 191
    expect(covered(p)).toBe(false)
  })
  it('glass, lines and hidden parts stop nobody', () => {
    const root = new THREE.Group(), g = new THREE.BoxGeometry()
    const wall = new THREE.Mesh(g, [new THREE.MeshLambertMaterial()] as unknown as THREE.Material)
    const glass = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.4 }))
    const lines = new THREE.Mesh(g, new THREE.ShaderMaterial())
    const gone = new THREE.Mesh(g, new THREE.MeshLambertMaterial()); gone.visible = false
    root.add(wall, glass, lines, gone)
    expect(opaqueTiles(root)).toEqual([wall])
  })
})
