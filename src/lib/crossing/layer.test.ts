import * as THREE from 'three'
import { expect, it, vi } from 'vitest'
import type { ViewerAPI } from '../viewer'
import { redrawInterval } from '../perf/render-governor'
import { buildPair, dress, setPair } from './layer'

it('what a crossing puts in the scene does not keep the viewer drawing', () => {
  const scene = new THREE.Scene(), requestRender = vi.fn(), v = { drawingHost: () => ({ scene, requestRender }) } as unknown as Pick<ViewerAPI, 'drawingHost'>
  dress(v, 'light')
  setPair(v, buildPair({ tris: [new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), new Float32Array([0, 0, 1, 1, 0, 1, 0, 1, 1])], colors: ['#00f', '#f00'], how: 'solid', small: 0, twin: false, more: [null, null], cut: [], at: [0, 0, 0], room: 1 } as unknown as Parameters<typeof buildPair>[0]))
  expect(scene.children).toHaveLength(2)
  expect(redrawInterval(scene.children, () => false)).toBe(Infinity)
  // Each change asks for its own drawing.
  expect(requestRender).toHaveBeenCalledTimes(2)
})
it('while two are on the screen the pointer lights nothing else, and after them it does again', () => {
  const scene = new THREE.Scene(), v = { drawingHost: () => ({ scene, requestRender: () => undefined }) } as unknown as Parameters<typeof setPair>[0], one = new THREE.Group()
  one.name = 'crossing-pair'
  setPair(v, one); expect(scene.userData.onlyPair).toBe(true)
  setPair(v, null); expect(scene.userData.onlyPair).toBe(false)
})
