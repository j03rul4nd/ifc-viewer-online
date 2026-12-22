import { describe, it, expect } from 'vitest'
import { applyEasing, EASINGS } from './easing'
import { shotPoseAt, keyframePoseAt, slerp, quatLookAt, forwardOf, defaultFlyPoses, type Shot, type Bounds } from './path'
import { sampleSequence, sequenceDuration, shotStarts, titleAlpha, frameTimes, type Sequence } from './sequence'
import { valueAt, applyTracks, registerCinematicLayer, withRegisteredLayers, type Fadeable } from './tracks'
import { buildTemplate, TEMPLATE_IDS, epochRoles } from './templates'
import { vignetteRadii } from './overlay'
import { applyPresentationLook, BLACK_BACKGROUND } from './look'
import { ifcModelFadeable } from './adapters'

const B: Bounds = { center: { x: 0, y: 5, z: 0 }, size: { x: 20, y: 10, z: 10 } }
const dist = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

describe('easing', () => {
  it('maps 0→0 and 1→1 and is monotonic', () => {
    for (const e of EASINGS) {
      expect(applyEasing(e, 0)).toBeCloseTo(0)
      expect(applyEasing(e, 1)).toBeCloseTo(1)
      let prev = -1
      for (let i = 0; i <= 100; i++) {
        const v = applyEasing(e, i / 100)
        expect(v).toBeGreaterThanOrEqual(prev - 1e-12)
        prev = v
      }
    }
  })
  it('clamps out-of-range input', () => {
    expect(applyEasing('smooth', -1)).toBe(0)
    expect(applyEasing('smooth', 2)).toBe(1)
    expect(applyEasing('easeInOutCubic', 0.5)).toBeCloseTo(0.5)
  })
})

describe('camera paths', () => {
  it('orbit keeps distance and sweeps the heading', () => {
    const s: Shot = { type: 'orbit', duration: 4, easing: 'linear', params: { headingDeg: 0, sweepDeg: 90, elevationDeg: 0 } }
    const p0 = shotPoseAt(s, B, 16 / 9, 0), p5 = shotPoseAt(s, B, 16 / 9, 0.5), p1 = shotPoseAt(s, B, 16 / 9, 1)
    expect(dist(p0.position, B.center)).toBeCloseTo(dist(p1.position, B.center), 5)
    expect(p0.position.x).toBeCloseTo(0, 5)
    expect(p0.position.z).toBeGreaterThan(0)
    expect(p1.position.z).toBeCloseTo(0, 5)
    expect(p1.position.x).toBeGreaterThan(0)
    expect(Math.atan2(p5.position.x, p5.position.z) * 180 / Math.PI).toBeCloseTo(45, 5)
    expect(p5.target).toEqual(B.center)
  })
  it('pushIn gets closer, pullBack gets further', () => {
    const push: Shot = { type: 'pushIn', duration: 3, easing: 'smooth' }
    const pull: Shot = { type: 'pullBack', duration: 3, easing: 'smooth' }
    const d = (s: Shot, t: number) => dist(shotPoseAt(s, B, 9 / 16, t).position, B.center)
    expect(d(push, 0)).toBeGreaterThan(d(push, 0.5))
    expect(d(push, 0.5)).toBeGreaterThan(d(push, 1))
    expect(d(pull, 0)).toBeLessThan(d(pull, 0.5))
    expect(d(pull, 0.5)).toBeLessThan(d(pull, 1))
  })
  it('vertical frames stand further back than horizontal ones', () => {
    const s: Shot = { type: 'hold', duration: 1, easing: 'linear' }
    expect(dist(shotPoseAt(s, B, 9 / 16, 0).position, B.center)).toBeGreaterThan(dist(shotPoseAt(s, B, 16 / 9, 0).position, B.center))
  })
  it('hold does not move; dolly slides laterally', () => {
    const h: Shot = { type: 'hold', duration: 1, easing: 'linear' }
    expect(shotPoseAt(h, B, 1, 0)).toEqual(shotPoseAt(h, B, 1, 1))
    const d: Shot = { type: 'dolly', duration: 1, easing: 'linear' }
    const a = shotPoseAt(d, B, 1, 0), m = shotPoseAt(d, B, 1, 0.5), b = shotPoseAt(d, B, 1, 1)
    expect(dist(m.target, B.center)).toBeCloseTo(0, 5)
    expect(dist(a.target, b.target)).toBeGreaterThan(1)
  })
  it('flyPath passes through the given poses', () => {
    const poses = defaultFlyPoses(B, 5)
    const s: Shot = { type: 'flyPath', duration: 5, easing: 'linear', params: { poses } }
    expect(dist(shotPoseAt(s, B, 1, 0).position, poses[0].position)).toBeCloseTo(0, 5)
    expect(dist(shotPoseAt(s, B, 1, 1).position, poses[4].position)).toBeCloseTo(0, 5)
  })
  it('quatLookAt points local −Z at the target', () => {
    const eye = { x: 3, y: 4, z: 12 }
    const f = forwardOf(quatLookAt(eye, B.center))
    const want = { x: -3, y: 1, z: -12 }
    const l = Math.hypot(want.x, want.y, want.z)
    expect(f.x).toBeCloseTo(want.x / l, 5)
    expect(f.y).toBeCloseTo(want.y / l, 5)
    expect(f.z).toBeCloseTo(want.z / l, 5)
  })
})

describe('sequence timing', () => {
  const seq: Sequence = {
    shots: [
      { type: 'orbit', duration: 2, easing: 'linear' },
      { type: 'pushIn', duration: 3, easing: 'linear' },
      { type: 'hold', duration: 1, easing: 'linear' },
    ],
    transitions: [{ kind: 'cut', duration: 0 }, { kind: 'crossfade', duration: 1 }],
    tracks: [],
  }
  it('sums durations and starts', () => {
    expect(sequenceDuration(seq)).toBe(6)
    expect(shotStarts(seq)).toEqual([0, 2, 5])
    expect(frameTimes(seq, 30)).toHaveLength(180)
    expect(frameTimes(seq, 30)[30]).toBeCloseTo(1)
  })
  it('locates shots and local progress', () => {
    expect(sampleSequence(seq, 0).primary).toEqual({ index: 0, t: 0 })
    expect(sampleSequence(seq, 1).primary).toEqual({ index: 0, t: 0.5 })
    expect(sampleSequence(seq, 2).primary.index).toBe(1)
    expect(sampleSequence(seq, 2).secondary).toBeUndefined() // a cut
    expect(sampleSequence(seq, 6).primary).toEqual({ index: 2, t: 1 })
  })
  it('cross-fades across the boundary', () => {
    const before = sampleSequence(seq, 4.4)
    expect(before.secondary).toBeUndefined()
    const mid = sampleSequence(seq, 5)
    expect(mid.primary.index).toBe(1)
    expect(mid.secondary?.index).toBe(2)
    expect(mid.secondary?.alpha).toBeCloseTo(0.5)
    expect(sampleSequence(seq, 4.6).secondary!.alpha).toBeLessThan(sampleSequence(seq, 5.4).secondary!.alpha)
  })
  it('title card fades in and out', () => {
    const title = { text: 'RESULT', from: 2, to: 4, fade: 1 }
    expect(titleAlpha(title, 0.5)).toBe(0)
    expect(titleAlpha(title, 1.5)).toBeCloseTo(0.5)
    expect(titleAlpha(title, 3)).toBe(1)
    expect(titleAlpha(title, 5.5)).toBe(0)
    expect(titleAlpha({ ...title, text: ' ' }, 3)).toBe(0)
  })
})

describe('opacity tracks', () => {
  it('interpolates and holds outside the keys', () => {
    const keys = [{ t: 1, v: 0 }, { t: 3, v: 1, ease: 'linear' as const }]
    expect(valueAt(keys, 0)).toBe(0)
    expect(valueAt(keys, 2)).toBeCloseTo(0.5)
    expect(valueAt(keys, 9)).toBe(1)
    expect(valueAt([], 1)).toBe(1)
  })
  it('drives registered layers by role and skips missing ones', () => {
    const log: number[] = []
    const reveal: number[] = []
    const layer: Fadeable = { setOpacity: (v) => log.push(v), setRevealProgress: (v) => reveal.push(v) }
    applyTracks([
      { role: 'ifc', channel: 'opacity', keys: [{ t: 0, v: 0 }, { t: 2, v: 1, ease: 'linear' }] },
      { role: 'ifc', channel: 'reveal', keys: [{ t: 0, v: 0.25 }] },
      { role: 'splat', channel: 'opacity', keys: [{ t: 0, v: 1 }] },
    ], { ifc: [layer] }, 1)
    expect(log).toEqual([0.5])
    expect(reveal).toEqual([0.25])
  })
  it('external layers plug in through the registry', () => {
    const l: Fadeable = { setOpacity: () => {} }
    const off = registerCinematicLayer('splat', l)
    expect(withRegisteredLayers({}).splat).toContain(l)
    off()
    expect(withRegisteredLayers({}).splat).toBeUndefined()
  })
  it('IFC adapter clamps to the viewer floor, skips tiny changes and restores', () => {
    const calls: string[] = []
    const host = { setModelOpacity: (o: number, id?: string) => calls.push(`o:${o}:${id}`), setModelVisible: (id: string, v: boolean) => calls.push(`v:${v}:${id}`) }
    const f = ifcModelFadeable(host, 'm1')
    f.setOpacity(0); f.setOpacity(0.5); f.setOpacity(0.51); f.restore?.()
    expect(calls).toEqual(['o:0.02:m1', 'o:0.5:m1', 'o:1:m1'])
  })
})

describe('templates', () => {
  const all = new Set(['ifc', 'points', 'splat', 'frustums'] as const)
  it.each(TEMPLATE_IDS)('%s fills the requested duration and works with IFC only', (id) => {
    const seq = buildTemplate(id, { duration: 12, bounds: B, roles: new Set(['ifc']), title: 'Result' })
    expect(sequenceDuration(seq)).toBeCloseTo(12)
    const rich = buildTemplate(id, { duration: 12, bounds: B, roles: all })
    expect(sequenceDuration(rich)).toBeCloseTo(12)
  })
  it('drone reveal opens the vignette and closes it on the island', () => {
    const seq = buildTemplate('droneReveal', { duration: 20, bounds: B, roles: all })
    expect(valueAt(seq.vignette!, 0)).toBeLessThanOrEqual(0.5)
    expect(valueAt(seq.vignette!, 12)).toBeGreaterThan(0.9)
    for (let t = 0; t <= 20; t += 0.5) expect(valueAt(seq.vignette!, t)).toBeLessThan(1.4)
    expect(valueAt(seq.vignette!, 20)).toBeLessThanOrEqual(0.5)
    const splat = seq.tracks.find((t) => t.role === 'splat')!
    expect(valueAt(splat.keys, 2)).toBe(0)
    expect(valueAt(splat.keys, 15)).toBe(1)
  })
  it('before/after picks epochs, else reality vs BIM', () => {
    expect(epochRoles(new Set(['epochA', 'epochB', 'ifc']))).toEqual(['epochA', 'epochB'])
    expect(epochRoles(new Set(['splat', 'ifc']))).toEqual(['splat', 'ifc'])
    expect(epochRoles(new Set(['ifc']))).toEqual([null, null])
  })
})

describe('look + overlay', () => {
  it('vignette radii scale with the frame', () => {
    const r = vignetteRadii(1080, 1920, 1)
    expect(r.outer).toBeCloseTo(Math.hypot(1080, 1920) / 2)
    expect(r.inner).toBeLessThan(r.outer)
  })
  it('presentation look goes black and restores once', () => {
    const calls: unknown[] = []
    const prev = { preset: 'studio' as const, mode: 'gradient' as const, top: '#111111', bottom: '#222222' }
    const restore = applyPresentationLook({ setGridVisible: (v) => { calls.push(['grid', v]); return true }, setBackground: (b) => calls.push(b) }, prev)
    restore(); restore()
    expect(calls).toEqual([['grid', false], BLACK_BACKGROUND, ['grid', true], prev])
  })
})

describe('user keyframes', () => {
  const keys = [
    { position: { x: 0, y: 5, z: 30 }, target: { x: 0, y: 5, z: 0 }, fovDeg: 40 },
    { position: { x: 30, y: 10, z: 0 }, target: { x: 0, y: 5, z: 0 }, fovDeg: 50 },
    { position: { x: 0, y: 15, z: -30 }, target: { x: 0, y: 0, z: 0 }, fovDeg: 40 },
  ]
  it('hits every keyframe exactly', () => {
    for (const [e, i] of [[0, 0], [0.5, 1], [1, 2]] as const) {
      const p = keyframePoseAt(keys, e)
      expect(dist(p.position, keys[i].position)).toBeCloseTo(0, 5)
      expect(dist(p.target, keys[i].target)).toBeCloseTo(0, 4)
      expect(p.fovDeg).toBeCloseTo(keys[i].fovDeg)
    }
  })
  it('turns smoothly in between (slerp keeps unit length, view stays on the model)', () => {
    const q = slerp(quatLookAt(keys[0].position, keys[0].target), quatLookAt(keys[1].position, keys[1].target), 0.5)
    expect(Math.hypot(q.x, q.y, q.z, q.w)).toBeCloseTo(1)
    const mid = keyframePoseAt(keys, 0.25)
    expect(dist(mid.target, { x: 0, y: 5, z: 0 })).toBeLessThan(15)
    expect(mid.fovDeg).toBeCloseTo(45)
  })
  it('works as a shot and a template', () => {
    const s: Shot = { type: 'keyframes', duration: 6, easing: 'linear', params: { keyframes: keys } }
    expect(dist(shotPoseAt(s, B, 1, 1).position, keys[2].position)).toBeCloseTo(0, 5)
    const seq = buildTemplate('keyframes', { duration: 6, bounds: B, roles: new Set(['ifc']), keyframes: keys })
    expect(seq.shots[0].type).toBe('keyframes')
    expect(buildTemplate('keyframes', { duration: 6, bounds: B, roles: new Set(['ifc']) }).shots[0].type).toBe('orbit')
  })
})
