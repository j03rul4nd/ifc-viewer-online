// --- learn-from-model memory benchmark ---
// Opt-in (IDS_LEARN_BENCH=1): gathers the largest IFC in the repo with the
// editor's probe IDS and compares what crosses the worker boundary before
// (every gathered element, structured-cloned) and after (the ModelProfile
// aggregated inside the worker). v8.serialize is the structured-clone wire
// format, so its length is what postMessage copies; the heap delta of
// deserialising it is what the main thread had to hold.
//   IDS_LEARN_BENCH=1 npx vitest run scripts/ids/learn-memory.test.ts

import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { serialize, deserialize } from 'node:v8'
import { IfcAPI } from 'web-ifc'
import { gatherIdsElements } from '../../src/lib/ids/ids-gather'
import { learnProbeDoc, profileModel } from '../../src/lib/ids/ids-author'

const MODEL = process.env.IDS_LEARN_MODEL ?? 'public/models/cras/model.ifc'
const run = process.env.IDS_LEARN_BENCH === '1' && existsSync(MODEL)

const mb = (n: number): string => `${(n / 1048576).toFixed(2)} MB`

function heapOf(make: () => unknown): { bytes: number; keep: unknown } {
  const gc = (globalThis as { gc?: () => void }).gc
  gc?.()
  const before = process.memoryUsage().heapUsed
  const keep = make()
  gc?.()
  return { bytes: process.memoryUsage().heapUsed - before, keep }
}

describe.skipIf(!run)('learn from model: main-thread payload', () => {
  it('profile is a small fraction of the gathered elements', async () => {
    const api = new IfcAPI()
    await api.Init()
    const modelId = api.OpenModel(new Uint8Array(readFileSync(MODEL)))
    const elements = await gatherIdsElements(api, modelId, learnProbeDoc())
    api.CloseModel(modelId)

    const wireBefore = serialize(elements)
    const profile = profileModel(elements)
    const wireAfter = serialize(profile)
    const heapBefore = heapOf(() => deserialize(wireBefore))
    const heapAfter = heapOf(() => deserialize(wireAfter))

    console.log(`[learn-bench] ${MODEL}: ${elements.length} elements, ${profile.classes.length} classes`)
    console.log(`[learn-bench] postMessage payload before ${mb(wireBefore.length)} -> after ${mb(wireAfter.length)}`)
    console.log(`[learn-bench] main-thread heap for the reply before ${mb(heapBefore.bytes)} -> after ${mb(heapAfter.bytes)}`)
    expect(heapBefore.keep).toBeTruthy()
    expect(wireAfter.length * 20).toBeLessThan(wireBefore.length)
  }, 600_000)
})
