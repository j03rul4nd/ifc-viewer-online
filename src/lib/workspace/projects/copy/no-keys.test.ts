// @vitest-environment node
// The key of a paid map, kept as the program keeps it, is searched for in every byte that a copy takes out.
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { gunzipSync, gzipSync, strToU8, unzipSync, zipSync } from 'fflate'
import { installBrowser, storage } from '../../round/test-kit'
import { fullHouse, houseMods, type House } from './full-house'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
const KEY = 'SECRETO-9f8e7d6c5b4a39281706', PATH_KEY = 'pk9f8e7d6c5b4a3928170655aa'
let h: House, full: typeof import('../full-backup'), ground: typeof import('../../../evidence/own-ground')
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../../workers/validator.worker'), ids: () => import('../../../../workers/ids.worker') })
  vi.stubEnv('VITE_FEATURE_SITE', '1')
  h = await houseMods(); full = await import('../full-backup'); ground = await import('../../../evidence/own-ground')
}, 60_000)

/** Every file of a zip, of the zips in it and of what is pressed with gzip, as they are read: `where` it is, and its bytes as letters. */
function* inside(z: Uint8Array, where = ''): Generator<[string, string]> {
  for (const [name, raw] of Object.entries(unzipSync(z))) {
    const b = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw
    yield [`${where}/${name}`, name + Buffer.from(b).toString('latin1')]
    if (b[0] === 0x50 && b[1] === 0x4b) yield* inside(b, `${where}/${name}`)
  }
}
const found = async (b: Blob): Promise<string[]> => { const z = new Uint8Array(await b.arrayBuffer()); return [...inside(z)].filter(([, s]) => s.includes(KEY) || s.includes(PATH_KEY)).map(([w]) => w) }

describe('the key of a paid map', () => {
  it('is in no copy, of everything or of one project, and the map is', async () => {
    const { id } = await fullHouse()
    const maps = [`https://maps.example/{z}/{x}/{y}.png?apikey=${KEY}`, `https://tiles.example/${PATH_KEY}/{z}/{x}/{y}.png`].map((address, i) => {
      const { url, keys } = ground.hideKeys(address); expect(keys).toHaveLength(1); expect(ground.keepKeys(url, keys)).toBe(true)
      return { id: `own-${i}`, name: `Paid ${i}`, url, attribution: '© Example', maxZoom: 20, side: 256, at: '2026-12-02T10:00:00.000Z', by: 'Nuria' }
    })
    await h.ev.setMap(id, { own: maps, base: { id: 'own-0', opacity: 1 } }); ground.shareGround(maps[1], true); await h.kept()
    // It is here, and it draws.
    expect(ground.ownProvider(maps[0])!.urlTemplate).toContain(KEY); expect(ground.ownProvider(maps[1])!.urlTemplate).toContain(PATH_KEY)
    expect(storage.dump().filter(([, v]) => v.includes(KEY) || v.includes(PATH_KEY)).map(([k]) => k)).toEqual(['ifc-ws-map-keys'])
    for (const one of [undefined, id]) {
      const { blob } = (await full.makeFullBackup(undefined, one))!
      expect(await found(blob), one ?? 'everything').toEqual([])
      expect([...inside(new Uint8Array(await blob.arrayBuffer()))].some(([, s]) => s.includes('maps.example/{z}/{x}/{y}.png?apikey={key}')), one ?? 'everything').toBe(true)
    }
  }, 60_000)
  it('this test finds it where it is', async () => {
    const at = strToU8(`{"url":"${KEY}"}`), z = zipSync({ 'in.zip': zipSync({ 'a.json': at, 'b.gz': gzipSync(at) }) })
    expect(await found(new Blob([z as BlobPart]))).toEqual(['/in.zip/a.json', '/in.zip/b.gz'])
  })
})
