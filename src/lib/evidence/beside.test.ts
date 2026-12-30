// @vitest-environment node
// The camera of a photo in the axes of the scene, and back.
import { describe, expect, it } from 'vitest'
import { cameraFrom, frameFor, poseSeen } from './beside'
import { inPhoto, type P3, type Pose } from './camera'

const close = (l: readonly number[]) => l.map((x) => expect.closeTo(x, 6))
const seen = (p: Pose, shift = { x: 0, y: 0, z: 0 }): Pose => { const c = cameraFrom(p), d = c.target.map((x, i) => (x - c.eye[i]) / 5); return poseSeen({ position: { x: c.eye[0] - shift.x, y: c.eye[1] - shift.y, z: c.eye[2] - shift.z }, direction: { x: d[0], y: d[1], z: d[2] }, fovDeg: c.field, aspect: p.shape }, shift) }

describe('the camera of a photo in the viewer', () => {
  it('goes to the scene and comes back the same, also with the numbers of a map', () => {
    const p: Pose = { eye: [430012, 4582003, 5], look: 232, tilt: -14, roll: 0, field: 65, shape: 3 / 4 }, q = seen(p, { x: 430000, y: 0, z: -4582000 })
    expect(q.eye).toEqual(close(p.eye)); expect([q.look, q.tilt, q.roll, q.field, q.shape]).toEqual(close([232, -14, 0, 65, 0.75]))
  })
  it('straight down, the top of the picture says how it is turned', () => { expect(poseSeen({ position: { x: 0, y: 9, z: 0 }, direction: { x: 0, y: -1, z: 0 }, up: { x: 1, y: 0, z: 0 }, fovDeg: 45, aspect: 1 }, { x: 0, y: 0, z: 0 })).toMatchObject({ look: 90, tilt: -90 }) })
  it('a turned photo: the frame around it covers it and shows the same in the middle', () => {
    expect(frameFor(50, 0, 1.5)).toEqual({ w: 1, h: 1, field: expect.closeTo(50, 9) }); const q = frameFor(50, 90, 1.5); expect([q.w, q.h]).toEqual(close([1 / 1.5, 1.5]))
    // A point of the photo falls in the turned frame where the photo has it.
    const p: Pose = { eye: [0, 0, 0], look: 0, tilt: 0, roll: 12, field: 60, shape: 4 / 3 }, at: P3 = [0.7, 3, 0.5], m = inPhoto(p, at)!, f = frameFor(cameraFrom(p).field, 12, p.shape), shape = (p.shape * f.w) / f.h, b = inPhoto({ ...p, roll: 0, shape, field: (Math.atan(Math.tan((f.field * Math.PI) / 360) * shape) * 360) / Math.PI }, at)!
    // In heights of the photo, from its middle, turned as the page turns it: by minus the roll, with the y down.
    const x = (b.u - 0.5) * f.w * p.shape, y = (b.v - 0.5) * f.h, a = (-12 * Math.PI) / 180
    expect([x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]).toEqual(close([(m.u - 0.5) * p.shape, m.v - 0.5]))
  })
})
