// @vitest-environment node
// The same walls by tree rows, by storey, by building and in the Quantities tab,
// on the real Poblenou file through the real validator worker.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { IfcAPI, IFCELEMENTQUANTITY, IFCRELDEFINESBYPROPERTIES } from 'web-ifc'
import type { SpatialElement, SpatialNode, TakeoffResult as TabResult } from '../../types'
import { computeTakeoff } from './takeoff'
import { readTakeoff, takeoffScope, type DecompMap, type ItemRow } from './takeoff-scope'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class NodeApi extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI: NodeApi }
})

const element = (id: number, ifcClass = 'IfcWall'): SpatialElement => ({ expressId: id, globalId: `g${id}`, ifcClass, name: `E${id}` })
const node = (id: number, ifcClass: string, children: SpatialNode[] = [], containedElements: SpatialElement[] = []): SpatialNode =>
  ({ expressId: id, globalId: `g${id}`, ifcClass, name: `N${id}`, children, containedElements })
const live = { model: 'M', cancelled: () => false }

describe('takeoffScope', () => {
  const tree = [node(1, 'IfcProject', [node(2, 'IfcBuilding', [
    node(3, 'IfcBuildingStorey', [node(5, 'IfcSpace', [], [element(20)])], [element(10), element(11)]),
    node(4, 'IfcBuildingStorey', [], [element(12), element(13, 'IfcStair')]),
  ])])]
  const trees = [{ modelId: 'm', tree }]
  const pick = (ids: number[], decomp?: DecompMap) => {
    const s = takeoffScope(ids.map((expressId) => ({ modelId: 'm', expressId })), trees, { m: decomp })
    return [...(s.byModel.get('m') ?? [])].sort((a, b) => a - b)
  }

  it('a storey is the elements inside it, furniture of its rooms included, rooms not', () => expect(pick([3])).toEqual([10, 11, 20]))
  it('a building and one of its storeys count each element once', () => expect(pick([2, 3, 10])).toEqual([10, 11, 12, 13, 20]))
  it('a room picked by itself is measured', () => expect(pick([5])).toEqual([5]))
  it('drops a part picked with its assembly, at any depth', () => {
    const decomp: DecompMap = new Map([[13, [30]], [30, [31]]])
    expect(pick([13, 31], decomp)).toEqual([13])
    expect(pick([31], decomp)).toEqual([31])
  })
  it('survives a circular decomposition', () => expect(pick([10, 30], new Map([[30, [31]], [31, [30]]]))).toEqual([10, 30]))
  it('keeps files apart', () => {
    const s = takeoffScope([{ modelId: 'a', expressId: 3 }, { modelId: 'b', expressId: 3 }], [{ modelId: 'a', tree }], {})
    expect(s.count).toBe(4)
  })
})

describe('readTakeoff', () => {
  const qty = (value: number) => [{ expressId: 1, name: 'Q', quantities: [{ expressId: 2, name: 'NetVolume', value, quantityType: 'Volume' as const }] }]
  const read = (values: Record<number, number>) => async (ids: number[]): Promise<ItemRow[]> => ids.map((expressId) => ({
    expressId, data: { ifcClass: 'IFCBEAM', typeName: null, storey: expressId < 100 ? 'L1' : null, quantitySets: values[expressId] ? qty(values[expressId]) : [] },
  }))
  const volume = async (values: Record<number, number>, decomp: DecompMap) => {
    const rows = (await readTakeoff([1], read(values), { ...live, partsOf: decomp }))!
    return [rows.length, computeTakeoff(rows, 'storey').rows[0].measures.volume?.total, rows[0].storey]
  }
  const parts: DecompMap = new Map([[1, [100, 101]]])

  it('an assembly with quantities counts once, without its parts', async () => expect(await volume({ 1: 5, 100: 2, 101: 3 }, parts)).toEqual([1, 5, 'L1']))
  it('one without them is measured by its parts, on its storey', async () => expect(await volume({ 100: 2, 101: 3 }, parts)).toEqual([2, 5, 'L1']))
  it('and stays one element when nothing carries any', async () => expect(await volume({}, parts)).toEqual([1, undefined, 'L1']))

  it('20,000 elements: small reads, a pause between them, and it stops when asked', async () => {
    const elements = Array.from({ length: 20_000 }, (_, i) => element(1000 + i))
    const tree = [node(1, 'IfcBuildingStorey', [], elements)]
    const started = performance.now()
    const scope = takeoffScope([{ modelId: 'm', expressId: 1 }], [{ modelId: 'm', tree }], { m: new Map([[1000, [1]]]) })
    expect(performance.now() - started).toBeLessThan(500)
    expect(scope.count).toBe(20_000)
    const sizes: number[] = []
    let ticks = 0, run = true
    const timer = setInterval(() => { ticks++ }, 0)
    const reader = async (ids: number[]) => { sizes.push(ids.length); return read({})(ids) }
    const rows = await readTakeoff(scope.byModel.get('m')!, reader, live)
    clearInterval(timer)
    expect(rows).toHaveLength(20_000)
    expect(Math.max(...sizes)).toBeLessThanOrEqual(250)
    expect(ticks).toBeGreaterThan(20)
    sizes.length = 0
    const stopped = await readTakeoff(scope.byModel.get('m')!, async (ids) => { if (sizes.length === 2) run = false; return reader(ids) }, { ...live, cancelled: () => !run })
    expect(stopped).toBeNull()
    expect(sizes).toHaveLength(3)
  }, 30_000)
})

describe('BCN-IVO-ZZ-XX-M3-A-0001.ifc', () => {
  const bytes = readFileSync('public/models/poblenou/BCN-IVO-ZZ-XX-M3-A-0001.ifc')
  const buffer = () => new Uint8Array(bytes).buffer as ArrayBuffer
  type Reply = { type: string; id: string; tree?: SpatialNode[]; decomp?: [number, number[]][]; result?: TabResult; message?: string }
  const replies: Reply[] = []
  let tree: SpatialNode[], decomp: DecompMap, tab: TabResult
  const items = new Map<number, ItemRow['data']>()

  beforeAll(async () => {
    const g = globalThis as unknown as { self: unknown; postMessage: (m: Reply) => void; onmessage: (e: { data: unknown }) => void }
    g.self = globalThis
    g.postMessage = (m) => { replies.push(m) }
    await import('../../workers/validator.worker')
    const ask = async (type: string, reply: string): Promise<Reply> => {
      g.onmessage({ data: { type, id: type, buffer: buffer() } })
      return vi.waitFor(() => {
        const r = replies.find((m) => m.id === type && (m.type === reply || m.type === 'error'))
        if (!r) throw new Error(`no ${reply}`)
        return r
      }, { timeout: 30_000 })
    }
    const built = await ask('build-tree', 'tree')
    tree = built.tree!
    decomp = new Map(built.decomp)
    tab = (await ask('compute-takeoff', 'takeoff-done')).result!

    // What the viewer reads per element, from the file itself.
    const api = new IfcAPI()
    await api.Init()
    const m = api.OpenModel(new Uint8Array(bytes))
    const rels = api.GetLineIDsWithType(m, IFCRELDEFINESBYPROPERTIES)
    for (let i = 0; i < rels.size(); i++) {
      const rel = api.GetLine(m, rels.get(i))
      const set = api.GetLine(m, rel.RelatingPropertyDefinition.value)
      if (set.type !== IFCELEMENTQUANTITY) continue
      const quantities = set.Quantities.map((h: { value: number }) => {
        const q = api.GetLine(m, h.value)
        const kind = (['Length', 'Area', 'Volume', 'Count', 'Weight'] as const).find((k) => q[`${k}Value`]) ?? 'Unknown'
        return { expressId: h.value, name: q.Name.value, value: q[`${kind}Value`]?.value ?? null, quantityType: kind }
      })
      for (const o of rel.RelatedObjects) {
        const known = items.get(o.value)
        const sets = [...(known?.quantitySets ?? []), { expressId: set.expressID, name: set.Name?.value ?? '', quantities }]
        items.set(o.value, { ifcClass: api.GetNameFromTypeCode(api.GetLineType(m, o.value)).toUpperCase(), typeName: null, storey: null, quantitySets: sets })
      }
    }
    api.CloseModel(m)
  }, 60_000)

  const nodes = (list: SpatialNode[]): SpatialNode[] => list.flatMap((n) => [n, ...nodes(n.children)])
  const measure = async (ids: number[]) => {
    const scope = takeoffScope(ids.map((expressId) => ({ modelId: 'm', expressId })), [{ modelId: 'm', tree }], { m: decomp })
    const rows = (await readTakeoff(scope.byModel.get('m')!, async (list) => list.map((expressId) => ({ expressId, data: items.get(expressId) ?? null })), { ...live, partsOf: decomp }))!
    const result = computeTakeoff(rows, 'class')
    const walls = result.rows.find((r) => r.key === 'IFCWALL')
    return { count: scope.count, walls: walls && [walls.count, Number(walls.measures.area!.total.toFixed(2)), walls.measures.area!.sources], result }
  }
  const WALLS = [16, 462.32, ['NetSideArea']]

  it('16 walls = 462.32 m² in the Quantities tab', () => {
    const walls = tab.groups.find((g) => g.ifcClass === 'IfcWall')!
    expect(walls.count).toBe(16)
    expect(walls.quantities.find((q) => q.name === 'NetSideArea')?.value).toBe(462.32)
  })
  it('the same by the wall rows of the tree', async () => {
    const ids = nodes(tree).flatMap((n) => n.containedElements).filter((e) => e.ifcClass === 'IfcWall').map((e) => e.expressId)
    const r = await measure(ids)
    expect([r.count, r.walls]).toEqual([16, WALLS])
  })
  it('the same by its storeys and by the building, with the stairs and curtain walls counted once', async () => {
    const byStorey = await measure(nodes(tree).filter((n) => n.ifcClass === 'IfcBuildingStorey').map((n) => n.expressId))
    const byBuilding = await measure([nodes(tree).find((n) => n.ifcClass === 'IfcBuilding')!.expressId])
    expect(byStorey.walls).toEqual(WALLS)
    expect(byBuilding.walls).toEqual(WALLS)
    expect(byBuilding.count).toBe(byStorey.count)
    const stairs = byBuilding.result.rows.filter((r) => r.key.startsWith('IFCSTAIR'))
    expect(stairs.map((r) => [r.key, r.count, r.measures.volume!.total.toFixed(2)])).toEqual([['IFCSTAIR', 3, '61.74']])
    expect(byBuilding.result.rows.some((r) => r.key === 'IFCPLATE')).toBe(false)
  })
})
