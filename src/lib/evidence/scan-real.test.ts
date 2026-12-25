// @vitest-environment node
// A real laboratory with its IFC and its scan, in the same metres: the scan is
// turned and moved, and it has to come back by itself to where the walls are.
import { File as NodeFile } from 'node:buffer'
import { existsSync, openAsBlob, readFileSync } from 'node:fs'
import { IfcAPI } from 'web-ifc'
import { expect, it } from 'vitest'
import { metresPerUnit } from '../ifc-length-unit'
import { createReader } from '../pointcloud/pc-format'
import { readFile } from '../workspace/round-clash/read'
import { planOf, storeysOf } from './plan'
import { CutGrid, standing, Survey, thicker } from './scan-cut'
import { fitScan } from './scan-fit'

const at = `${process.env.MODELS ?? 'public/models/'}cras/`, here = existsSync(`${at}pointcloud-web.ply`) && existsSync(`${at}model.ifc`), opt = { maxPoints: 5e7, onProgress: () => undefined, shouldStop: () => false }
it.skipIf(!here)('a real scan goes to its place on the plan of its model, turned as it may be', async () => {
  const file = new NodeFile([(await openAsBlob(`${at}pointcloud-web.ply`)) as never], 'a.ply') as unknown as File, read = async (to: Survey | CutGrid): Promise<void> => { const r = createReader('ply', file); await r.open(); await r.read(to, opt) }
  const s = new Survey(1); await read(s); expect(s.up()).toBe('z'); const floors = s.floors('z'); expect(floors).toHaveLength(1); expect(floors[0]).toBeCloseTo(0.1, 1)
  const g = new CutGrid(1, 'z', floors[0], s.box('z')); await read(g); const walls = standing(thicker(g), g.box)
  const api = new IfcAPI(); await api.Init(); const bytes = new Uint8Array(readFileSync(`${at}model.ifc`)), f = readFile(api, api.OpenModel(bytes), metresPerUnit(bytes), { maxFloats: 5e8 }), st = storeysOf(f), k = st.findIndex((x) => x.n > 50), plan = planOf(f, st[k], st[k + 1]?.z ?? null)
  for (const [deg, dx, dy] of [[0, 0, 0], [37, 12, -5], [200, -400, 90]]) {
    const a = (deg * Math.PI) / 180, m = Float32Array.from(walls, (_, i) => { const x = walls[i - (i % 2)], y = walls[i - (i % 2) + 1]; return i % 2 ? x * Math.sin(a) + y * Math.cos(a) + dy : x * Math.cos(a) - y * Math.sin(a) + dx })
    const fit = fitScan(m, plan)!; expect(fit.share).toBeGreaterThan(0.6); let far = 0
    for (let i = 0; i < m.length; i += 2) far = Math.max(far, Math.hypot(m[i] * Math.cos(fit.turn) - m[i + 1] * Math.sin(fit.turn) + fit.x - walls[i], m[i] * Math.sin(fit.turn) + m[i + 1] * Math.cos(fit.turn) + fit.y - walls[i + 1]))
    expect(far).toBeLessThan(0.1)
  }
}, 60_000)
