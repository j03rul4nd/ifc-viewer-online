// A converted model has no IFC bytes. What reads them must say so, and must
// never answer with another model's result.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import '../i18n/config'

const posted: unknown[] = []
class FakeWorker extends EventTarget {
  postMessage(m: unknown): void { posted.push(m) }
  terminate(): void { /* nothing to stop */ }
}
vi.stubGlobal('Worker', FakeWorker)

const { lacksIfc, needsIfcText } = await import('./ifc-availability')
const { modelRegistry } = await import('./model-registry')
const { runValidation, runValidationAll } = await import('./validator')
const { computeTakeoff } = await import('./takeoff')
const { useModelStore } = await import('../stores/modelStore')
const { useSceneStore } = await import('../stores/sceneStore')
const { useValidationStore } = await import('../stores/validationStore')
const { useEditorStore } = await import('../stores/editorStore')
const { useToastStore } = await import('../stores/toastStore')

const IFC = new TextEncoder().encode(`ISO-10303-21;\nHEADER;\n${'/* padding */'.repeat(8)}\n`).buffer as ArrayBuffer
const register = (modelId: string, ifcBuffer: ArrayBuffer): void => modelRegistry.register({
  modelId, fileName: modelId, ifcBuffer, opfsCacheKey: modelId, expressIDToType: new Map(), loadedAt: 1,
})
const toasts = (): string[] => useToastStore.getState().toasts.map((t) => t.message)

beforeEach(() => {
  posted.length = 0
  useToastStore.setState({ toasts: [] })
  register('Tower.frag', new ArrayBuffer(0))
  // The legacy single-model buffer still holds ANOTHER model's IFC.
  useModelStore.setState({ ifcBuffer: IFC })
})
afterEach(() => {
  modelRegistry.clear()
  useModelStore.setState({ ifcBuffer: null })
  useValidationStore.getState().reset()
})

describe('a model without its original IFC', () => {
  it('is told apart from a complete one and from an unknown id', () => {
    register('house.ifc', IFC)
    expect([lacksIfc('Tower.frag'), lacksIfc('house.ifc'), lacksIfc('nope'), lacksIfc(null)]).toEqual([true, false, false, false])
  })

  it('is not validated with another model\'s bytes: no run, no score, a reason', async () => {
    await runValidation('Tower.frag', undefined, true)
    expect(posted).toEqual([])
    expect(useValidationStore.getState().result).toBeNull()
    expect(useValidationStore.getState().validationStatus).toBe('idle')
    expect(toasts()).toEqual([needsIfcText()])
  })

  it('"validate all" with nothing else in the scene ends with the same reason', async () => {
    useSceneStore.setState({ models: [{ id: 'Tower.frag' }] as never })
    await runValidationAll(undefined, true)
    useSceneStore.setState({ models: [] })
    expect(posted).toEqual([])
    expect(toasts()).toEqual([needsIfcText()])
  })

  it('beside a complete model, "validate all" names what it skipped and runs the other', async () => {
    register('house.ifc', IFC)
    useSceneStore.setState({ models: [{ id: 'Tower.frag' }, { id: 'house.ifc' }] as never })
    void runValidationAll(undefined, true)
    await vi.waitFor(() => expect(posted.length).toBeGreaterThan(0))
    useSceneStore.setState({ models: [] })
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]).toMatch(/^1 model was not validated/)
  })

  it('takes no edit: there is no IFC to write it into', () => {
    useEditorStore.getState().addCommand({
      id: '1', timestamp: 1, modelId: 'Tower.frag', description: 'rename',
      diffs: [{ type: 'RENAME', expressId: 1, field: 'Name', oldValue: 'a', newValue: 'b' }],
    })
    expect(useEditorStore.getState().diffs).toEqual([])
    expect(toasts()).toEqual([needsIfcText()])
  })

  it('computes no quantities', async () => {
    await computeTakeoff('Tower.frag')
    expect(posted).toEqual([])
    expect(toasts()).toEqual([needsIfcText()])
  })
})
