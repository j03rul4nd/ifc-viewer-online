import { describe, it, expect, vi } from 'vitest'
import * as THREE from 'three'
import { classifyPbr, groupByPreset, createPhotoLook, PBR_PRESETS, type PhotoLookHost } from './photo-look'

describe('classifyPbr', () => {
  it('maps IFC classes', () => {
    expect(classifyPbr('IFCWALLSTANDARDCASE')).toBe('concrete')
    expect(classifyPbr('IFCSLAB')).toBe('concrete')
    expect(classifyPbr('IFCWINDOW')).toBe('glass')
    expect(classifyPbr('IFCCURTAINWALL')).toBe('glass')
    expect(classifyPbr('IFCBEAM')).toBe('steel')
    expect(classifyPbr('IFCDOOR')).toBe('timber')
    expect(classifyPbr('IFCCOVERING')).toBe('plaster')
    expect(classifyPbr('IFCDUCTSEGMENT')).toBe('mep')
    expect(classifyPbr('IFCPIPEFITTING')).toBe('mep')
    expect(classifyPbr('IFCBUILDINGELEMENTPROXY')).toBe('default')
  })
  it('lets the IfcMaterial name win, in several languages', () => {
    expect(classifyPbr('IFCWALL', 'Ladrillo perforado')).toBe('brick')
    expect(classifyPbr('IFCBEAM', 'Brettschichtholz GL24h')).toBe('timber')
    expect(classifyPbr('IFCCOLUMN', 'Hormigón C30/37')).toBe('concrete')
    expect(classifyPbr('IFCSLAB', 'S355')).toBe('steel')
    expect(classifyPbr('IFCWALL', 'Gypsum board')).toBe('plaster')
    expect(classifyPbr('IFCPLATE', 'Float glass')).toBe('glass')
    expect(classifyPbr('IFCWALL', 'Unknown stuff')).toBe('concrete')
  })
  it('keeps glass see-through and steel metallic', () => {
    expect(PBR_PRESETS.glass.opacity).toBeLessThan(0.7)
    expect(PBR_PRESETS.steel.metalness).toBeGreaterThan(0.8)
  })
})

describe('groupByPreset', () => {
  it('groups ids and skips spaces and openings', () => {
    const g = groupByPreset(new Map([[1, 'IFCWALL'], [2, 'IFCWINDOW'], [3, 'IFCSPACE'], [4, 'IFCSLAB'], [5, 'IFCOPENINGELEMENT']]),
      new Map([[4, 'Timber CLT']]))
    expect(g.get('concrete')).toEqual([1])
    expect(g.get('glass')).toEqual([2])
    expect(g.get('timber')).toEqual([4])
    expect([...g.values()].flat()).not.toContain(3)
    expect([...g.values()].flat()).not.toContain(5)
  })
})

function makeHost() {
  const renderer = {
    toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05,
    shadowMap: { enabled: false, type: THREE.BasicShadowMap },
  } as unknown as THREE.WebGLRenderer
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x111111)
  const fill = new THREE.AmbientLight(0xffffff, 2)
  scene.add(fill)
  const sun = new THREE.DirectionalLight(0xffffff, 1)
  sun.position.set(1, 2, 3)
  const root = new THREE.Group()
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial())
  root.add(mesh)
  const envTex = new THREE.Texture()
  const host: PhotoLookHost = {
    renderer, scene, sun,
    getBounds: () => new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(20, 10, 20)),
    getModelRoots: () => [root],
    paint: vi.fn(async () => {}),
    unpaint: vi.fn(async () => {}),
    // No WebGL in tests: the environment fails and the look must carry on.
    loadEnvironment: vi.fn(async () => { throw new Error('no webgl') }),
  }
  return { host, renderer, scene, sun, mesh, envTex, fill }
}

describe('createPhotoLook', () => {
  it('leaves a model in the colours of its file, near a preset or not', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host, scene, mesh } = makeHost()
    const own = new THREE.MeshLambertMaterial({ color: PBR_PRESETS.concrete.color }); mesh.material = own
    let file = false; host.ownColours = () => file
    const look = createPhotoLook(host); await look.enable()
    const drawn = (): THREE.Material => { scene.onBeforeRender({} as never, scene, {} as never, {} as never, {} as never, {} as never); const m = mesh.material as THREE.Material; scene.onAfterRender({} as never, scene, {} as never, {} as never, {} as never, {} as never); return m }
    expect(drawn()).not.toBe(own)
    file = true
    expect(drawn()).toBe(own)
    await look.disable(); warn.mockRestore()
  })

  it('applies, then restores every setting it touched', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host, renderer, scene, sun, mesh, fill } = makeHost()
    const look = createPhotoLook(host)
    await look.enable()
    expect(fill.intensity).toBeLessThan(2)
    expect((scene.background as THREE.Color).getHex()).toBe(0xF4F2EE)
    expect(scene.getObjectByName('photo-look-hemi')).toBeTruthy()
    expect(look.active).toBe(true)
    expect(renderer.toneMapping).toBe(THREE.AgXToneMapping)
    expect(renderer.shadowMap.enabled).toBe(true)
    expect(sun.castShadow).toBe(true)
    expect(mesh.castShadow).toBe(true)
    expect(scene.getObjectByName('photo-look-ground')).toBeTruthy()
    expect(host.paint).toHaveBeenCalledOnce()

    await look.disable()
    expect(look.active).toBe(false)
    expect(renderer.toneMapping).toBe(THREE.ACESFilmicToneMapping)
    expect(renderer.toneMappingExposure).toBe(1.05)
    expect(renderer.shadowMap.enabled).toBe(false)
    expect(sun.castShadow).toBe(false)
    expect(sun.position.toArray()).toEqual([1, 2, 3])
    expect(mesh.castShadow).toBe(false)
    expect(scene.getObjectByName('photo-look-ground')).toBeUndefined()
    expect(host.unpaint).toHaveBeenCalledOnce()
    expect(fill.intensity).toBe(2)
    expect((scene.background as THREE.Color).getHex()).toBe(0x111111)
    expect(scene.getObjectByName('photo-look-hemi')).toBeUndefined()
    warn.mockRestore()
  })

  it('disposes the ground it created', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host, scene } = makeHost()
    const look = createPhotoLook(host)
    await look.enable()
    const ground = scene.getObjectByName('photo-look-ground') as THREE.Mesh
    const geo = vi.spyOn(ground.geometry, 'dispose')
    const mat = vi.spyOn(ground.material as THREE.Material, 'dispose')
    await look.dispose()
    expect(geo).toHaveBeenCalled()
    expect(mat).toHaveBeenCalled()
  })

  it('leaves the ground to the map while there is one', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host, scene } = makeHost()
    let map = true
    const look = createPhotoLook({ ...host, hasGround: () => map })
    await look.enable()
    const ground = scene.getObjectByName('photo-look-ground')!
    expect(ground.visible).toBe(false)
    map = false
    look.syncGround()
    expect(ground.visible).toBe(true)
    await look.dispose()
  })

  it('is idempotent and toggles cleanly twice', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host, scene } = makeHost()
    const look = createPhotoLook(host)
    await Promise.all([look.enable(), look.enable()])
    expect(host.paint).toHaveBeenCalledTimes(1)
    await look.disable(); await look.disable()
    expect(host.unpaint).toHaveBeenCalledTimes(1)
    await look.enable(); await look.disable()
    expect(scene.children.filter((c) => c.userData.photoLook)).toHaveLength(0)
  })

  it('picks up meshes streamed in after enable on refresh', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host } = makeHost()
    const look = createPhotoLook(host)
    await look.enable()
    const late = new THREE.Mesh()
    ;[...host.getModelRoots()][0].add(late)
    look.refresh()
    expect(late.castShadow).toBe(true)
    await look.disable()
    expect(late.castShadow).toBe(false)
  })
})

import { photoCameraPose } from './photo-look'
describe('photoCameraPose', () => {
  const box = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(30, 60, 20))
  it('keeps the camera level so verticals stay vertical', () => {
    for (const shot of ['wide', 'detail'] as const) {
      const p = photoCameraPose(box, shot, 1.6)
      expect(p.position.y).toBeCloseTo(p.target.y)
    }
  })
  it('frames the model at about 70% of the frame height', () => {
    const p = photoCameraPose(box, 'wide', 1.6)
    const d = p.position.distanceTo(p.target)
    const visible = 2 * Math.tan((35 * Math.PI) / 360) * d
    expect(60 / visible).toBeGreaterThan(0.45)
    expect(60 / visible).toBeLessThan(0.8)
  })
  it('detail is much closer than wide', () => {
    const w = photoCameraPose(box, 'wide', 1.6), d = photoCameraPose(box, 'detail', 1.6)
    expect(d.position.distanceTo(d.target)).toBeLessThan(w.position.distanceTo(w.target) / 2)
  })
})
