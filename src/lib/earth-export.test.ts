import { describe, expect, it } from 'vitest'
import { strFromU8, unzipSync } from 'fflate'
import * as THREE from 'three'
import { exportForEarth, kmlOf, sceneBearing, type EarthMap } from './earth-export'
import { exportAsGlb } from './diffStore'

const LAT = 42.3189, LON = 3.3159, KX = 111320 * Math.cos((LAT * Math.PI) / 180)
/** A map turned so that the scene's -z looks `deg` clockwise from north, its ground at y 5, 76 m above the sea. */
const turned = (deg: number): EarthMap => {
  const a = (deg * Math.PI) / 180, east = (x: number, z: number) => -z * Math.sin(a) + x * Math.cos(a), north = (x: number, z: number) => -z * Math.cos(a) - x * Math.sin(a)
  return { geoOf: (p) => ({ lat: LAT + north(p.x, p.z) / 111320, lon: LON + east(p.x, p.z) / KX, elevationM: 76 + p.y - 5 }), groundY: () => 5 }
}
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color = 0xc03020): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshStandardMaterial({ color }))
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  return m
}
/** 20 m long towards -z, with a cellar 3 m under the ground, and a mark on its right side. */
const house = (): THREE.Group => { const g = new THREE.Group(); g.add(box(100, 2, -20, 110, 14, 0), box(110, 5, -20, 112, 6, -18, 0x2040ff)); return g }

const read = async (blob: Blob) => {
  const z = unzipSync(new Uint8Array(await blob.arrayBuffer())), dae = strFromU8(z['files/model.dae'])
  const points = [...dae.matchAll(/<float_array id="p\d+a"[^>]*>([^<]*)</g)].map((m) => { const v = m[1].split(' ').map(Number), out: number[][] = []; for (let i = 0; i < v.length; i += 3) out.push(v.slice(i, i + 3)); return out })
  return { kml: strFromU8(z['doc.kml']), dae, points }
}
const span = (pts: number[][], k: number) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))]

describe('a model for Google Earth', () => {
  it('reads which way the scene looks', () => {
    for (const deg of [0, 30, 135, -80]) expect((sceneBearing(turned(deg), { x: 10, y: 0, z: 4 }, THREE)! * 180) / Math.PI).toBeCloseTo(deg, 2)
  })

  it('stands on the ground, in metres, with north up', async () => {
    const f = (await exportForEarth([{ object: house() }], 'Faro & casa', 'kmz', turned(0)))!, { kml, points } = await read(f.blob)
    // x east, y north, z up: 12 by 20 m, from 3 m under the ground to 9 over it.
    const all = points.flat()
    expect(span(all, 0).map((v) => +v.toFixed(2))).toEqual([-6, 6])
    expect(span(all, 1).map((v) => +v.toFixed(2))).toEqual([-10, 10])
    expect(span(all, 2).map((v) => +v.toFixed(2))).toEqual([-3, 9])
    expect(f.place.groundM).toBeCloseTo(76, 6)
    expect(kml).toContain('Faro &amp; casa')
    expect(kml).toContain('<altitudeMode>relativeToGround</altitudeMode><Location>')
    expect(kml).toContain(`<latitude>${f.place.lat.toFixed(8)}</latitude>`)
    expect(f.triangles).toBe(24)
  })

  it('turns with the map: every corner is where the map has it', async () => {
    const map = turned(37), f = (await exportForEarth([{ object: house() }], 'x', 'kmz', map))!, { points } = await read(f.blob)
    // The mark is the north-east corner of the house, wherever north is.
    const want = map.geoOf(new THREE.Vector3(112, 5, -20), false)!
    const near = points.flat().some(([e, n]) => Math.hypot(f.place.lat + n / 111320 - want.lat, f.place.lon + e / KX - want.lon) * 111320 < 0.02)
    expect(near).toBe(true)
  })

  it('keeps its place when small parts are left out, and says so', async () => {
    const f = (await exportForEarth([{ object: house() }], 'x', 'kmz', turned(0), { maxTriangles: 12 }))!, { points } = await read(f.blob)
    expect(f.droppedParts).toBe(1)
    expect(span(points.flat(), 0).map((v) => +v.toFixed(2))).toEqual([-6, 4])
  })

  it('can state the height above the sea, and only when the map knows it', () => {
    expect(kmlOf('a', { lat: 1, lon: 2, groundM: 75.8 }, 'sea', 10)).toContain('<altitudeMode>absolute</altitudeMode><Location><longitude>2.00000000</longitude><latitude>1.00000000</latitude><altitude>75.8</altitude>')
    expect(kmlOf('a', { lat: 1, lon: 2, groundM: null }, 'sea', 10)).toContain('<altitudeMode>relativeToGround</altitudeMode><Location>')
  })

  it('is null without a map', async () => {
    expect(await exportForEarth([{ object: house() }], 'x', 'kmz', { geoOf: () => null, groundY: () => null })).toBeNull()
  })

  it('keeps the colour of each piece: a frame and its glass', async () => {
    const freed = new THREE.Group(), g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(new Float32Array(9), 3)
    ;(a as unknown as { array: unknown }).array = undefined
    g.setAttribute('position', a); freed.add(new THREE.Mesh(g))
    const piece = (sampleId: number, x: number) => ({ sampleId, transform: new THREE.Matrix4().makeTranslation(x, 0, 0), positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), indices: new Uint16Array([0, 1, 2]) })
    const model = {
      getLocalIds: async () => [7], getItemsGeometry: async () => [[piece(1, 0), piece(2, 3)]],
      getSamples: async () => new Map([[1, { material: 50 }], [2, { material: 51 }]]),
      getMaterials: async () => new Map([[50, { r: 200, g: 20, b: 10, a: 255 }], [51, { r: 30, g: 60, b: 90, a: 80 }]]),
    }
    const { dae } = await read((await exportForEarth([{ object: freed, fragments: model }], 'x', 'kmz', turned(0)))!.blob)
    expect(dae).toContain('<color>7843e-4 784e-4 392e-4 1</color>')
    expect(dae).toContain('<color>1176e-4 2353e-4 3529e-4 1</color>')
    expect(dae.match(/<geometry /g)).toHaveLength(2)
    // Where the comma is the decimal sign, Google Earth Pro read 0.7843 as 0 and painted all black
    // (7.3 on Linux in Spanish, 27 December 2026): no colour and no opacity may have a point.
    for (const [, v] of dae.matchAll(/<(?:color|float)>([^<]*)</g)) expect(v).not.toContain('.')
    expect(dae).toMatch(/<transparency><float>\d+e-4<\/float>/)
    // The plain GLB too: it used to be grey all over.
    const bytes = new Uint8Array(await (await exportAsGlb(freed, model)).arrayBuffer()), json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + new DataView(bytes.buffer).getUint32(12, true))))
    expect(json.materials).toHaveLength(2)
    expect(json.materials.some((m: { alphaMode?: string }) => m.alphaMode === 'BLEND')).toBe(true)
  })
})
