// runValidation splits the rules between two workers. If the second one dies,
// its rules must run on the first instead of vanishing from the report.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

interface Posted { type: string; id: string; buffer?: ArrayBuffer; disk?: { file: Blob }; rules: Record<string, unknown>; skipTree?: boolean }

class FakeWorker extends EventTarget {
  static instances: FakeWorker[] = []
  readonly posted: Posted[] = []
  terminated = false
  constructor() { super(); FakeWorker.instances.push(this) }
  postMessage(msg: Posted): void { this.posted.push(msg) }
  terminate(): void { this.terminated = true }
  say(data: unknown): void { this.dispatchEvent(new MessageEvent('message', { data })) }
  crash(message = ''): void { this.dispatchEvent(new ErrorEvent('error', { message })) }
  rules(i = 0): string[] {
    return Object.entries(this.posted[i].rules).filter(([, v]) => v === true).map(([k]) => k)
  }
  /** Report every rule of a posted run as clean, then finish it. */
  finish(i = 0): void {
    const { id } = this.posted[i]
    for (const ruleId of this.rules(i)) this.report(ruleId, i)
    this.say({
      type: 'done', id,
      result: { issues: [], stats: { total: 0, errors: 0, warnings: 0, info: 0, byRule: {} }, durationMs: 1 },
    })
  }
  report(ruleId: string, i = 0): void {
    this.say({ type: 'partial', id: this.posted[i].id, ruleId, issues: [], progress: 50, status: 'ok' })
  }
}

vi.stubGlobal('Worker', FakeWorker)
const heavy = vi.hoisted(() => ({ on: false }))
vi.mock('./loading/device-profile', async (orig) => ({ ...(await orig<object>()), isMemoryConstrained: () => false, validatesAlone: () => heavy.on }))

const { runValidation, disposeValidatorWorker, publishAggregateResult, WATCHDOG_SILENCE_MS } = await import('./validator')
const { modelRegistry } = await import('./model-registry')
const { useValidationStore } = await import('../stores/validationStore')

const coverage = () => useValidationStore.getState().result!.metadata!.coverage!
const tick = () => new Promise((r) => setTimeout(r, 0))

function start(): { run: Promise<void>; w0: FakeWorker; w1: FakeWorker } {
  const run = runValidation('m', undefined, true)
  const [w0, w1] = FakeWorker.instances
  return { run, w0, w1 }
}

describe('runValidation when the second worker fails', () => {
  beforeEach(() => {
    disposeValidatorWorker()
    FakeWorker.instances = []
    const ifcBuffer = new TextEncoder().encode(`ISO-10303-21;\nHEADER;\n${'/* padding */'.repeat(8)}\n`).buffer as ArrayBuffer
    modelRegistry.register({
      modelId: 'm', fileName: 'm.ifc', ifcBuffer, opfsCacheKey: 'v3:m', expressIDToType: new Map(), loadedAt: 1,
    })
  })
  afterEach(() => { vi.useRealTimers(); modelRegistry.clear(); heavy.on = false })

  it('runs every rule once when both workers are healthy', async () => {
    const { run, w0, w1 } = start()
    w0.finish(); w1.finish()
    await run
    expect(w0.posted).toHaveLength(1)
    expect(coverage().notRunCount).toBe(0)
  })

  it('checks a heavy model with one worker and releases it when done', async () => {
    heavy.on = true
    const { run, w0, w1 } = start()
    expect(w1).toBeUndefined()
    w0.finish()
    await run
    expect(coverage().notRunCount).toBe(0)
    await tick()
    expect(w0.terminated).toBe(true)
  })

  it('sends a heavy model as its file, and its bytes only when the worker asks for them', async () => {
    heavy.on = true
    const ifcBuffer = new Uint8Array(101 * 1024 * 1024).buffer
    // The file on the disk, by its size alone: nothing on this side reads it.
    const ifcFile = Object.defineProperty(new Blob([]), 'size', { value: ifcBuffer.byteLength })
    modelRegistry.register({ ...modelRegistry.get('m')!, ifcBuffer, ifcFile })
    const { run, w0 } = start()
    expect(w0.posted[0].disk?.file).toBe(ifcFile)
    expect(w0.posted[0].buffer).toBeUndefined()
    w0.say({ type: 'need-bytes', id: w0.posted[0].id })
    expect(w0.posted).toHaveLength(2)
    expect(w0.posted[1].disk).toBeUndefined()
    expect(w0.posted[1].buffer?.byteLength).toBe(ifcBuffer.byteLength)
    expect(w0.posted[1]).toMatchObject({ type: 'validate', id: w0.posted[0].id, skipTree: false })
    expect(w0.rules(1)).toEqual(w0.rules(0))
    w0.finish(1)
    await run
    expect(coverage().notRunCount).toBe(0)
  })

  it('keeps the workers warm after a normal model', async () => {
    const { run, w0, w1 } = start()
    w0.finish(); w1.finish()
    await run; await tick()
    expect(w0.terminated || w1.terminated).toBe(false)
  })

  it('re-runs only the unreported rules on worker 0, after its own work', async () => {
    const { run, w0, w1 } = start()
    const [first, ...rest] = w1.rules()
    w1.report(first)
    w1.crash('out of memory')
    expect(w0.posted).toHaveLength(1)
    w0.finish()
    expect(w0.posted).toHaveLength(2)
    expect(w0.rules(1)).toEqual(rest)
    expect(w0.posted[1].skipTree).toBe(true)
    w0.finish(1)
    await run
    expect(coverage().notRunCount).toBe(0)
    expect(coverage().okCount).toBe(coverage().attempted.length)
  })

  it('also recovers when it reports an error message after worker 0 ended', async () => {
    const { run, w0, w1 } = start()
    w0.finish()
    w1.say({ type: 'error', id: w1.posted[0].id, message: 'WASM failed' })
    expect(w0.posted).toHaveLength(2)
    w0.finish(1)
    await run
    expect(coverage().notRunCount).toBe(0)
  })

  it('keeps the primary results, honestly partial, if the re-run dies too', async () => {
    const { run, w0, w1 } = start()
    const lost = w1.rules().length
    w1.crash()
    w0.finish()
    w0.crash('boom')
    await run
    expect(coverage().notRunCount).toBe(lost)
    expect(useValidationStore.getState().validationStatus).not.toBe('error')
  })

  it('keeps the primary results if the re-run stalls', async () => {
    vi.useFakeTimers()
    const { run, w0, w1 } = start()
    w1.crash()
    w0.finish()
    vi.advanceTimersByTime(WATCHDOG_SILENCE_MS + 1)
    await run
    expect(w0.terminated).toBe(true)
    expect(coverage().notRunCount).toBeGreaterThan(0)
  })

  it('does not re-run anything when worker 0 itself failed', async () => {
    const { run, w0, w1 } = start()
    const failed = expect(run).rejects.toThrow()
    w1.crash()
    w0.say({ type: 'error', id: w0.posted[0].id, message: 'bad file' })
    await failed
    await tick()
    expect(w0.posted).toHaveLength(1)
  })
})

describe('publishAggregateResult after the last model is removed', () => {
  it('clears the score and the issues with it', () => {
    const store = useValidationStore.getState()
    store.setResult({ issues: [], stats: { total: 0, errors: 0, warnings: 0, info: 0, byRule: {} }, durationMs: 1, qualityScore: 87 })
    for (const id of Object.keys(useValidationStore.getState().cachedResultsByModel)) store.clearValidationForModel(id)
    publishAggregateResult()
    expect(useValidationStore.getState()).toMatchObject({ result: null, partialIssues: [], validationStatus: 'idle' })
  })
})
