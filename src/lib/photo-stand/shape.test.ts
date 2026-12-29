// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { cameraFrom } from '../evidence/beside'
import { inPhoto, type Pose } from '../evidence/camera'
import { AHEAD, beginsAt, pictureOf, roseOf, stepBack, type V3 } from './shape'

const pose: Pose = { eye: [5.2, 3.4, 1.6], look: 93, tilt: -2, roll: 3, field: 65, shape: 4 / 3 }, zero: V3 = [0, 0, 0]
describe('where a photo stands', () => {
  it('its corners are the corners of what the photo sees', () => {
    const { corners } = pictureOf({ id: 'a', pose, shift: zero }), uv = corners.map(([x, y, z]) => inPhoto(pose, [x, -z, y])!)
    ;[[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => { expect(uv[i].u).toBeCloseTo(u, 9); expect(uv[i].v).toBeCloseTo(v, 9) })
  })
  it('the camera beside a photo looks at its middle', () => {
    const c = cameraFrom(pose), { middle, eye } = pictureOf({ id: 'a', pose, shift: zero }); expect(eye).toEqual(c.eye)
    const d = c.target.map((x, i) => (x - c.eye[i]) / 5); middle.forEach((x, i) => expect(x).toBeCloseTo(eye[i] + d[i] * AHEAD, 9))
  })
  it('a model that is drawn away from its place has the photo with it', () => { const a = pictureOf({ id: 'a', pose, shift: zero }), b = pictureOf({ id: 'a', pose, shift: [100, 5, -30] }); b.middle.forEach((x, i) => expect(x).toBeCloseTo(a.middle[i] - [100, 5, -30][i], 9)) })
  it('the ring is under the photo, and each arrow points to where its photo looks', () => {
    const s = { id: 'a', pose, shift: zero }, r = roseOf(s, [s, { ...s, id: 'b', pose: { ...pose, look: 0 } }, { ...s, id: 'c', pose: { ...pose, look: 90 } }]), { eye, corners } = pictureOf(s)
    expect(r.arrows.map((a) => a.id)).toEqual(['b', 'c']); expect(r.ring.every((p) => p[1] < corners[2][1])).toBe(true)
    expect(r.arrows[0].points[0][2]).toBeLessThan(eye[2] - 0.7); expect(r.arrows[1].points[0][0]).toBeGreaterThan(eye[0] + 0.7)
  })
  it('from behind, the wall at the back of who took it is not seen, and the ring and the photo are', () => {
    const s = { id: 'a', pose, shift: zero }, b = stepBack(s), { eye } = pictureOf(s), n = beginsAt(b.back.position, eye, 0.1), far = (p: V3): number => Math.hypot(...p.map((v, i) => v - b.back.position[i]))
    expect(n).toBeGreaterThan(1.4); expect(n).toBeLessThan(far(eye) - 0.8); expect(beginsAt(eye, eye, 0.1)).toBe(0.1)
  })
  it('a step back is behind the eye, not farther than a room, and sees all of the photo', () => {
    const s = { id: 'a', pose, shift: zero }, { back } = stepBack(s), eye = pictureOf(s).eye, far = Math.hypot(...back.position.map((x, i) => x - eye[i])); expect(far).toBeLessThan(2.6); expect(far).toBeGreaterThan(1.5); expect(back.position[1]).toBeLessThan(2.4)
  })
})
