import { expect, it } from 'vitest'
import { keepShot } from './keep-shot'

const eyes = () => { let at = { position: { x: 1, y: 2, z: 3 }, target: { x: 0, y: 0, z: 0 } }; return { getCameraViewpoint: () => at, setCameraLookAt: (position: typeof at.position, target: typeof at.target) => { at = { position, target } } } }
it('what one was looking at comes back when the map took it away', () => {
  const e = eyes(), { back } = keepShot(e); e.setCameraLookAt({ x: 90, y: 90, z: 90 }, { x: 5, y: 5, z: 5 })
  expect(back()).toBe(true); expect(e.getCameraViewpoint().position).toEqual({ x: 1.015, y: 2, z: 3 })
})
it('somebody who moved in the meantime is left where they are, and afterwards nobody listens', () => {
  const e = eyes(), { back } = keepShot(e); window.dispatchEvent(new Event('wheel')); e.setCameraLookAt({ x: 9, y: 9, z: 9 }, { x: 5, y: 5, z: 5 })
  expect(back()).toBe(false); expect(e.getCameraViewpoint().position.x).toBe(9); expect(keepShot(null).back()).toBe(false)
})
it('saying yes to the map is not moving the view', () => {
  const b = document.createElement('button'); document.body.append(b)
  const e = eyes(), { back } = keepShot(e); b.dispatchEvent(new Event('pointerdown', { bubbles: true })); e.setCameraLookAt({ x: 9, y: 9, z: 9 }, { x: 5, y: 5, z: 5 })
  expect(back()).toBe(true); b.remove()
})
it('held when the map arrives, the view is not exactly the same: that is how the map knows not to take off', () => {
  const e = eyes(), k = keepShot(e), was = e.getCameraViewpoint().position; k.hold(); const at = e.getCameraViewpoint().position
  expect(Math.hypot(at.x - was.x, at.y - was.y, at.z - was.z)).toBeGreaterThan(0.01); expect(Math.abs(at.x - was.x)).toBeLessThan(0.02)
  window.dispatchEvent(new Event('wheel')); e.setCameraLookAt({ x: 9, y: 9, z: 9 }, { x: 5, y: 5, z: 5 }); k.hold(); expect(e.getCameraViewpoint().position.x).toBe(9); expect(k.back()).toBe(false)
})
