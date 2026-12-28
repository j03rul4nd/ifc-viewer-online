import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { jitterLens, jitterOf, StillSampler, stillSamplesFor, STILL_SAMPLES, STILL_MAX_PIXELS } from './still-image'
import { ACTIVE_MS, FrameGate } from './render-governor'

const quiet = { still: true, changed: false, lively: false }
const water = { still: true, changed: false, lively: true }
const change = { still: true, changed: true, lively: false }
const moving = { still: false, changed: true, lively: false }
const CENTRE = { x: 0, y: 0 }

describe('jitterOf', () => {
  it('starts at the centre, so the first still frame is the one always drawn', () => {
    expect(jitterOf(0)).toEqual({ x: 0, y: 0 })
  })
  it('stays inside the pixel and spreads over it', () => {
    const all = Array.from({ length: STILL_SAMPLES }, (_, i) => jitterOf(i + 1))
    for (const j of all) { expect(Math.abs(j.x)).toBeLessThanOrEqual(0.5); expect(Math.abs(j.y)).toBeLessThanOrEqual(0.5) }
    const mean = all.reduce((a, j) => ({ x: a.x + j.x / all.length, y: a.y + j.y / all.length }), { x: 0, y: 0 })
    // Off centre the averaged picture would sit beside the first one: a jump.
    expect(Math.hypot(mean.x, mean.y)).toBeLessThan(0.06)
    expect(new Set(all.map((j) => `${j.x},${j.y}`)).size).toBe(STILL_SAMPLES)
  })
})

describe('StillSampler', () => {
  /** n drawings; what each was for. */
  const run = (s: StillSampler, n: number, input = quiet) => Array.from({ length: n }, () => {
    const by = s.begin(input)
    return { by, step: by ? s.end() : null }
  })

  it('costs nothing while the camera moves', () => {
    const s = new StillSampler()
    expect(s.begin(moving)).toBeNull()
    expect(s.wantsMore).toBe(false)
  })
  it('gives every sample the same share, then takes one reference and holds', () => {
    const s = new StillSampler()
    const all = run(s, STILL_SAMPLES)
    let mean = 0
    all.forEach(({ step }, k) => {
      if (step?.kind !== 'sample') throw new Error('not a sample')
      expect(step.weight).toBeCloseTo(1 / (k + 1), 10)
      expect(step.clamp).toBe(false)
      expect(step.show).toBe(k > 0)
      mean += (k + 1 - mean) * step.weight
    })
    expect(mean).toBeCloseTo((STILL_SAMPLES + 1) / 2, 10)
    expect(s.wantsMore).toBe(true)
    expect(run(s, 1)[0]).toEqual({ by: CENTRE, step: { kind: 'reference' } })
    expect(s.wantsMore).toBe(false)
  })
  it('never moves a held picture: still things must not shimmer', () => {
    for (const input of [quiet, water]) {
      const s = new StillSampler()
      run(s, STILL_SAMPLES + 1, input)
      for (const d of run(s, 300, input)) expect(d).toEqual({ by: CENTRE, step: { kind: 'hold' } })
      expect(s.wantsMore).toBe(false)
    }
  })
  it('clamps the samples taken over moving water', () => {
    const s = new StillSampler()
    const [first, second] = run(s, 2, water)
    expect(first.step).toMatchObject({ clamp: false, show: false })
    expect(second.step).toMatchObject({ clamp: true, show: true })
  })
  it('starts again from a plain frame when the camera moves', () => {
    const s = new StillSampler()
    run(s, 40)
    s.begin(moving)
    expect(run(s, 1)[0]).toEqual({ by: CENTRE, step: { kind: 'sample', weight: 1, clamp: false, show: false } })
  })
  it('makes the picture again once a change is over, without a blink', () => {
    const s = new StillSampler()
    run(s, STILL_SAMPLES + 5)
    // While it changes, the held picture lets the new pixels through.
    for (const d of run(s, 20, change)) expect(d.step).toEqual({ kind: 'hold' })
    const again = run(s, 1)[0].step
    expect(again).toMatchObject({ kind: 'sample', clamp: true, show: true })
    expect((again as { weight: number }).weight).toBeLessThan(0.5)
    expect(s.wantsMore).toBe(true)
    const rest = run(s, STILL_SAMPLES)
    expect(rest.some((d) => d.step?.kind === 'reference')).toBe(true)
    expect(rest[rest.length - 1].step).toEqual({ kind: 'hold' })
  })
  it('is off when a screen gets no samples', () => {
    expect(new StillSampler(0).begin(quiet)).toBeNull()
  })
})

describe('stillSamplesFor', () => {
  it('spends less on phones and nothing after a crash or on a huge canvas', () => {
    expect(stillSamplesFor(1600 * 900, false, false)).toBe(STILL_SAMPLES)
    expect(stillSamplesFor(600 * 1300, true, false)).toBeLessThan(STILL_SAMPLES)
    expect(stillSamplesFor(1600 * 900, false, true)).toBe(0)
    expect(stillSamplesFor(1600 * 900, false, false, 454e6)).toBe(4)
    expect(stillSamplesFor(STILL_MAX_PIXELS + 1, false, false)).toBe(0)
  })
})

describe('jitterLens', () => {
  const cams = (): THREE.Camera[] => {
    const p = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000)
    const shifted = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000)
    shifted.setViewOffset(1600, 900, 180, 0, 1600, 900)
    const o = new THREE.OrthographicCamera(-80, 80, 45, -45, 0.1, 500)
    for (const c of [p, shifted, o]) { c.position.set(10, 20, 30); c.lookAt(0, 0, 0); c.updateMatrixWorld() }
    return [p, shifted, o]
  }
  it('moves every point by the same part of a pixel, at any depth', () => {
    for (const cam of cams()) {
      for (const pt of [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-40, 3, -120)]) {
        const a = pt.clone().project(cam)
        const undo = jitterLens(cam, { x: 0.25, y: -0.5 }, 1600, 900)
        const b = pt.clone().project(cam)
        undo()
        expect((b.x - a.x) * 800).toBeCloseTo(0.25, 4)
        expect((b.y - a.y) * 450).toBeCloseTo(-0.5, 4)
      }
    }
  })
  it('leaves the camera exactly as it was', () => {
    for (const cam of cams()) {
      const before = [...cam.projectionMatrix.elements, ...cam.projectionMatrixInverse.elements]
      jitterLens(cam, { x: 0.3, y: 0.1 }, 1600, 900)()
      expect([...cam.projectionMatrix.elements, ...cam.projectionMatrixInverse.elements]).toEqual(before)
    }
  })
})

// A pipe of a model arrived between the last sample and the reference, after a frame slower than a wake:
// both later drawings agreed on it, so the old picture, without the pipe, stayed on screen in its shape.
it('makes the picture again when something came right before its reference, however slow that frame was', () => {
  for (const samples of [STILL_SAMPLES, stillSamplesFor(2e6, false, false, 500e6)]) {
    const gate = new FrameGate(0), sampler = new StillSampler(samples)
    let t = 10_000
    const draw = () => { expect(gate.shouldRender(t, false, 0)).toBe(true); sampler.begin({ still: true, changed: gate.news, lively: false }); return sampler.end().kind }
    for (let i = 0; i < samples; i++, t += 16) expect(draw()).toBe('sample')
    gate.wake(t)
    t += ACTIVE_MS + 200
    // Into the mean, held inside what this drawing shows; no reference until the news is in it.
    expect(draw()).toBe('sample')
    t += 16
    expect(draw()).toBe('sample')
    expect(sampler.wantsMore).toBe(true)
  }
})

it('takes no reference while parts keep arriving, and takes it once they stop', () => {
  const s = new StillSampler(4)
  for (let i = 0; i < 40; i++) {
    s.begin(change)
    const step = s.end()
    expect(step.kind).toBe('sample')
    if (i > 0) expect(step).toMatchObject({ clamp: true, show: true })
  }
  const after = Array.from({ length: 4 }, () => { s.begin(quiet); return s.end().kind })
  expect(after).toContain('reference')
  expect(after[after.length - 1]).toBe('hold')
})
