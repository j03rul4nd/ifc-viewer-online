// @vitest-environment node
// Against fragments' own FragmentsModels, with a worker we control: the guard
// leans on private parts, so an engine update that moves them must fail here.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FragmentsModels } from '@thatopen/fragments'
import { fetchWorkerScript, guardFragments, LOAD_SILENCE_MS, START_TIMEOUT_MS, type FragmentsGuard } from './fragments-guard'

type Mode = 'dead' | 'answers' | 'mute-after-ping' | 'refuses'
let mode: Mode
let made: FakeWorker[]

class FakeWorker extends EventTarget {
  terminated = false
  port: MessagePort | null = null
  constructor(readonly url: string) {
    super()
    if (mode === 'refuses') throw new Error('blocked')
    made.push(this)
  }
  postMessage(port: MessagePort): void {
    this.port = port
    port.onmessage = ({ data }) => {
      if (mode === 'dead' || (mode === 'mute-after-ping' && data.class !== 10)) return
      port.postMessage({ ...data, toMainThread: true, boundingBox: { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } } })
    }
  }
  fail(): void { this.dispatchEvent(new Event('error')) }
  terminate(): void { this.terminated = true; this.port?.close() }
}

const tick = () => new Promise((r) => setImmediate(r))
const settle = async () => { for (let i = 0; i < 8; i++) await tick() }
let core: FragmentsModels
let guard: FragmentsGuard
let lost: string[]
type Fetching = { _connection: { fetch(i: object): Promise<unknown>; _data: { getThreadAmount(): number } } }
const conn = () => (core as unknown as Fetching)._connection
const create = (modelId: string) => conn().fetch({ class: 0, modelId })

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  made = []; lost = []; mode = 'answers'
  vi.stubGlobal('Worker', FakeWorker)
  core = new FragmentsModels('/assets/worker-x.mjs', { maxWorkers: 2 })
  guard = guardFragments(core, '/assets/worker-x.mjs', { fetchScript: async () => 'blob:engine', onLost: (ids) => lost.push(...ids) })
  await guard.ready()
})
afterEach(() => { guard.dispose(); vi.useRealTimers(); vi.unstubAllGlobals() })

describe('guardFragments', () => {
  it('starts workers from the downloaded script and lets a healthy load through', async () => {
    await expect(create('a')).resolves.toMatchObject({ modelId: 'a' })
    expect(made[0].url).toBe('blob:engine')
  })

  it('rejects the load when the worker never starts, and the next one gets a new worker', async () => {
    mode = 'dead'
    const load = create('a')
    const check = expect(load).rejects.toMatchObject({ code: 'worker-init' })
    await settle()
    made[0].fail()
    await check
    expect(made[0].terminated).toBe(true)
    expect(lost).toEqual(['a'])
    expect(conn()._data.getThreadAmount()).toBe(0)
    mode = 'answers'
    await expect(create('a2')).resolves.toBeTruthy()
    expect(made).toHaveLength(2)
  })

  it('gives up on a worker that says nothing at all', async () => {
    mode = 'dead'
    const check = expect(create('a')).rejects.toMatchObject({ code: 'worker-init' })
    await settle()
    vi.advanceTimersByTime(START_TIMEOUT_MS)
    await check
  })

  it('gives up on a load that goes silent, not on a slow one that keeps talking', async () => {
    mode = 'mute-after-ping'
    const load = create('a')
    let ended = false
    load.catch(() => { ended = true })
    await settle()
    vi.advanceTimersByTime(LOAD_SILENCE_MS - 5_000)
    made[0].port!.postMessage({ class: 9, modelId: 'a' })
    await settle()
    vi.advanceTimersByTime(LOAD_SILENCE_MS - 5_000)
    await settle()
    expect(ended).toBe(false)
    vi.advanceTimersByTime(10_000)
    await expect(load).rejects.toMatchObject({ code: 'worker-crash' })
  })

  it('a loaded model whose worker crashes does not block the others or start ghosts', async () => {
    await create('a')
    await create('b')
    expect(made).toHaveLength(2)
    made[0].fail()
    await expect(conn().fetch({ class: 5, modelId: 'a' })).resolves.toBeTruthy()             // refresh
    await expect(conn().fetch({ class: 2, modelId: 'a' })).rejects.toMatchObject({ code: 'worker-crash' }) // query
    await expect(conn().fetch({ class: 2, modelId: 'b' })).resolves.toBeTruthy()
    expect(made).toHaveLength(2)
  })

  it('reports a worker the browser refuses to create', async () => {
    mode = 'refuses'
    await expect(create('a')).rejects.toMatchObject({ code: 'worker-init' })
  })

  it('ends an open load when the viewer closes', async () => {
    mode = 'mute-after-ping'
    const check = expect(create('a')).rejects.toBeTruthy()
    await settle()
    guard.dispose()
    await check
  })
})

describe('fetchWorkerScript', () => {
  it('refuses the page a server answers with for a file that is gone', async () => {
    const page = async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })
    expect(await fetchWorkerScript('/x.mjs', page as typeof fetch)).toBeNull()
    expect(await fetchWorkerScript('/x.mjs', (async () => { throw new TypeError('offline') }) as typeof fetch)).toBeNull()
    const js = async () => new Response('1', { headers: { 'content-type': 'application/javascript' } })
    expect(await fetchWorkerScript('/x.mjs', js as typeof fetch)).toMatch(/^blob:/)
  })
})
