// ─── render-scheduler tests ───────────────────────────────────────────────────
// The cascade must hand the main thread back with the best primitive there is,
// fall back cleanly where it is not, classify weak devices without punishing
// browsers that simply do not say, and never let a pre-compile hang a build.

import { describe, it, expect, afterEach, vi } from 'vitest'
import {
  yieldToMain, deviceBudget, __resetDeviceBudget, precompile, mapLimited, slice, nextSlice, runSliced,
} from './render-scheduler'
import { runToEnd, type Steps } from './steps'
import * as THREE from 'three'

const g = globalThis as unknown as { scheduler?: unknown; navigator: Record<string, unknown> }

afterEach(() => {
  delete g.scheduler
  __resetDeviceBudget()
  vi.restoreAllMocks()
})

describe('yieldToMain', () => {
  it('prefers scheduler.yield, then scheduler.postTask', async () => {
    const y = vi.fn(() => Promise.resolve())
    g.scheduler = { yield: y, postTask: vi.fn() }
    await yieldToMain()
    expect(y).toHaveBeenCalledTimes(1)

    const post = vi.fn((cb: () => void) => { cb(); return Promise.resolve() })
    g.scheduler = { postTask: post }
    await yieldToMain('background')
    expect(post).toHaveBeenCalledWith(expect.any(Function), { priority: 'background' })
  })

  it('resolves with no scheduler at all', async () => {
    await expect(yieldToMain()).resolves.toBeUndefined()
  })
})

describe('deviceBudget', () => {
  const setNav = (extra: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(extra)) {
      Object.defineProperty(globalThis.navigator, k, { value: v, configurable: true })
    }
  }

  it('assumes a capable device when the browser says nothing', () => {
    setNav({ deviceMemory: undefined, hardwareConcurrency: undefined, connection: undefined })
    expect(deviceBudget().tier).toBe('high')
  })

  it('marks a small-memory, dual-core device on a data saver as low', () => {
    setNav({ deviceMemory: 2, hardwareConcurrency: 2, connection: { saveData: true } })
    const b = deviceBudget()
    expect(b.tier).toBe('low')
    expect(b.heavyScenery).toBe(false)
    expect(b.fetchConcurrency).toBeLessThan(4)
    expect(b.reasons.length).toBeGreaterThan(0)
  })

  it('treats a software rasteriser as low whatever else the device claims', () => {
    setNav({ deviceMemory: 16, hardwareConcurrency: 16, connection: undefined })
    const gl = {
      getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }),
      getParameter: () => 'Google SwiftShader',
      RENDERER: 2,
    } as unknown as WebGLRenderingContext
    expect(deviceBudget(gl).tier).toBe('low')
  })
})

describe('precompile', () => {
  /** A renderer whose one material's program answers `isReady` as told. */
  const fake = (isReady: () => boolean) => {
    const material = new THREE.MeshBasicMaterial()
    const programs = new Map<THREE.Material, { currentProgram?: { isReady(): boolean } }>([[material, { currentProgram: { isReady } }]])
    // What three does on `dispose`: forget the material, and hand out a blank entry from then on.
    material.addEventListener('dispose', () => programs.delete(material))
    const compile = vi.fn(() => new Set([material]))
    const renderer = { compile, properties: { get: (m: THREE.Material) => programs.get(m) ?? {} } }
    return { material, compile, renderer: renderer as unknown as THREE.WebGLRenderer }
  }
  const object = new THREE.Object3D()
  const camera = new THREE.PerspectiveCamera()

  it('waits until the programs are ready', async () => {
    let asked = 0
    const { renderer, compile } = fake(() => ++asked === 3)
    await precompile(renderer, object, camera, null)
    expect(compile).toHaveBeenCalledWith(object, camera, null)
    expect(asked).toBe(3)
  })

  it('ends when a material is disposed of while it compiles', async () => {
    const { renderer, material } = fake(() => false)
    let ended = false
    const wait = precompile(renderer, object, camera, null, 60_000).then(() => { ended = true })
    await new Promise((r) => setTimeout(r, 30))
    expect(ended).toBe(false)
    material.dispose()
    await wait
    expect(ended).toBe(true)
  })

  it('stops asking at its timeout, so what is disposed of later is never looked up', async () => {
    const isReady = vi.fn(() => false)
    const { renderer } = fake(isReady)
    await precompile(renderer, object, camera, null, 30)
    const asked = isReady.mock.calls.length
    await new Promise((r) => setTimeout(r, 50))
    expect(isReady).toHaveBeenCalledTimes(asked)
  })

  it('never throws', async () => {
    const { renderer, compile } = fake(() => true)
    compile.mockImplementation(() => { throw new Error('no') })
    await expect(precompile(renderer, object, camera, null)).resolves.toBeUndefined()
  })

  it('is a no-op without the method or a camera', async () => {
    await expect(precompile({} as THREE.WebGLRenderer, new THREE.Object3D(), null, null)).resolves.toBeUndefined()
  })
})

describe('mapLimited', () => {
  it('keeps order and never exceeds its limit', async () => {
    let inFlight = 0
    let peak = 0
    const out = await mapLimited([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      inFlight++; peak = Math.max(peak, inFlight)
      await new Promise((r) => setTimeout(r, 5))
      inFlight--
      return n * 10
    })
    expect(out).toEqual([10, 20, 30, 40, 50, 60, 70])
    expect(peak).toBe(3)
  })
})

describe('slice', () => {
  it('comes due once its budget is spent', () => {
    const s = slice(0)
    const until = performance.now() + 2
    while (performance.now() < until) { /* spin */ }
    expect(s.due()).toBe(true)
    s.reset()
    expect(slice(1e6).due()).toBe(false)
  })
})

describe('runSliced', () => {
  /** Ten steps that spin for `ms` each, then return what they counted. */
  function* spinning(ms: number, log: string[]): Steps<number> {
    let n = 0
    try {
      for (let i = 0; i < 10; i++) {
        const until = performance.now() + ms
        while (performance.now() < until) { /* spin */ }
        n++
        yield
      }
      return n
    } finally {
      log.push('closed')
    }
  }

  it('returns what the steps return, and what runToEnd returns', async () => {
    const yieldTo = vi.fn(() => Promise.resolve())
    await expect(runSliced(spinning(0, []), { budgetMs: 1e6, yieldTo })).resolves.toBe(10)
    expect(runToEnd(spinning(0, []))).toBe(10)
    // Never due, so it never had to give way.
    expect(yieldTo).not.toHaveBeenCalled()
  })

  it('gives way whenever a slice is spent', async () => {
    const yieldTo = vi.fn(() => Promise.resolve())
    await expect(runSliced(spinning(1, []), { budgetMs: 0, yieldTo })).resolves.toBe(10)
    expect(yieldTo).toHaveBeenCalledTimes(10)
  })

  it('stops, and closes the steps, when the build is no longer wanted', async () => {
    const log: string[] = []
    let calls = 0
    const out = await runSliced(spinning(1, log), {
      budgetMs: 0, yieldTo: () => Promise.resolve(), alive: () => ++calls < 3,
    })
    expect(out).toBeUndefined()
    expect(calls).toBe(3)
    // `finally` ran: nothing the generator held is left half-open.
    expect(log).toEqual(['closed'])
  })
})

describe('nextSlice', () => {
  it('keeps short slices where the page answers at once', () => {
    expect(nextSlice(12, 0)).toBe(12)
    expect(nextSlice(12, 16)).toBe(12)
  })
  it('grows with what the page takes for itself, and stays under a long task', () => {
    expect(nextSlice(12, 60)).toBe(30)
    expect(nextSlice(12, 900)).toBe(40)
  })
  it('never shortens a budget the caller asked for', () => {
    expect(nextSlice(80, 900)).toBe(80)
  })
  it('pauses at every step when asked to, however slow the page is', () => {
    expect(nextSlice(0, 900)).toBe(0)
  })
})
