// @vitest-environment node
// The home converter against the site: same code (engine.mjs is generated from
// the conversion worker) and same model, on real files.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unzlibSync } from 'fflate'
import { SingleThreadedFragmentsModel } from '@thatopen/fragments'
import { ENGINE_FILE, engineSource } from './build-runner-engine.mjs'
import { convertInChild } from '../hp-server/joel-ifc-worker/runner/index.mjs'

const ROOT = join(__dirname, '..')
const lf = (text: string): string => text.replace(/\r\n/g, '\n') // a Windows checkout

it('the home converter has the conversion code of the site (node scripts/build-runner-engine.mjs)', async () => {
  expect(lf(readFileSync(ENGINE_FILE, 'utf8')) === lf(await engineSource()), 'engine.mjs is behind: run node scripts/build-runner-engine.mjs').toBe(true)
})

it('and the same versions of the libraries', () => {
  const read = (path: string) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))
  const site = read('package-lock.json').packages
  for (const [name, version] of Object.entries(read('hp-server/joel-ifc-worker/runner/package.json').dependencies)) {
    expect(`${name} ${version}`).toBe(`${name} ${site[`node_modules/${name}`].version}`)
  }
})

// ── The same model ───────────────────────────────────────────────────────────
type Reply = { type: string; message?: string; fragmentsBuffer?: ArrayBuffer }
const scope = globalThis as unknown as { self?: unknown }
const before = scope.self
let out = ''

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'same-model-'))
  vi.stubEnv('DEV', false)
  vi.stubEnv('BASE_URL', join(ROOT, 'node_modules/web-ifc/'))
  scope.self = {}
  await import('../src/workers/ifc-parser.worker')
})
afterAll(() => { scope.self = before; vi.unstubAllEnvs(); rmSync(out, { recursive: true, force: true }) })

/** The site's own worker, given the bytes as a page gives them. */
function onTheSite(path: string): Promise<Uint8Array> {
  const worker = scope.self as { postMessage(m: Reply): void; onmessage(e: { data: unknown }): void }
  const bytes = new Uint8Array(readFileSync(join(ROOT, path)))
  return new Promise((resolve, reject) => {
    worker.postMessage = (m) => {
      if (m.type === 'result') resolve(new Uint8Array(m.fragmentsBuffer!))
      if (m.type === 'error') reject(new Error(m.message))
    }
    worker.onmessage({ data: { type: 'parse', id: 'site', fileName: path, buffer: bytes.buffer } })
  })
}

async function onTheServer(path: string): Promise<Uint8Array> {
  const file = join(out, 'model.frag')
  const r = await convertInChild(join(ROOT, path), file, { timeoutMs: 60_000, heapMb: 2000 })
  expect(r).toMatchObject({ ok: true })
  return new Uint8Array(readFileSync(file))
}

function describeModel(frag: Uint8Array) {
  const model = new SingleThreadedFragmentsModel('m', frag)
  try {
    const classes = Object.fromEntries(Object.entries(model.getItemsOfCategories([/.*/])).map(([k, v]) => [k, v.length]).sort())
    const box = (model as unknown as { _virtualModel: { getFullBBox(): { min: object; max: object } } })._virtualModel.getFullBBox()
    return {
      elements: Object.values(classes).reduce((a: number, b) => a + (b as number), 0),
      drawn: model.getItemsWithGeometry().length, classes, box: { min: { ...box.min }, max: { ...box.max } },
    }
  } finally { model.dispose() }
}

describe('the server gives the model of the site', () => {
  it.each([
    ['IFC2x3', 'public/Ifc2x3_Duplex_Architecture.ifc', 'IFCWALLSTANDARDCASE'],
    ['IFC4', 'public/samples/ifc/residential-tower.ifc', 'IFCWALL'],
    ['IFC4.3, with a railway', 'public/models/tokyo/waseda-tram-stop.ifc', 'IFCRAILWAY'],
    ['far coordinates', 'public/samples/ifc/fault-far-from-origin.ifc', 'IFCWALL'],
  ])('%s: %s', async (_name, path, has) => {
    const [site, server] = [await onTheSite(path), await onTheServer(path)]
    const want = describeModel(site)
    expect(want.classes[has]).toBeGreaterThan(0)
    expect(want.drawn).toBeGreaterThan(0)
    expect(Object.values(want.box.max).every(Number.isFinite)).toBe(true)
    expect(describeModel(server)).toEqual(want)
    // Not one byte apart but the 36 of the model's random id.
    const [a, b] = [unzlibSync(site), unzlibSync(server)]
    expect(b.length).toBe(a.length)
    let first = -1, last = -1
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { if (first < 0) first = i; last = i }
    expect(last - first).toBeLessThan(36)
  }, 120_000)
})
