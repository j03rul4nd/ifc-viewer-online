// The importer with one opening of the file against the importer as it comes,
// on real IFC: the converted model has to be the same, byte for byte.
import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as WEBIFC from 'web-ifc'
import { IfcImporter } from '@thatopen/fragments'
import { shareOpening } from '../src/lib/perf/one-opening'
import { watchUndrawn } from '../src/workers/undrawn-elements'

const ROOT = join(__dirname, '..')
const file = (path: string): Uint8Array => new Uint8Array(readFileSync(join(ROOT, path)))

async function convert(bytes: Uint8Array, share: boolean, failAt?: string) {
  const importer = new IfcImporter()
  importer.wasm = { path: join(ROOT, 'node_modules/web-ifc/'), absolute: true }
  let opened = 0
  const readCallback = (offset: number, size: number): Uint8Array => { if (offset === 0) opened++; return bytes.slice(offset, offset + size) }
  const end = share ? shareOpening(WEBIFC.IfcAPI, readCallback) : () => {}
  try {
    const out = await importer.process({ id: 'same', raw: true, readFromCallback: true, readCallback, progressCallback: (_, data) => {
      if (failAt && data.process === failAt) throw new Error(`stopped at ${failAt}`)
    } })
    return { hash: createHash('sha1').update(out).digest('hex'), size: out.length, opened }
  } finally { end() }
}

describe('shareOpening', () => {
  it.each(['public/HelloWorld.ifc', 'public/samples/ifc/fault-wrong-storey.ifc'])('converts %s to the same bytes, opening it once', async (path) => {
    const bytes = file(path)
    const before = await convert(bytes, false)
    const shared = await convert(bytes, true)
    expect(shared.size).toBeGreaterThan(500)
    expect({ hash: shared.hash, size: shared.size }).toEqual({ hash: before.hash, size: before.size })
    // web-ifc goes through the file twice each time it opens it.
    expect(shared.opened * 2).toBe(before.opened)
    // And the class is back to normal for whoever converts next without it.
    expect(await convert(bytes, false)).toEqual(before)
  }, 60_000)

  it.each(['geometries', 'attributes'])('starts afresh after a conversion that failed in the %s', async (phase) => {
    const good = file('public/HelloWorld.ifc')
    const before = await convert(good, false)
    await expect(convert(file('public/samples/ifc/fault-wrong-storey.ifc'), true, phase)).rejects.toThrow(phase)
    expect((await convert(good, true)).hash).toBe(before.hash)
  }, 60_000)

  it('does not hand one conversion the file of another', async () => {
    const [a, b] = [file('public/HelloWorld.ifc'), file('public/samples/ifc/fault-wrong-storey.ifc')]
    const alone = [await convert(a, false), await convert(b, false)]
    for (const [first, second] of [[true, true], [true, false], [false, true]]) {
      const together = await Promise.all([convert(a, first), convert(b, second)])
      expect(together.map((c) => c.hash)).toEqual(alone.map((c) => c.hash))
    }
  }, 60_000)

  it('works with the watch for elements left out of the 3D, twice in a row', async () => {
    const bytes = file('public/samples/ifc/fault-far-from-origin.ifc')
    const watched = async (share: boolean) => {
      const undrawn = watchUndrawn()
      try { return { ...(await convert(bytes, share)), undrawn: undrawn.result() } } finally { undrawn.stop() }
    }
    const before = await watched(false)
    for (let i = 0; i < 2; i++) {
      const shared = await watched(true)
      expect({ ...shared, opened: 0 }).toEqual({ ...before, opened: 0 })
      expect(shared.opened * 2).toBe(before.opened)
    }
  }, 60_000)

  it('leaves alone an engine it does not know', () => {
    expect(() => shareOpening(undefined, {})()).not.toThrow()
    expect(() => shareOpening(class { Init() { return 1 } }, {})()).not.toThrow()
  })
})
