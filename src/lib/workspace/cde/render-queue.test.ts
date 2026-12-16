import { describe, it, expect, vi } from 'vitest'
import { CLIP_MAX_BYTES, RENDER_MAX_BYTES, createRenderQueue, isBlankPixels, keepClip, renderPlan, type RenderResult } from './render-queue'
import { COVER_VERSION, renderCover, ifcFacts } from './preview'
import { memoryCdeStore } from './store'

const ifc = (size: number, name = 'a.ifc') => ({ type: 'ifc' as const, name, size })

describe('renderPlan', () => {
  it('renders models with a clip by default', () => {
    expect(renderPlan(ifc(5e6))).toBe('clip')
    expect(renderPlan(ifc(5e6, 'm.frag'))).toBe('clip')
  })
  it('skips files over 150 MB, empty files and non-models', () => {
    expect(renderPlan(ifc(RENDER_MAX_BYTES + 1))).toBe('none')
    expect(renderPlan(ifc(RENDER_MAX_BYTES))).toBe('clip')
    expect(renderPlan(ifc(0))).toBe('none')
    expect(renderPlan({ type: 'pdf', name: 'a.pdf', size: 10 })).toBe('none')
    expect(renderPlan({ type: 'ifc', name: 'a.ifczip', size: 10 })).toBe('none')
  })
  it('low-memory devices get a cover but no clip', () => {
    expect(renderPlan(ifc(5e6), 4)).toBe('cover')
    expect(renderPlan(ifc(5e6), 2)).toBe('cover')
    expect(renderPlan(ifc(5e6), 8)).toBe('clip')
  })
})

describe('keepClip', () => {
  it('drops clips over the cap and empty ones', () => {
    expect(keepClip(new Blob([new Uint8Array(10)]))).toBeDefined()
    expect(keepClip(new Blob([new Uint8Array(CLIP_MAX_BYTES + 1)]))).toBeUndefined()
    expect(keepClip(new Blob([]))).toBeUndefined()
    expect(keepClip(undefined)).toBeUndefined()
  })
})

describe('createRenderQueue', () => {
  const ok = (): RenderResult => ({ image: new Blob(['x']) })
  it('runs one job at a time, in order', async () => {
    const log: string[] = []
    let active = 0, max = 0
    const q = createRenderQueue(async (id) => {
      active++; max = Math.max(max, active); log.push(`start ${id}`)
      await new Promise((r) => setTimeout(r, 5))
      log.push(`end ${id}`); active--
      return ok()
    })
    await Promise.all([q.enqueue('a', 'clip'), q.enqueue('b', 'cover'), q.enqueue('c', 'clip')])
    expect(max).toBe(1)
    expect(log).toEqual(['start a', 'end a', 'start b', 'end b', 'start c', 'end c'])
  })
  it('shares the job of a file already queued, and reports pending', async () => {
    const run = vi.fn(async () => ok())
    const q = createRenderQueue(run)
    const p1 = q.enqueue('a', 'clip'), p2 = q.enqueue('a', 'clip')
    expect(p1).toBe(p2)
    expect(q.pending('a')).toBe(true)
    await p1
    expect(run).toHaveBeenCalledTimes(1)
    expect(q.pending('a')).toBe(false)
  })
  it('a failing or timed-out job resolves null and the next one still runs', async () => {
    const q = createRenderQueue(async (id) => {
      if (id === 'bad') throw new Error('boom')
      if (id === 'slow') return new Promise<RenderResult>(() => {})
      return ok()
    }, 20)
    const [bad, slow, good] = await Promise.all([q.enqueue('bad', 'clip'), q.enqueue('slow', 'clip'), q.enqueue('good', 'clip')])
    expect(bad).toBeNull()
    expect(slow).toBeNull()
    expect(good).not.toBeNull()
  })
  it('notifies subscribers when a job starts and ends', async () => {
    const q = createRenderQueue(async () => ok())
    const seen: string[] = []
    const off = q.subscribe((id) => seen.push(id))
    await q.enqueue('a', 'cover')
    off()
    await q.enqueue('b', 'cover')
    expect(seen).toEqual(['a', 'a'])
  })
})

describe('isBlankPixels', () => {
  const frame = (fn: (i: number) => [number, number, number]) => {
    const a = new Uint8ClampedArray(64 * 40 * 4)
    for (let i = 0; i < 64 * 40; i++) { const [r, g, b] = fn(i); a.set([r, g, b, 255], i * 4) }
    return a
  }
  it('flags all-black and flat frames', () => {
    expect(isBlankPixels(frame(() => [0, 0, 0]))).toBe(true)
    expect(isBlankPixels(frame(() => [240, 240, 240]))).toBe(true)
    expect(isBlankPixels(frame((i) => (i % 2 ? [0, 0, 0] : [1, 1, 1])))).toBe(true)
    expect(isBlankPixels(new Uint8ClampedArray(0))).toBe(true)
  })
  it('passes a frame with a model in it', () => {
    expect(isBlankPixels(frame((i) => { const x = i % 64, y = Math.floor(i / 64); return x > 20 && x < 44 && y > 10 && y < 30 ? [90 + x, 95, 130 + y] : [235, 236, 238] }))).toBe(false)
  })
})

describe('visibility gate', () => {
  it('holds jobs until the gate opens, then runs them', async () => {
    let open!: () => void
    let gated = true
    const gate = () => (gated ? new Promise<void>((r) => { open = () => { gated = false; r() } }) : Promise.resolve())
    const run = vi.fn(async (): Promise<RenderResult> => ({ image: new Blob(['x']) }))
    const q = createRenderQueue(run, 1000, gate)
    const p = q.enqueue('a', 'clip')
    await new Promise((r) => setTimeout(r, 20))
    expect(run).not.toHaveBeenCalled()
    expect(q.pending('a')).toBe(true)
    open()
    expect(await p).not.toBeNull()
    expect(run).toHaveBeenCalledTimes(1)
  })
})

describe('render cover kind', () => {
  it('keeps the facts, drops the failure flag, and round-trips through the store', async () => {
    const facts = { ...ifcFacts("FILE_SCHEMA(('IFC4'));\n#1=IFCWALL('x',$,$);"), renderFailed: true }
    const image = new Blob(['img'], { type: 'image/webp' }), clip = new Blob(['vid'], { type: 'video/webm' })
    const c = renderCover(facts, image, clip)
    expect(c.kind).toBe('render')
    expect(c.facts.schema).toBe('IFC4')
    expect(c.facts.renderFailed).toBeUndefined()
    expect(renderCover(facts, image)).not.toHaveProperty('clip')
    const store = memoryCdeStore()
    await store.putCover('f1', COVER_VERSION, c)
    const hit = await store.getCover('f1')
    expect(hit?.v).toBe(COVER_VERSION)
    expect(hit?.cover).toBe(c)
    expect(COVER_VERSION).toBeGreaterThanOrEqual(4)
  })
})
