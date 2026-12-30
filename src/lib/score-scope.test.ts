// A score beside a model's name is that model's own, whatever else is loaded.
import { beforeEach, describe, expect, it } from 'vitest'
import type { ValidationIssue, ValidationResult } from '../types'
import { useModelStore } from '../stores/modelStore'
import { useSceneStore } from '../stores/sceneStore'
import { useValidationStore } from '../stores/validationStore'
import { recordValidationRun, __setHistoryBackend } from '../stores/projectMemoryStore'
import { appendSnapshot } from './history/history-store'
import { projectIdentity, type HealthSnapshot } from './history/snapshot'
import { currentModelFacts } from './capture/studio-actions'
import { buildCopyForAIText } from './copy-for-ai'
import { calculateQualityScore, composeMultiModelResult } from './validator'
import { currentResultForModel, resultForModel, runsToRecord, scoreScope, scoredModelCount } from './score-scope'
import { validationResultToSharePayload } from './share-report'

const RULES = ['RULE_DUPLICATE_GUID', 'RULE_EMPTY_NAME', 'RULE_MISSING_MATERIAL']
function resultOf(modelId: string, errors: number): ValidationResult {
  const issues: ValidationIssue[] = Array.from({ length: errors }, (_, i) => ({
    id: `${modelId}-${i}`, ruleId: RULES[i % RULES.length], severity: 'error', expressId: i + 1, globalId: `${modelId}g${i}`,
    ifcClass: 'IfcWall', elementName: `${modelId} wall ${i}`, message: 'x', path: [], autoFixable: false, modelId,
  }))
  const byRule: Record<string, number> = {}
  for (const i of issues) byRule[i.ruleId] = (byRule[i.ruleId] ?? 0) + 1
  const base = { issues, stats: { total: errors, errors, warnings: 0, info: 0, byRule }, durationMs: 5 }
  return { ...base, qualityScore: calculateQualityScore(base) }
}
const MODELS = [
  { id: 'a', fileName: 'Alpha.ifc', elementCount: 10 },
  { id: 'b', fileName: 'Beta.ifc', elementCount: 20 },
  { id: 'c', fileName: 'Gamma.ifc', elementCount: 30 },
]
const OWN = { a: resultOf('a', 1), b: resultOf('b', 9), c: resultOf('c', 30) }
/** The store after validating the first n models, one after the other. */
function scene(n: number, validated = n) {
  const models = MODELS.slice(0, n)
  const cachedResultsByModel = Object.fromEntries(models.slice(0, validated).map((m) => [m.id, OWN[m.id as 'a']]))
  return { models, state: { result: composeMultiModelResult(cachedResultsByModel, models.map((m) => m.id)), cachedResultsByModel } }
}

it('the joint score of these models differs from each one alone', () => {
  const joint = scene(3).state.result!.qualityScore
  expect([OWN.a, OWN.b, OWN.c].map((r) => r.qualityScore)).not.toContain(joint)
})

describe.each([1, 2, 3])('%i model(s) loaded', (n) => {
  const { models, state } = scene(n)

  it('each model has the result it has alone', () => {
    for (const m of models) expect(resultForModel(m.id, state, n)).toBe(OWN[m.id as 'a'])
  })

  it('the share link and the badge carry the picked model and its own score', () => {
    for (const m of models) {
      const s = scoreScope(m.id, state, models)!
      expect(s).toMatchObject({ modelId: m.id, fileName: m.fileName, count: 1 })
      expect(validationResultToSharePayload(s.result, s.fileName!)).toMatchObject({ file: m.fileName, score: OWN[m.id as 'a'].qualityScore, e: OWN[m.id as 'a'].stats.errors })
    }
  })

  it('with nothing picked, the score names its one model or says how many it covers', () => {
    const s = scoreScope(null, state, models)!
    expect(s.result).toBe(state.result)
    expect(s.count).toBe(n)
    expect(s.fileName).toBe(n === 1 ? 'Alpha.ifc' : null)
    expect(scoredModelCount(state, models)).toBe(n)
  })

  it('Copy for AI never puts the joint score under one file', () => {
    const text = buildCopyForAIText(scoreScope(null, state, models)!)
    if (n === 1) {
      expect(text.split('\n').slice(0, 2)).toEqual([expect.stringContaining(`Score: ${OWN.a.qualityScore}/100`), 'File: Alpha.ifc'])
    } else {
      expect(text).not.toContain('File: ')
      expect(text).toContain(`Files: ${n} models`)
      for (const m of models) expect(text).toContain(`${m.fileName}: ${OWN[m.id as 'a'].qualityScore}/100`)
    }
    expect(buildCopyForAIText(scoreScope('a', state, models)!)).toContain(`Score: ${OWN.a.qualityScore}/100`)
  })
})

it('a model not validated yet has no score, and is not counted', () => {
  const { models, state } = scene(3, 1)
  expect(resultForModel('b', state, 3)).toBeNull()
  expect(scoredModelCount(state, models)).toBe(1)
  // Beta is loaded first here: the only validated model is the one named.
  expect(scoreScope(null, state, [MODELS[1], MODELS[0]])).toMatchObject({ fileName: 'Alpha.ifc', count: 1 })
})

it('a file validated without 3D does not lend its score to the model on screen', () => {
  const state = { result: OWN.b, cachedResultsByModel: { a: OWN.a, b: OWN.b } }
  expect(resultForModel('a', state, 1)).toBe(OWN.a)
  expect(scoreScope(null, state, [MODELS[0]])!.fileName).toBeNull()
})

describe('in the stores', () => {
  const put = (n: number, active: string) => {
    const { models, state } = scene(n)
    useSceneStore.setState({ models: models as never, activeModelId: active })
    useValidationStore.setState(state)
    const m = MODELS.find((x) => x.id === active)!
    useModelStore.setState({ activeModelId: active, modelInfo: { fileName: m.fileName, elementCount: m.elementCount } as never })
  }
  beforeEach(() => { useValidationStore.getState().reset() })

  it.each([[1, 'a'], [2, 'b'], [3, 'c']] as const)('Studio, cover and model info with %i model(s) take the score of %s', (n, active) => {
    put(n, active)
    expect(currentResultForModel(active)).toBe(OWN[active])
    expect(currentModelFacts().healthScore).toBe(OWN[active].qualityScore)
  })
})

describe('project history', () => {
  /** What App does after each published result. */
  async function run(steps: Array<ReturnType<typeof scene>>, active: string) {
    const saved = new Map<string, HealthSnapshot[]>()
    __setHistoryBackend({
      kind: 'local',
      list: async (k: string) => saved.get(k) ?? [],
      add: async (s: HealthSnapshot) => { const next = appendSnapshot(saved.get(s.projectKey) ?? [], s); saved.set(s.projectKey, next); return next },
    } as never)
    const recorded = new WeakSet<ValidationResult>()
    for (const { models, state } of steps) {
      for (const { model, result } of runsToRecord(models, state, recorded, active)) {
        await recordValidationRun(result, { fileName: model.fileName, elementCount: model.elementCount, schema: null, accountEnabled: false, signedIn: false })
      }
    }
    __setHistoryBackend(null)
    return saved
  }

  it.each([1, 2, 3])('%i model(s): one entry each, with the score of the model alone', async (n) => {
    // Validated one after the other: the joint result is published each time, and once more at the end.
    const steps = [...Array.from({ length: n }, (_, i) => scene(n, i + 1)), scene(n)]
    const saved = await run(steps, 'a')
    expect(saved.size).toBe(n)
    for (const m of MODELS.slice(0, n)) {
      const own = OWN[m.id as 'a']
      expect(saved.get(projectIdentity(m.fileName).key)).toEqual([expect.objectContaining({ fileName: m.fileName, score: Math.round(own.qualityScore!), total: own.stats.total })])
    }
  })

  it('one model: every run is saved with the displayed score, so a saved project does not jump', async () => {
    const recorded = new WeakSet<ValidationResult>()
    const first = scene(1)
    const again = { ...first.state, result: resultOf('a', 4), cachedResultsByModel: {} }
    expect(runsToRecord(first.models, first.state, recorded)).toEqual([{ model: first.models[0], result: first.state.result }])
    expect(runsToRecord(first.models, again, recorded)[0].result).toBe(again.result)
    // The first file opened again gives the same result: saved again, as before.
    expect(runsToRecord(first.models, first.state, recorded)).toHaveLength(1)
  })

  it('the active model is saved last: it is the one the history bar shows', () => {
    const { models, state } = scene(3)
    expect(runsToRecord(models, state, new WeakSet(), 'a').map((r) => r.model.id)).toEqual(['b', 'c', 'a'])
  })
})
