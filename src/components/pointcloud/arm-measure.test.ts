// @vitest-environment jsdom
import * as THREE from 'three'
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { toggleScanMeasure } from './arm-measure'
import { createScenePicker } from '../../lib/measure/picker'
import { canMeasure } from '../../lib/ui/scene-content'
import { useUIStore } from '../../stores/uiStore'
import type { MeasureTool } from '../../lib/measure/measure-types'

describe('measuring with only a scan loaded', () => {
  let tool: MeasureTool = 'none'
  const system = {
    getSnapshot: () => ({ tool }) as never,
    setTool: (t: MeasureTool) => { tool = t },
  }
  beforeEach(() => { tool = 'none'; useUIStore.getState().setMeasurementPanelOpen(false) })

  it.each(['distance', 'angle', 'area'] as const)('%s starts the engine, and a second press stops it', (t) => {
    toggleScanMeasure(system, t)
    expect(tool).toBe(t)
    expect(useUIStore.getState().measurementPanelOpen).toBe(true)
    toggleScanMeasure(system, t)
    expect(tool).toBe('none')
  })
  it('switches tool while the panel is open', () => {
    toggleScanMeasure(system, 'distance')
    toggleScanMeasure(system, 'angle')
    expect(tool).toBe('angle')
  })
  it('is offered for a scan or a model, not for an empty scene', () => {
    expect(canMeasure({ models: 0, clouds: 1 })).toBe(true)
    expect(canMeasure({ models: 1, clouds: 0 })).toBe(true)
    expect(canMeasure({ models: 0, clouds: 0 })).toBe(false)
  })
  it('App mounts the measuring panel by that rule', () => {
    expect(readFileSync('src/App.tsx', 'utf8').replace(/\r\n/g, '\n'))
      .toMatch(/\{canMeasure\([^\n]*\n\s+<MeasurementPanel/)
  })
  it('the picker answers with a scan point when no model is loaded', async () => {
    const canvas = document.createElement('canvas')
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0 }) as DOMRect
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100)
    camera.position.set(0, 0, 10)
    const root = new THREE.Group()
    root.raycast = (_r, hits) => { hits.push({ distance: 10, point: new THREE.Vector3(0, 0, 0), object: root }) }
    const picker = createScenePicker({
      canvas, getCamera: () => camera, getModels: () => [], getExtraTargets: () => [root],
      getClippingPlanes: () => [], getSnapResolver: () => null,
    })
    const hit = await picker.pick(50, 50, { snaps: null })
    expect(hit?.kind).toBe('cloud')
    expect(hit?.point.toArray()).toEqual([0, 0, 0])
  })
})
