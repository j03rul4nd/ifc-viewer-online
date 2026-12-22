import { describe, it, expect } from 'vitest'
import { applyCinematicLook, CINEMATIC_IFC_LOOK, CINEMATIC_LIGHTING, BLACK_BACKGROUND } from './look'
import { buildTemplate, ifcEndBounds, closingBounds } from './templates'
import { clipCloudDisplay, clipCloudStyle, styleOf, CLIP_MIN_POINT_PX } from './cloud-look'
import { sequencePosesAt, sequenceDuration } from './sequence'
import { valueAt } from './tracks'
import type { Bounds } from './path'
import type { BackgroundSettings } from '../scene/background'
import { DEFAULT_DISPLAY, type PointCloudDisplay } from '../pointcloud/pc-types'

const SCAN: Bounds = { center: { x: 0, y: 10, z: 0 }, size: { x: 300, y: 40, z: 300 } }
const IFC: Bounds = { center: { x: 60, y: 5, z: 0 }, size: { x: 12, y: 10, z: 10 } }
const dist = (p: { x: number; y: number; z: number }, c: { x: number; y: number; z: number }) => Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z)

describe('cinematic IFC look', () => {
  it('dresses the IFC in clay + studio light, then restores everything once', async () => {
    const calls: unknown[] = []
    const prev = { preset: 'x' } as unknown as BackgroundSettings
    const host = {
      setGridVisible: (v: boolean) => { calls.push(['grid', v]); return true },
      setBackground: (b: BackgroundSettings) => calls.push(['bg', b]),
      setPresentationLook: async (l: unknown) => { calls.push(['look', l]) },
      setLighting: (l: unknown) => calls.push(['light', l]),
    }
    const restore = await applyCinematicLook(host, prev, { ifc: true })
    expect(calls).toContainEqual(['bg', BLACK_BACKGROUND])
    expect(calls).toContainEqual(['look', CINEMATIC_IFC_LOOK])
    expect(calls).toContainEqual(['light', CINEMATIC_LIGHTING])
    expect(CINEMATIC_IFC_LOOK.base).toBe('clay')
    expect(CINEMATIC_IFC_LOOK.baseOpacity).toBe(1)
    calls.length = 0
    restore(); restore()
    expect(calls).toEqual([['light', null], ['look', null], ['grid', true], ['bg', prev]])
  })
  it('without an IFC only the background changes', async () => {
    const calls: unknown[] = []
    const host = { setGridVisible: () => false, setBackground: () => {}, setPresentationLook: async () => { calls.push('look') }, setLighting: () => calls.push('light') }
    ;(await applyCinematicLook(host, BLACK_BACKGROUND, { ifc: false }))()
    expect(calls).toEqual([])
  })
})

describe('IFC over the scan: closing beat', () => {
  it('end framing stays near the IFC size, not the scan', () => {
    const e = ifcEndBounds(IFC)
    expect(e.center).toEqual(IFC.center)
    expect(e.size.x).toBeCloseTo(IFC.size.x * 1.9)
    expect(e.size.x).toBeLessThan(SCAN.size.x / 5)
  })
  it('closing framing: both when the scan is small, the IFC alone in a big scan', () => {
    expect(closingBounds(SCAN, IFC)).toEqual(ifcEndBounds(IFC))
    const drone: Bounds = { center: { x: 0, y: 10, z: 0 }, size: { x: 30, y: 20, z: 30 } }
    const u = closingBounds(drone, IFC)
    expect(u.size.x).toBeCloseTo(81)
    expect(u.center.x).toBeCloseTo(25.5)
  })
  it('bimOverlay ends close on the IFC (not tiny) and lands it opaque', () => {
    const seq = buildTemplate('bimOverlay', { duration: 10, bounds: SCAN, roles: new Set(['ifc', 'splat'] as const), endBounds: ifcEndBounds(IFC) })
    const end = sequencePosesAt(seq, SCAN, 16 / 9, 10).a
    expect(end.target).toEqual(IFC.center)
    expect(dist(end.position, IFC.center)).toBeLessThan(80)
    const start = sequencePosesAt(seq, SCAN, 16 / 9, 0).a
    expect(dist(start.position, SCAN.center)).toBeGreaterThan(200)
    const ifc = seq.tracks.find((t) => t.role === 'ifc')!
    expect(valueAt(ifc.keys, 3.9)).toBe(0)
    expect(valueAt(ifc.keys, 5.3)).toBe(1)
  })
  it('droneReveal: points densify before the splat crossfade and the clip ends on the IFC', () => {
    const roles = new Set(['ifc', 'points', 'splat', 'frustums'] as const)
    const seq = buildTemplate('droneReveal', { duration: 20, bounds: SCAN, roles, endBounds: ifcEndBounds(IFC) })
    expect(sequenceDuration(seq)).toBeCloseTo(20)
    const grow = seq.tracks.find((t) => t.role === 'points' && t.channel === 'grow')!
    expect(valueAt(grow.keys, 7)).toBe(0)
    expect(valueAt(grow.keys, 10.8)).toBe(1)
    expect(sequencePosesAt(seq, SCAN, 9 / 16, 20).a.target).toEqual(IFC.center)
    expect(valueAt(seq.vignette!, 20)).toBeGreaterThan(1)
  })
  it('droneReveal without endBounds still pulls back to the island', () => {
    const seq = buildTemplate('droneReveal', { duration: 20, bounds: SCAN, roles: new Set(['points', 'splat', 'frustums'] as const) })
    expect(valueAt(seq.vignette!, 20)).toBeLessThan(0.6)
  })
})

describe('dressed IFC fade', () => {
  it('fades through the look opacity and lands on the full look', async () => {
    const { ifcLookFadeable } = await import('./adapters')
    const got: Array<{ baseOpacity: number; focusTypes: string[] } | null> = []
    const f = ifcLookFadeable({ setPresentationLook: async (l) => { got.push(l) } }, CINEMATIC_IFC_LOOK)
    f.setOpacity(0); f.setOpacity(0.01); f.setOpacity(0.54); f.setOpacity(1)
    expect(got.map((l) => l!.baseOpacity)).toEqual([0, 0.5, 1])
    expect(got[0]!.focusTypes).toEqual([])
    expect(got[2]).toBe(CINEMATIC_IFC_LOOK)
  })
})

describe('LiDAR in a clip', () => {
  it('bigger round points, eye-dome on, full density', () => {
    const d = { pointSize: 1.5, attenuate: false, round: false, edl: false, density: 0.5, opacity: 1, colorMode: 'elevation' } as PointCloudDisplay
    const c = clipCloudDisplay(d)
    expect(c.pointSize).toBe(CLIP_MIN_POINT_PX)
    expect(c.round && c.edl).toBe(true)
    expect(c.density).toBe(1)
    expect(c.colorMode).toBe('rgb')
    expect(clipCloudDisplay({ ...d, attenuate: true, pointSize: 2 }).pointSize).toBeCloseTo(3)
  })
})

describe('a scan with RGB records in colour', () => {
  const topicGrey = { ...DEFAULT_DISPLAY, colorMode: 'flat' as const, flatColor: 0x8a8f98 }
  const attrs = (color: boolean) => ({ color, intensity: true, classification: false, confidence: false })
  it('a per-scan topic/identity flat colour gives way to RGB in the clip', () => {
    const st = clipCloudStyle(topicGrey, attrs(true))
    expect(st.colorMode).toBe('rgb')
    expect(st.pointSize).toBeGreaterThanOrEqual(3)
  })
  it('a scan without RGB keeps its mode; styleOf restores what it drew with', () => {
    expect(clipCloudStyle(topicGrey, attrs(false)).colorMode).toBe('flat')
    expect(styleOf(topicGrey)).toEqual({ colorMode: 'flat', flatColor: 0x8a8f98, pointSize: topicGrey.pointSize, opacity: 1 })
  })
})
