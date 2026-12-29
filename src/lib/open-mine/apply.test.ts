import { describe, expect, it } from 'vitest'
import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { composeGeoRootTransform, latLonToNormalized } from '../geo/geo-math'
import { placeFor } from './apply'

/** Where the map draws a place of the world, when it is held like this. */
function drawn(p: { lat: number; lon: number; rotationDeg: number; heightOffsetM: number }, held: { x: number; z: number }, lat: number, lon: number): Vector3 {
  const t = composeGeoRootTransform({ placement: p, anchorScene: held, modelMinY: 0, modelOriginY: null })
  const q = new Quaternion().setFromEuler(new Euler(0, t.yawRad, 0)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), t.tiltRad)), n = latLonToNormalized(lat, lon)
  return new Vector3(n.nx, n.ny, 0).applyMatrix4(new Matrix4().compose(new Vector3(t.position.x, t.position.y, t.position.z), q, new Vector3().setScalar(t.scale)))
}
describe('the map of a scene, in another version of the model', () => {
  it('stays where it was although the middle of the model moves', () => {
    for (const rotationDeg of [0, 44, -120]) {
      const p = { lat: 41.39166, lon: 2.16556, rotationDeg, heightOffsetM: 0 }, was = { x: 5, y: 0, z: 9 }, now = { x: 35, y: 2, z: -31 }, q = placeFor(p, was, now)
      const a = drawn(p, was, 41.392, 2.166), b = drawn(q, now, 41.392, 2.166)
      expect(a.distanceTo(b), `${rotationDeg}`).toBeLessThan(0.05)
      expect(a.distanceTo(drawn(p, now, 41.392, 2.166))).toBeGreaterThan(40)
    }
  })
  it('the same middle changes nothing', () => { const p = { lat: 1, lon: 2, rotationDeg: 3, heightOffsetM: 4 }; expect(placeFor(p, { x: 1, y: 2, z: 3 }, { x: 1, y: 9, z: 3 })).toBe(p) })
})
