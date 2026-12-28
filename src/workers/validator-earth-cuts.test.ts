// @vitest-environment node
// The cuts of an excavation (IfcEarthworksCut) hang from the ground they are
// taken from and are contained in nothing. They used to be missing from the
// tree, so nobody could find, colour or hide them.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, expect, it, vi } from 'vitest'
import { buildGuidIndex } from '../lib/twin/devices'
import type { SpatialNode } from '../types'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
vi.mock('../lib/ifc-type-names', async () => {
  const m = await vi.importActual<Record<string, unknown>>('web-ifc')
  const byCode = new Map<number, string>()
  for (const [k, v] of Object.entries(m)) if (k.startsWith('IFC') && typeof v === 'number') byCode.set(v, k)
  return { ifcClassNameFromCode: (c: number) => byCode.get(c) }
})

type Reply = { type: string; id: string; tree?: SpatialNode[] }
const replies: Reply[] = []

beforeAll(async () => {
  const g = globalThis as unknown as { self: unknown; postMessage: (m: Reply) => void }
  g.self = globalThis
  g.postMessage = (m) => { replies.push(m) }
  await import('./validator.worker')
})

it('lists each cut after the ground it is taken from, and the scene finds them', async () => {
  const root = join(__dirname, '../../public')
  const file = readFileSync(join(root, 'models/hillside-house/hillside-excavation.ifc'))
  const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
  (globalThis as unknown as { onmessage: (e: { data: unknown }) => void }).onmessage({ data: { type: 'build-tree', id: 'cuts', buffer } })
  await vi.waitFor(() => expect(replies.some((r) => r.type === 'tree')).toBe(true), { timeout: 20_000 })
  const tree = replies.find((r) => r.type === 'tree')!.tree!
  const all = (n: SpatialNode): SpatialNode['containedElements'] => [...n.containedElements, ...n.children.flatMap(all)]
  const names = tree.flatMap(all).map((e) => e.name)
  expect(names.slice(0, 2)).toEqual(['Topsoil', 'Topsoil stripped'])
  expect(names).toHaveLength(12)
  const index = buildGuidIndex({ m: tree })
  const scene = JSON.parse(readFileSync(join(root, 'scenes/hillside-excavation.scene.json'), 'utf8')) as { twin: { bindings: { targets: { globalId: string }[] }[] } }
  for (const b of scene.twin.bindings) for (const t of b.targets) expect(index.has(t.globalId), t.globalId).toBe(true)
}, 30_000)
