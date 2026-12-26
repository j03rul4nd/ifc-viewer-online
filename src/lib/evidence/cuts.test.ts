// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser, rowsOf, shutDbs } from '../workspace/round/test-kit'

const read = vi.hoisted(() => ({ n: 0 }))
const sheet = { png: new Blob(['a picture']), tall: 0.5, facts: { wide: 10, x0: 1, y1: 2, floors: [0, 3], up: 'z', sureUp: true, unit: 'said', points: 9, some: false }, walls: new Float32Array([1, 2]), ground: new Float32Array([3, 4]) }
vi.mock('./scan', async (old) => ({ ...(await old<object>()), readScan: async () => { read.n++; return sheet } }))

const file = (): File => new File(['points'], 'planta.ply')
/** As when the page is opened another day. */
const fresh = async () => { vi.resetModules(); return { ...(await import('./paper')), ...(await import('./store')), ...(await import('./cuts')) } }
const settled = (): Promise<void> => new Promise((r) => setTimeout(r, 20))
beforeAll(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined }) })
beforeEach(() => { clearDbs(); read.n = 0 })

describe('the drawing of a scan', () => {
  it('is made once for each floor, and is there the next time', async () => {
    const a = await fresh(), got = await a.takePaper('p1', file(), 'Marta'); expect(typeof got).toBe('object'); await settled(); expect(read.n).toBe(1)
    const id = (got as { id: string }).id, b = await fresh(), again = await b.paperOf(id, 'planta.ply', 1)
    expect(read.n).toBe(1); expect(again).toMatchObject({ pages: 2, metres: 10, tall: 0.5, scan: { x0: 1, floors: [0, 3] } }); expect([...(again as { scan: { walls: Float32Array } }).scan.walls]).toEqual([1, 2])
    await b.paperOf(id, 'planta.ply', 2); await settled(); expect(read.n).toBe(2)
    const c = await fresh(); await c.paperOf(id, 'planta.ply', 2); expect(read.n).toBe(2)
  })
  it('of another way of drawing is made again', async () => {
    const a = await fresh(), { id } = await a.takePaper('p1', file(), 'Marta') as { id: string }; await settled()
    const rows = rowsOf(a.CUTS_DB, 'cuts'); rows.set(`${id}|1`, { ...(rows.get(`${id}|1`) as object), look: 0 })
    await (await fresh()).paperOf(id, 'planta.ply', 1); expect(read.n).toBe(2)
  })
  it('goes with its scan, when no other project has it', async () => {
    const a = await fresh(), { id } = await a.takePaper('p1', file(), 'Marta') as { id: string }; await a.takePaper('p2', file(), 'Marta'); await settled(); expect(rowsOf(a.CUTS_DB, 'cuts').size).toBe(1)
    await a.dropProofs('p1', [id]); expect(rowsOf(a.CUTS_DB, 'cuts').size).toBe(1); await a.dropProofs('p2', [id]); expect(rowsOf(a.CUTS_DB, 'cuts').size).toBe(0)
  })
  it('without room for it, the scan is read as before', async () => {
    const a = await fresh(); shutDbs.add(a.CUTS_DB); const { id } = await a.takePaper('p1', file(), 'Marta') as { id: string }; await settled()
    expect(await (await fresh()).paperOf(id, 'planta.ply', 1)).toMatchObject({ metres: 10 }); expect(read.n).toBe(2)
  })
})
