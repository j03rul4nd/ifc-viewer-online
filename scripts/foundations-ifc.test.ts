// ─── foundations: what counts as under the ground, on real files ─────────────
// A bridge on piles and a house on footings are not under the ground; a station,
// a tunnel and a basement are. Read with the real converter (web-ifc WASM +
// IfcImporter), because what stands in the foundation of a bridge is a relation.
// Lives in scripts/ for node:fs, like steel-localid.test.ts.

import { describe, it, expect } from 'vitest'
import { IfcImporter, SingleThreadedFragmentsModel } from '@thatopen/fragments'
import * as THREE from 'three'
import { readFileSync } from 'fs'
import path from 'path'
import { FoundationDepth, foundationItems, type WorksSource } from '../src/lib/geo/foundations'
import { footprintFromFragments, type FragmentsGeometrySource } from '../src/lib/geo/footprint/scene-adapter'
import { isInterior } from '../src/lib/geo/interior-light'
import { assessBurial } from '../src/lib/geo/subsurface'
import { addImporterClasses } from '../src/lib/ifc-importer-classes'

const WASM = path.join(process.cwd(), 'node_modules', 'web-ifc') + path.sep

async function read(file: string, edit = (s: string): string => s) {
  const importer = new IfcImporter()
  importer.wasm = { path: WASM, absolute: true }
  addImporterClasses(importer)
  const log = console.log
  console.log = () => { /* quiet */ }
  let m: SingleThreadedFragmentsModel
  try { m = new SingleThreadedFragmentsModel(file, await importer.process({ bytes: new TextEncoder().encode(edit(readFileSync(path.join('public/models', file), 'latin1'))) })) } finally { console.log = log }
  const model = {
    getItemsOfCategories: async (c: RegExp[]) => m.getItemsOfCategories(c),
    getItemsData: async (i: number[], o: unknown) => m.getItemsData(i, o as never),
    getItemsGeometry: async (i: number[]) => m.getItemsGeometry(i),
    getRelations: async (i: number[]) => m.getRelations(i),
  } as unknown as WorksSource & FragmentsGeometrySource
  const items = await foundationItems(model), depth = new FoundationDepth(items), box = new THREE.Box3(), v = new THREE.Vector3()
  await footprintFromFragments(model, null, {
    onPart: (c, p, _i, w, id) => { depth.add(c, id, p, w.elements); for (let i = 0; i < p.length; i += 3) box.expandByPoint(v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(w)) },
    onCut: () => depth.incomplete(), yieldFn: async () => {},
  })
  const whole = box.clone()
  box.min.y += depth.liftM
  const under = (b: THREE.Box3, ground: number) => ({
    outlined: assessBurial({ center: b.getCenter(new THREE.Vector3()), size: b.getSize(new THREE.Vector3()) }, () => ground)!.buried, lit: isInterior(b, () => ground),
  })
  return { items, liftM: depth.liftM, box: whole, before: (g: number) => under(whole, g), now: (g: number) => under(box, g) }
}

const NO = { outlined: false, lit: false }, YES = { outlined: true, lit: true }

describe('what stands on foundations is not under the ground', () => {
  it('a bridge on piles', async () => {
    const m = await read('kyoto-footbridge/kyoto-footbridge.ifc')
    expect(m.liftM).toBeGreaterThan(12)
    expect(m.before(-1.75)).toEqual(YES)
    expect(m.now(-1.75)).toEqual(NO)
  }, 120_000)

  it('the same bridge with its piles written as walls: the part they stand in says it', async () => {
    const m = await read('kyoto-footbridge/kyoto-footbridge.ifc', (s) => s.replace(/=IFCPILE\(('[^']*',#\d+,'[^']*',[^,]*,[^,]*,#\d+,#\d+,[^,]*),[^;]*;/g, '=IFCWALL($1,$);'))
    expect(m.items.size).toBeGreaterThan(20)
    expect(m.now(-1.75)).toEqual(NO)
  }, 120_000)

  it('a house on its footings', async () => {
    const m = await read('poblenou/BCN-IVO-ZZ-XX-M3-S-0001.ifc')
    expect(m.liftM).toBeGreaterThan(0.5)
    expect(m.now(0)).toEqual(NO)
  }, 120_000)
})

describe('what has rooms or a road under the ground still is', () => {
  it.each([
    ['metro-drassanes/BCN-IVO-DRS-XX-M3-A-0001.ifc', 0, YES],
    ['envalira/envalira-tunnel-demo.ifc', null, YES],
    // A hall one storey under the square: outlined, and not deep enough for a light of its own.
    ['barcelona-catalunya/catalunya-mobility-hub.ifc', 0, { outlined: true, lit: false }],
  ])('%s', async (file, ground, as) => {
    const m = await read(file), g = ground ?? m.box.max.y + 5
    expect(m.liftM).toBe(0)
    expect(m.now(g)).toEqual(as)
  }, 120_000)
})
