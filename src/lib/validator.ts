// ─── Validator launcher ────────────────────────────────────────────────────────
// Creates/reuses a validator worker and orchestrates streaming validation results
// into the Zustand validation store.
//
// Resilience features:
//   • Buffer pre-flight — rejects empty/stub buffers before touching the worker.
//   • Worker recovery — fatal script errors clear the singleton so the next call
//     spawns a fresh instance (handles WASM SIGABRT on GitHub Pages).
//   • Toast notifications — user-facing errors surface as a translated toast.
//   • Exhaustive message routing — ts-pattern match() ensures every message type
//     is handled; unhandled types produce a TypeScript error at compile time.
//   • Model-aware — all operations accept an optional modelId so results are
//     stored under the correct model key when multiple models are loaded.

import type { ContextSummaryV1 } from './context/types'
import { match } from 'ts-pattern'
import { useValidationStore } from '../stores/validationStore'
import { useModelStore }      from '../stores/modelStore'
import { useSceneStore }      from '../stores/sceneStore'
import { modelRegistry }      from './model-registry'
import i18n from 'i18next'
import { lacksIfc, refuseWithoutIfc } from './ifc-availability'
import { toast } from '../stores/toastStore'
import { createLogger }       from './logger'
import { validatesAlone, VALIDATE_ALONE_BYTES } from './loading/device-profile'
import { asksForBytes } from './perf/from-disk'
import { sendIfc } from './perf/send-ifc'
import { checkEnded, checkStarted } from './perf/check-jobs'
import { appBus }             from './event-bus'
import { parseSpatialNodeArray } from './type-guards'
import { parseValidationResultMsg, parseValidatorMsg } from './worker-schemas'
import { WorkerError, ValidationError, toAppError, formatDevError } from './errors'
import type { RulesConfig, ValidationResult, ValidationIssue, ValidationCategoryType, RuleCoverageEntry, RuleCoverageStatus, ValidationCoverage } from '../types'
import { RULE_METADATA }                      from '../types'
import { recordValidationRun }                from './validation-analytics'
import type { ValidatorOutMessage }            from '../workers/validator.worker'

// The quality score lives in its own module so it runs outside the browser
// (the local MCP server scores models with it); re-exported for the app.
import { calculateQualityScore } from './quality-score'
export { explainQualityScore, calculateQualityScore, __scoreWeights } from './quality-score'
export type { ScoreContribution } from './quality-score'

const log = createLogger('Validator')

// ── Coverage helpers ──────────────────────────────────────────────────────────

const COVERAGE_RANK: Record<RuleCoverageStatus, number> = { ok: 0, 'not-run': 1, failed: 2 }

/** Worst (most severe) of two coverage statuses. failed > not-run > ok. */
function worstStatus(a: RuleCoverageStatus | undefined, b: RuleCoverageStatus): RuleCoverageStatus {
  if (a === undefined) return b
  return COVERAGE_RANK[a] >= COVERAGE_RANK[b] ? a : b
}

/**
 * Build a ValidationCoverage from the full attempted-rule set plus whatever
 * per-rule outcomes were reported. Any attempted rule with no reported status is
 * 'not-run' — that's what makes a silent worker failure visible instead of
 * masquerading as a clean pass.
 */
export function buildCoverage(
  attempted: string[],
  known: Map<string, RuleCoverageEntry>,
  /**
   * Entities no worker could read, summed across the pool. Defaults to 0 so a
   * caller that predates the count reports an honest "none seen" rather than
   * being forced to invent a number.
   */
  unreadableEntities = 0,
): ValidationCoverage {
  const entries: RuleCoverageEntry[] = attempted.map(
    (ruleId) => known.get(ruleId) ?? { ruleId, status: 'not-run' },
  )
  let okCount = 0, failedCount = 0, notRunCount = 0
  for (const e of entries) {
    if (e.status === 'ok') okCount++
    else if (e.status === 'failed') failedCount++
    else notRunCount++
  }
  return {
    attempted,
    entries,
    okCount,
    failedCount,
    notRunCount,
    // Summed across the pool: with several workers on one model, each reports
    // only what IT could not read, and the user cares about the model.
    unreadableEntities,
    complete: failedCount === 0 && notRunCount === 0,
  }
}

// ── Multi-model result composition ──────────────────────────────────────────────

/**
 * Build the aggregate ValidationResult shown in the panel from per-model results.
 *
 * The store holds one displayed `result`, but the scene can contain several
 * models. Rather than letting each run overwrite the previous model's result,
 * we recompose the displayed result from every model's cached result so the
 * panel always shows issues from ALL validated models. Issues already carry
 * their `modelId` stamp (added in runValidation), so the per-model filter in the
 * panel keeps working.
 *
 * @param perModel  modelId → that model's ValidationResult (from cachedResultsByModel)
 * @param order     modelIds in scene order, so issues stay grouped predictably
 */
export function composeMultiModelResult(
  perModel: Record<string, ValidationResult>,
  order: string[],
): ValidationResult | null {
  const ids = order.filter((id) => perModel[id])
  // Include any cached models not in the provided order (defensive)
  for (const id of Object.keys(perModel)) if (!ids.includes(id)) ids.push(id)
  if (ids.length === 0) return null

  // Single model: return it as-is (no need to recompute identical aggregates).
  if (ids.length === 1) return perModel[ids[0]]

  const allIssues: ValidationIssue[] = []
  const byRule: Record<string, number> = {}
  let errors = 0, warnings = 0, info = 0
  let durationMs = 0

  // Combine coverage defensively: union the attempted sets and keep the worst
  // status seen per rule, so the aggregate can never look "complete" when any
  // single model's run was partial. Skipped entirely when no model carries
  // coverage (legacy cached results) → metadata.coverage stays undefined = "unknown".
  const attemptedSet = new Set<string>()
  const covByRule = new Map<string, RuleCoverageEntry>()
  let anyCoverage = false

  for (const id of ids) {
    const r = perModel[id]
    for (const issue of r.issues) {
      // Ensure the modelId stamp is present even for legacy cached results.
      allIssues.push(issue.modelId ? issue : { ...issue, modelId: id })
    }
    for (const [rule, n] of Object.entries(r.stats.byRule ?? {})) {
      byRule[rule] = (byRule[rule] ?? 0) + n
    }
    errors   += r.stats.errors
    warnings += r.stats.warnings
    info     += r.stats.info
    durationMs += r.durationMs

    const cov = r.metadata?.coverage
    if (cov) {
      anyCoverage = true
      for (const ruleId of cov.attempted) attemptedSet.add(ruleId)
      for (const e of cov.entries) {
        const prev = covByRule.get(e.ruleId)
        covByRule.set(e.ruleId, {
          ruleId: e.ruleId,
          status: worstStatus(prev?.status, e.status),
          error:  e.error ?? prev?.error,
        })
      }
    }
  }

  // Summed, not maxed: each model (and each pool worker) reports only what IT
  // could not read, and the user cares about the delivery rather than the worker.
  const unreadable = ids.reduce((n, id) => n + (perModel[id].unreadableEntities ?? 0), 0)
  const coverage = anyCoverage
    ? buildCoverage([...attemptedSet], covByRule, unreadable)
    : undefined

  const merged: ValidationResult = {
    unreadableEntities: unreadable,
    issues: allIssues,
    stats:  { total: allIssues.length, errors, warnings, info, byRule },
    durationMs,
    ...(coverage ? { metadata: { coverage } } : {}),
    // Federation: the largest model's summary drives context detection.
    ...pickContextSummary(ids.map((id) => perModel[id].contextSummary)),
  }
  return { ...merged, qualityScore: calculateQualityScore(merged) }
}

/**
 * Recompose and publish the aggregate result from all per-model cached results.
 * Called after each per-model run finishes so the panel reflects every model,
 * and after a model is removed so its issues drop out of the displayed result.
 *
 * Exported so App.tsx can call it after removing a model from the scene.
 */
export function publishAggregateResult(): void {
  const vs = useValidationStore.getState()
  const order = useSceneStore.getState().models.map((m) => m.id)
  const aggregate = composeMultiModelResult(vs.cachedResultsByModel, order)
  if (aggregate) {
    vs.setResult(aggregate)
  } else {
    // No validated models remain — clear the displayed result.
    vs.setValidationStatus('idle')
  }
}

// ── Worker pool ───────────────────────────────────────────────────────────────
// Two long-lived workers are kept warm to allow rule-parallel execution.
// Pool slot 0 (primary): runs ~half the rules + spatial tree building.
// Pool slot 1 (secondary): runs the other ~half, skipTree=true.

const _pool: Array<Worker | null> = [null, null]

function getPoolWorker(slot: 0 | 1): Worker {
  if (!_pool[slot]) {
    _pool[slot] = new Worker(
      new URL('../workers/validator.worker.ts', import.meta.url),
      { type: 'module' },
    )
    _pool[slot]!.addEventListener('error', () => {
      // Automatically reset slot so the next call spawns a fresh worker
      _pool[slot] = null
    })
  }
  return _pool[slot]!
}

// ── Reaping ───────────────────────────────────────────────────────────────────
// Every job closes its model, but an Emscripten heap never shrinks: a warm
// worker keeps the peak of the largest model it ever parsed. Two of them on an
// iPhone, next to the viewer, is how the tab gets killed. On constrained
// devices, and after a heavy model on any device, the pool is terminated as
// soon as no job is in flight; elsewhere it stays warm.

let jobsInFlight = 0
let releaseWhenIdle = false
let reapTimer: ReturnType<typeof setTimeout> | null = null

function jobStarted(sizeBytes: number): void {
  jobsInFlight++
  checkStarted()
  if (validatesAlone(sizeBytes)) releaseWhenIdle = true
  if (reapTimer !== null) { clearTimeout(reapTimer); reapTimer = null }
}

function jobEnded(): void {
  jobsInFlight = Math.max(0, jobsInFlight - 1)
  checkEnded()
  if (jobsInFlight > 0 || !releaseWhenIdle) return
  if (reapTimer !== null) clearTimeout(reapTimer)
  // A tick later: a tree queued behind validation starts off the same
  // completion event and would only respawn what this just released.
  reapTimer = setTimeout(() => {
    reapTimer = null
    if (jobsInFlight === 0) {
      log.debug('Releasing validator workers (constrained device or heavy model)')
      disposeValidatorWorker()
    }
  }, 0)
}

/** Terminate and clear the validator worker pool. */
export function disposeValidatorWorker(): void {
  // Whatever was in flight died with its worker.
  jobsInFlight = 0
  checkEnded(true)
  releaseWhenIdle = false
  for (let i = 0; i < _pool.length; i++) {
    _pool[i]?.terminate()
    _pool[i] = null
  }
  log.debug('Worker pool disposed')
}

// ── Rule splitting helper ─────────────────────────────────────────────────────

/**
 * Build a filtered RulesConfig that only has the rules in `subset` set to true.
 * Non-boolean config fields (namingConventionPatterns, requiredPsets, etc.) are preserved.
 */
function subsetRules(rules: RulesConfig, subset: Set<string>): RulesConfig {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(rules)) {
    result[key] = (typeof value === 'boolean') ? (value && subset.has(key)) : value
  }
  return result as RulesConfig
}

// Backward-compat alias — buildSpatialTree / runValidation used to call getWorker()
function getWorker(): Worker { return getPoolWorker(0) }

// Reject fn for the currently active runValidation() promise (null when idle)
let activeReject: ((err: Error) => void) | null = null
// Clears the active run's watchdog timer (null when idle). Lets cancelValidation
// tear the timer down so it can't fire onto an already-cancelled run.
let activeWatchdogClear: (() => void) | null = null

/**
 * Silence timeout (ms) before the watchdog declares a run hung and terminates it.
 * Exported so the isolated fixed-file check (lib/fix/validate-bytes) gives up
 * on the same schedule as a normal run.
 */
export const WATCHDOG_SILENCE_MS = 60_000

/**
 * Cancel a running validation.
 * Sets status to 'cancelled', terminates the worker, and rejects the active promise.
 * No-ops if validation is not currently running.
 */
export function cancelValidation(): void {
  const { validationStatus, setValidationStatus } = useValidationStore.getState()
  if (validationStatus !== 'running') return
  log.info('Cancelling validation')
  activeWatchdogClear?.()
  activeWatchdogClear = null
  setValidationStatus('cancelled')
  disposeValidatorWorker()
  activeReject?.(new ValidationError('VALIDATION_CANCELLED', 'cancelled'))
  activeReject = null
}

// ── Buffer resolution ─────────────────────────────────────────────────────────

/**
 * Resolve the IFC buffer to validate.
 * When no modelId is given, targets the currently active model in the scene.
 * Precedence:
 *   1. modelRegistry.getBuffer(targetId)   — primary source (always has the correct buffer)
 *   2. modelStore.getBuffer(targetId)      — serialisable fallback
 *   3. modelStore.ifcBuffer                — last-resort legacy buffer
 */
function resolveBuffer(modelId?: string): ArrayBuffer | null {
  const targetId = modelId ?? useSceneStore.getState().activeModelId ?? undefined
  if (targetId) {
    const regBuf = modelRegistry.getBuffer(targetId)
    if (regBuf) return regBuf

    const storeBuf = useModelStore.getState().getBuffer(targetId)
    if (storeBuf) return storeBuf

    // Registered without its IFC (a converted model). The legacy buffer below
    // is some other model's: its result would be reported as this one's.
    if (modelRegistry.get(targetId)) return null

    log.warn(`resolveBuffer: "${targetId}" not in registry or store — falling back to legacy buffer`)
  }
  return useModelStore.getState().ifcBuffer
}

/** Resolve the OPFS cache key for a model. Falls back to activeModelId then legacy store. */
function resolveCacheKey(modelId?: string): string | null {
  const targetId = modelId ?? useSceneStore.getState().activeModelId ?? undefined
  if (targetId) {
    const entry = modelRegistry.get(targetId)
    if (entry) return entry.opfsCacheKey

    const storeEntry = useModelStore.getState().models[targetId]
    if (storeEntry) return storeEntry.cacheKey
  }
  return useModelStore.getState().opfsCacheKey
}

// ── Pre-flight ────────────────────────────────────────────────────────────────

function validateBufferForWorker(buffer: ArrayBuffer | null): ValidationError | null {
  if (!buffer) {
    return new ValidationError(
      'VALIDATION_FAILED',
      'No IFC buffer is available. Load an IFC model first.',
    )
  }
  if (buffer.byteLength === 0) {
    return new ValidationError(
      'VALIDATION_FAILED',
      'The IFC buffer is empty. This can happen when the model was loaded from ' +
      'an older OPFS cache entry that did not store the raw IFC data. ' +
      'Try reloading the file from disk to regenerate the cache.',
    )
  }
  if (buffer.byteLength < 64) {
    return new ValidationError(
      'VALIDATION_FAILED',
      `The IFC buffer is too small (${buffer.byteLength} bytes) to be valid.`,
      { byteLength: buffer.byteLength },
    )
  }
  return null
}

// ── Message handler factory ───────────────────────────────────────────────────

function makeTreeHandler(
  id: string,
  worker: Worker,
  onTree:    (msg: Extract<ValidatorOutMessage, { type: 'tree' }>) => void,
  onDone:    () => void,
  onError:   (message: string) => void,
  onUnknown: (msg: ValidatorOutMessage) => void,
): (e: MessageEvent<ValidatorOutMessage>) => void {
  return (e: MessageEvent<ValidatorOutMessage>): void => {
    const raw = e.data
    if (!raw || raw.id !== id) return

    const parsed = parseValidatorMsg(raw)
    if (!parsed.ok) {
      log.warn('Dropping unrecognised worker message:', formatDevError(parsed.error))
      return
    }

    match(parsed.data)
      .with({ type: 'tree' },      onTree)
      .with({ type: 'tree-done' }, () => onDone())
      .with({ type: 'error' },     (m) => onError(m.message))
      .otherwise(onUnknown)
  }
}

// ── Spatial tree ──────────────────────────────────────────────────────────────

// Monotonic, not a timestamp: the loading engine runs one tree build per
// committed model, and two started in the same millisecond (background-tab
// timers fire aligned) would share an id on the shared worker — the second
// handler would take the first model's tree.
let treeRequestSeq = 0

/**
 * Build the spatial tree for a model without running any validation rules.
 * Called automatically after a model loads so the tree is visible immediately.
 *
 * @param modelId - The sceneStore/registry ID of the model to build the tree for.
 *                  Falls back to the active model when omitted.
 */
/**
 * Install a tree built elsewhere (prebuilt-frags) for a registered model, as
 * if the worker had answered. False when the payload does not parse or the
 * model is gone — the caller then builds it.
 */
export function applySpatialTree(modelId: string, rawTree: unknown, decomp: [number, number[]][] | null): boolean {
  if (!modelRegistry.get(modelId)) return false
  const tree = parseSpatialNodeArray(rawTree, 'applySpatialTree')
  if (tree.length === 0) return false
  const vs = useValidationStore.getState()
  vs.setSpatialTreeForModel(modelId, tree)
  if (decomp) vs.setDecompMapForModel(modelId, new Map(decomp))
  return true
}

export async function buildSpatialTree(modelId?: string): Promise<void> {
  const {
    setSpatialTreeForModel,
    spatialTrees,
    validationStatus,
  } = useValidationStore.getState()

  if (validationStatus === 'running') {
    // Don't drop the tree — queue it to run once the current validation finishes
    log.debug(`buildSpatialTree: validation running — queuing tree for "${modelId ?? 'active'}"`)
    let handled = false
    const retry = (): void => {
      if (handled) return
      handled = true
      void buildSpatialTree(modelId)
    }
    appBus.once('validation:complete', retry)
    appBus.once('validation:failed',   retry)
    return
  }

  // Skip if a tree already exists for this specific model
  const resolvedId = modelId ?? null
  if (resolvedId && spatialTrees[resolvedId]?.length > 0) {
    log.debug(`buildSpatialTree: tree already exists for "${resolvedId}", skipping`)
    return
  }

  // The registration this tree is for. A model removed (or the scene reset)
  // while the worker parses must not get a tree back: the store would point
  // the tree panel at a model that no longer exists. Without an entry there is
  // nothing to build — resolveBuffer would fall back to the legacy buffer, a
  // different model's bytes.
  const entryAtStart = resolvedId ? modelRegistry.get(resolvedId) : null
  if (resolvedId && !entryAtStart) {
    log.debug(`buildSpatialTree: "${resolvedId}" is not registered (removed?) — skipping`)
    return
  }

  const ifcBuffer = resolveBuffer(modelId)
  const bufferError = validateBufferForWorker(ifcBuffer)
  if (bufferError) {
    log.warn('buildSpatialTree: buffer pre-flight failed:', bufferError.message)
    return
  }

  let worker: Worker
  try {
    worker = getWorker()
  } catch (err: unknown) {
    const appErr = toAppError(err, 'WORKER_INIT_FAILED')
    log.warn('buildSpatialTree: worker init failed:', formatDevError(appErr))
    return
  }

  // The loading engine calls this only once its index phase holds a convert
  // slot, so the copy (sendIfc) and the parse are inside that admission.
  const id = `tree-${++treeRequestSeq}`
  log.debug(`Building spatial tree for "${resolvedId ?? 'active'}", id:`, id)

  jobStarted(ifcBuffer!.byteLength)
  return new Promise<void>((resolve) => {
    let ended = false
    const cleanup = (): void => {
      worker.removeEventListener('message', handler)
      worker.removeEventListener('error',   errorHandler)
      if (!ended) { ended = true; jobEnded() }
    }

    const handleTree = makeTreeHandler(
      id, worker,
      (msg) => {
        if (resolvedId && modelRegistry.get(resolvedId) !== entryAtStart) {
          log.debug(`buildSpatialTree: "${resolvedId}" left the scene while its tree was built — dropped`)
          return
        }
        const tree = parseSpatialNodeArray(msg.tree, 'buildSpatialTree')
        log.debug(`Spatial tree ready for "${resolvedId ?? 'active'}", nodes:`, tree.length)
        if (resolvedId) {
          setSpatialTreeForModel(resolvedId, tree)
          if (msg.decomp) {
            useValidationStore.getState().setDecompMapForModel(resolvedId, new Map(msg.decomp))
          }
        } else {
          // Backward-compat: no modelId provided — update the backward-compat alias
          useValidationStore.getState().setSpatialTree(tree)
        }
      },
      () => { cleanup(); resolve() },
      (message) => {
        log.warn('buildSpatialTree worker error:', message)
        cleanup()
        resolve()
      },
      (msg) => log.debug('buildSpatialTree: ignoring message type:', msg.type),
    )

    let sendCopy = (): void => {}
    const handler = (e: MessageEvent<ValidatorOutMessage>): void => {
      const raw: unknown = e.data
      if (asksForBytes(raw)) { if (raw.id === id) sendCopy() } else handleTree(e)
    }

    const errorHandler = (): void => {
      log.warn('buildSpatialTree: worker script error')
      cleanup()
      resolve()
    }

    worker.addEventListener('message', handler)
    worker.addEventListener('error',   errorHandler)
    sendCopy = sendIfc(worker, { type: 'build-tree', id }, ifcBuffer!, resolvedId ?? useSceneStore.getState().activeModelId)
  })
}

// ── Validation run ────────────────────────────────────────────────────────────

/**
 * Run validation against a model.
 * Streams partial results into the validation store as each rule completes.
 *
 * @param modelId - The sceneStore/registry ID of the model to validate.
 *                  Falls back to the active model when omitted.
 * @param rules   - Override the stored rules config for this run.
 * @param force   - When true, bypass the OPFS result cache and always run the
 *                  worker. Pass true when the user explicitly triggers a re-run
 *                  so that changed profiles / rules always take effect.
 */
export async function runValidation(modelId?: string, rules?: RulesConfig, force = false, _retried = false): Promise<void> {
  // Resolve the target model — explicit arg wins; otherwise use the active scene model
  const resolvedId  = modelId ?? useSceneStore.getState().activeModelId ?? null
  const ifcBuffer   = resolveBuffer(resolvedId ?? undefined)
  const cacheKey    = resolveCacheKey(resolvedId ?? undefined)

  const {
    setValidationStatus, setProgress, addPartialIssues,
    setSpatialTreeForModel, setSpatialTree,
    setResult, cacheResult, cacheResultForModel,
    rules: storedRules,
  } = useValidationStore.getState()

  // ── Pre-flight ────────────────────────────────────────────────────────────
  if (refuseWithoutIfc(resolvedId)) return
  const bufferError = validateBufferForWorker(ifcBuffer)
  if (bufferError) {
    log.warn('Pre-flight failed:', bufferError.message)
    toast(bufferError.message, 'warning')
    return
  }

  const activeRules = rules ?? storedRules

  // Apply per-rule severity overrides + the model stamp to each streamed issue,
  // so the displayed severity, the E/W/I counts and the score all reflect the
  // user's chosen severity (Phase 3). Returns the same object when nothing changes.
  const applyOverride = (i: ValidationIssue, modelId: string | null): ValidationIssue => {
    const sev = activeRules.severityOverrides?.[i.ruleId]
    const next = sev && sev !== i.severity ? { ...i, severity: sev } : i
    return modelId ? { ...next, modelId } : next
  }

  // ── Cache check — skip worker if we have a fresh result ──────────────────
  // Bypassed when `force` is true (explicit user re-run) so that changed
  // profiles / rule configs are always reflected in the new result.
  if (cacheKey && !force) {
    const storeState = useValidationStore.getState()
    // Check model-specific cache first, fall back to cacheKey-indexed cache
    const cached =
      (resolvedId ? storeState.cachedResultsByModel[resolvedId] : undefined) ??
      storeState.cachedResults[cacheKey]
    const treeBuilt = resolvedId
      ? (storeState.spatialTrees[resolvedId]?.length ?? 0) > 0
      : storeState.spatialTree.length > 0
    if (cached && !rules && treeBuilt) {
      log.debug('Cache hit — skipping worker', cacheKey)
      if (resolvedId && useSceneStore.getState().models.length > 1) {
        // Several models: file it under this one and show them all, as a run does.
        if (!storeState.cachedResultsByModel[resolvedId]) {
          cacheResultForModel(resolvedId, { ...cached, issues: cached.issues.map((issue) => ({ ...issue, modelId: resolvedId })) })
        }
        publishAggregateResult()
      } else {
        setResult(cached)
      }
      return
    }
  }

  setValidationStatus('running')
  setProgress(0)

  const id = `validate-${Date.now()}`
  appBus.emit('validation:started', { runId: id })

  // ── Rule splitting — distribute enabled rules across 2 pool workers ─────────
  const enabledRuleKeys = Object.entries(activeRules)
    .filter(([, v]) => v === true)
    .map(([k]) => k)

  // One worker on a constrained device or for a heavy model: a second parse is a
  // second copy of the file and a second full WebAssembly heap.
  const alone         = validatesAlone(ifcBuffer!.byteLength)
  const useTwoWorkers = enabledRuleKeys.length >= 4 && !alone
  // Opening a file of hundreds of MB is one silent step that can pass a minute.
  const silenceMs     = ifcBuffer!.byteLength >= VALIDATE_ALONE_BYTES ? WATCHDOG_SILENCE_MS * 4 : WATCHDOG_SILENCE_MS
  const midpoint      = Math.ceil(enabledRuleKeys.length / 2)
  const subset0       = new Set(enabledRuleKeys.slice(0, midpoint))
  const subset1       = new Set(enabledRuleKeys.slice(midpoint))

  const rules0 = useTwoWorkers ? subsetRules(activeRules, subset0) : activeRules
  const rules1 = useTwoWorkers ? subsetRules(activeRules, subset1) : null

  const started = Date.now()
  log.info(
    `Starting validation run ${id} for "${resolvedId ?? 'active'}" (${useTwoWorkers ? '2 workers' : '1 worker'})`,
    'rules:', enabledRuleKeys,
  )

  // ── Acquire workers ────────────────────────────────────────────────────────
  let worker0: Worker
  let worker1: Worker | null = null
  try {
    worker0 = getPoolWorker(0)
    if (useTwoWorkers) worker1 = getPoolWorker(1)
  } catch (err: unknown) {
    const appErr = toAppError(err, 'WORKER_INIT_FAILED')
    log.error('Worker creation failed:', formatDevError(appErr))
    const text = i18n.t('validation:runError.start')
    toast(text, 'error')
    setValidationStatus('error', text)
    throw appErr
  }

  jobStarted(ifcBuffer!.byteLength)
  return new Promise<void>((resolve, reject) => {
    // Through cleanup, so a cancel also counts the job as ended.
    activeReject = (err) => { cleanup(); reject(err) }

    // Track both workers completing (or just the one if no split)
    let w0Done = false
    let w1Done = !useTwoWorkers  // mark done immediately if not used
    const w0Issues: ValidationIssue[] = []
    const w1Issues: ValidationIssue[] = []
    let w0Progress = 0
    let w1Progress = 0
    let w0Error: WorkerError | null = null
    let clashCapped: { checkedCount: number; totalCount: number } | undefined
    const cutRules: NonNullable<NonNullable<ValidationResult['metadata']>['cutRules']> = {}
    let unreadableTotal = 0
    let contextSummary: ContextSummaryV1 | undefined

    // Per-rule coverage reported by the workers (key: ruleId). The launcher owns
    // the full attempted set (enabledRuleKeys) and gap-fills the rest as not-run.
    const cov = new Map<string, RuleCoverageEntry>()

    // Watchdog. A wedged synchronous rule loop blocks the worker event loop, so
    // an in-worker timeout can't fire — only terminate() from the main thread can
    // stop it. We reset a silence timer on every worker message; if it elapses we
    // declare the run hung. `settled` guarantees the first terminal event wins, so
    // a `done` arriving 1 ms after the watchdog can't flip error → complete.
    let settled = false
    // True once worker 0 has answered this run. An error before that, with no
    // message, is a failed script/WASM load, not a rule crash: retry once on a
    // fresh worker instead of surfacing "crashed: undefined" to the user.
    let w0Alive = false
    let sendCopy0 = (): void => {}
    // Set when the second worker died and its missing rules were handed to
    // worker 0. From then on nothing may fail the run: the primary results are
    // already complete, so the worst case is the partial coverage we report.
    let rescueId: string | null = null
    let w1Failed = false
    let lastRuleId: string | null = null
    let watchdogTimer: ReturnType<typeof setTimeout> | null = null
    const clearWatchdog = (): void => {
      if (watchdogTimer !== null) { clearTimeout(watchdogTimer); watchdogTimer = null }
    }

    let ended = false
    const cleanup = (): void => {
      if (!ended) { ended = true; jobEnded() }
      activeReject = null
      activeWatchdogClear = null
      clearWatchdog()
      worker0.removeEventListener('message', handler0)
      worker0.removeEventListener('error',   errorHandler0)
      worker0.removeEventListener('message', handler1)
      worker1?.removeEventListener('message', handler1)
      worker1?.removeEventListener('error',   errorHandler1)
    }

    const onWatchdogFire = (): void => {
      if (settled) return
      if (rescueId !== null) {
        log.warn('Re-run of the second worker rules stalled — finishing with partial coverage')
        worker0.terminate()
        _pool[0] = null
        w1Done = true
        tryFinalize()
        return
      }
      settled = true
      const where = lastRuleId ? ` after ${lastRuleId}` : ''
      const message =
        `Validation stalled${where} — no progress for ${silenceMs / 1000}s. ` +
        `The model may be too large or malformed for this check. Try disabling clash detection or splitting the model.`
      log.error(message)
      disposeValidatorWorker()
      setValidationStatus('error', i18n.t('validation:runError.stalled', { seconds: silenceMs / 1000 }))
      appBus.emit('validation:failed', { runId: id, error: message })
      cleanup()
      reject(new WorkerError('WORKER_TIMEOUT', message))
    }
    const resetWatchdog = (): void => {
      if (settled) return
      clearWatchdog()
      watchdogTimer = setTimeout(onWatchdogFire, silenceMs)
    }
    activeWatchdogClear = clearWatchdog

    /**
     * The second worker died: run the rules it never reported on worker 0, once
     * worker 0 is free. One model in memory at a time, so this also recovers a
     * run whose second WebAssembly heap did not fit. Returns true while the
     * re-run is pending or under way.
     */
    const rescueMissingRules = (): boolean => {
      if (!w1Failed || rescueId !== null || w0Error) return false
      const missing = new Set([...subset1].filter((ruleId) => !cov.has(ruleId)))
      if (missing.size === 0) return false
      if (!w0Done) return true
      try {
        const buffer = ifcBuffer!.slice(0)
        rescueId = `${id}-rescue`
        log.warn(`Second worker failed — running its ${missing.size} missing rules on worker 0`)
        worker0.addEventListener('message', handler1)
        ;(worker0.postMessage as (msg: unknown, transfer: Transferable[]) => void)(
          { type: 'validate', id: rescueId, buffer, rules: subsetRules(activeRules, missing), skipTree: true },
          [buffer],
        )
        resetWatchdog()
        return true
      } catch (err: unknown) {
        log.warn('Could not re-run the missing rules:', err)
        return false
      }
    }

    /** The second worker is gone. Never fails the run on its own. */
    const onWorker1Failed = (): void => {
      if (settled || w1Done) return
      w1Failed = true
      if (rescueMissingRules()) return
      w1Done = true
      tryFinalize()
    }

    const tryFinalize = (): void => {
      if (settled) return
      if (w0Done && !w1Done && w1Failed && rescueId === null && !rescueMissingRules()) w1Done = true
      if (!w0Done || !w1Done) return

      if (w0Error) {
        // error already toasted by errorHandler0
        settled = true
        cleanup()
        reject(w0Error)
        return
      }

      const durationMs  = Date.now() - started
      const allIssues   = [...w0Issues, ...w1Issues]

      const byRule: Record<string, number> = {}
      let errors = 0, warnings = 0, info = 0
      for (const issue of allIssues) {
        byRule[issue.ruleId] = (byRule[issue.ruleId] ?? 0) + 1
        if (issue.severity === 'error')        errors++
        else if (issue.severity === 'warning') warnings++
        else                                   info++
      }

      // Honest coverage: gap-fill every enabled rule the workers didn't report
      // (silent secondary-worker failure, terminate, etc.) as 'not-run'.
      const coverage = buildCoverage(enabledRuleKeys, cov, unreadableTotal)
      const mergedResult = {
        issues:    allIssues,
        stats:     { total: allIssues.length, errors, warnings, info, byRule },
        durationMs,
        metadata:  { coverage, ...(clashCapped ? { clashCapped } : {}), ...(Object.keys(cutRules).length > 0 ? { cutRules } : {}) },
        ...(contextSummary ? { contextSummary } : {}),
      }

      const resultParsed = parseValidationResultMsg(mergedResult)
      if (!resultParsed.ok) {
        const errMsg = resultParsed.error.message
        log.error('Invalid merged ValidationResult shape:', formatDevError(resultParsed.error))
        const text = i18n.t('validation:runError.crashed')
        toast(text, 'error')
        settled = true
        setValidationStatus('error', text)
        appBus.emit('validation:failed', { runId: id, error: errMsg })
        cleanup()
        reject(resultParsed.error)
        return
      }

      const stampedResult = resolvedId
        ? { ...resultParsed.data, issues: resultParsed.data.issues.map((issue) => ({ ...issue, modelId: resolvedId })) }
        : resultParsed.data
      const result = { ...stampedResult, qualityScore: calculateQualityScore(stampedResult) }

      log.info(
        `Validation complete for "${resolvedId ?? 'active'}" in ${durationMs}ms —`,
        result.stats.total, 'issues',
      )

      const storeSnap = useValidationStore.getState()
      recordValidationRun({
        timestamp:     Date.now(),
        profileId:     storeSnap.activeProfileId,
        // Rules that actually ran clean — NOT derived from issues. A clean rule
        // produces no issues yet did run; a crashed rule produces none either.
        rulesRun:      coverage.entries.filter((e) => e.status === 'ok').map((e) => e.ruleId),
        durationMs:    result.durationMs,
        issuesByRule:  result.stats.byRule,
        qualityScore:  result.qualityScore ?? 100,
        modelFileName: resolvedId ?? 'unknown',
      })

      if (cacheKey)   cacheResult(cacheKey, result)
      if (resolvedId) cacheResultForModel(resolvedId, result)

      // Publish the displayed result. With several models in the scene we show
      // the AGGREGATE of every model's cached result (so the panel lists issues
      // from all models, not just the one just validated). With a single model
      // (or none) we show this run's result directly.
      const sceneModelCount = useSceneStore.getState().models.length
      if (resolvedId && sceneModelCount > 1) {
        publishAggregateResult()
      } else {
        setResult(result)
      }

      settled = true
      appBus.emit('validation:complete', { runId: id, result, durationMs })
      cleanup()
      resolve()
    }

    // ── Worker 0 message handler ──────────────────────────────────────────────

    const handler0 = (e: MessageEvent<ValidatorOutMessage>): void => {
      const raw = e.data
      if (!raw || raw.id !== id) return
      w0Alive = true
      resetWatchdog()
      if (asksForBytes(raw)) {
        log.info('The file on the disk is not the one that was opened, or cannot be read — sending its bytes')
        sendCopy0()
        return
      }

      const parsed = parseValidatorMsg(raw)
      if (!parsed.ok) { log.warn('Dropping unrecognised w0 message:', formatDevError(parsed.error)); return }

      match(parsed.data)
        .with({ type: 'tree' }, (msg) => {
          const tree = parseSpatialNodeArray(msg.tree, 'validator.worker/tree')
          log.debug(`Spatial tree received for "${resolvedId ?? 'active'}", nodes:`, tree.length)
          if (resolvedId) {
            setSpatialTreeForModel(resolvedId, tree)
            if (msg.decomp) {
              useValidationStore.getState().setDecompMapForModel(resolvedId, new Map(msg.decomp))
            }
          } else {
            setSpatialTree(tree)
          }
        })
        .with({ type: 'partial' }, (msg) => {
          lastRuleId = msg.ruleId
          if (msg.status) cov.set(msg.ruleId, { ruleId: msg.ruleId, status: msg.status, ...(msg.error ? { error: msg.error } : {}) })
          const stamped = msg.issues.map((i) => applyOverride(i, resolvedId))
          w0Issues.push(...stamped)
          addPartialIssues(stamped)
          w0Progress = msg.progress
          const combined = Math.round((w0Progress + w1Progress) / (useTwoWorkers ? 2 : 1))
          setProgress(Math.min(combined, 99))
          appBus.emit('validation:progress', { runId: id, progress: combined })
        })
        .with({ type: 'done' }, (msg) => {
          if (msg.result?.metadata?.clashCapped) clashCapped = msg.result.metadata.clashCapped
          Object.assign(cutRules, msg.result?.metadata?.cutRules)
          // Each worker only knows what IT could not read; the user cares about
          // the model, so the counts add.
          unreadableTotal += msg.result?.unreadableEntities ?? 0
          contextSummary = msg.result?.contextSummary ?? contextSummary
          w0Done = true; tryFinalize()
        })
        .with({ type: 'error' }, (msg) => {
          w0Error = new WorkerError('WORKER_CRASHED', msg.message)
          log.error('Worker 0 reported error:', formatDevError(w0Error))
          const text = i18n.t(/memory|alloc/i.test(msg.message) ? 'validation:runError.crashed' : 'validation:runError.unreadable')
          toast(text, 'error')
          setValidationStatus('error', text)
          appBus.emit('validation:failed', { runId: id, error: msg.message })
          w0Done = true; w1Done = true
          tryFinalize()
        })
        .with({ type: 'tree-done' },    () => { /* no-op */ })
        .with({ type: 'takeoff-done' }, () => { /* no-op */ })
        .with({ type: 'cobie-done' },   () => { /* no-op */ })
        .exhaustive()
    }

    // ── Worker 1 message handler ──────────────────────────────────────────────

    const handler1 = (e: MessageEvent<ValidatorOutMessage>): void => {
      const raw = e.data
      if (!raw || raw.id !== (rescueId ?? id)) return
      resetWatchdog()

      const parsed = parseValidatorMsg(raw)
      if (!parsed.ok) { log.warn('Dropping unrecognised w1 message:', formatDevError(parsed.error)); return }

      match(parsed.data)
        .with({ type: 'tree' },         () => { /* worker 1 skips tree, but guard here anyway */ })
        .with({ type: 'partial' }, (msg) => {
          lastRuleId = msg.ruleId
          if (msg.status) cov.set(msg.ruleId, { ruleId: msg.ruleId, status: msg.status, ...(msg.error ? { error: msg.error } : {}) })
          const stamped = msg.issues.map((i) => applyOverride(i, resolvedId))
          w1Issues.push(...stamped)
          addPartialIssues(stamped)
          w1Progress = msg.progress
          const combined = Math.round((w0Progress + w1Progress) / 2)
          setProgress(Math.min(combined, 99))
          appBus.emit('validation:progress', { runId: id, progress: combined })
        })
        .with({ type: 'done' }, (msg) => {
          if (msg.result?.metadata?.clashCapped) clashCapped = msg.result.metadata.clashCapped
          Object.assign(cutRules, msg.result?.metadata?.cutRules)
          unreadableTotal += msg.result?.unreadableEntities ?? 0
          w1Done = true; tryFinalize()
        })
        .with({ type: 'error' }, (msg) => {
          // Secondary worker error: log it but don't fail the whole run (primary results still valid)
          log.warn('Worker 1 reported error (non-fatal):', msg.message)
          onWorker1Failed()
        })
        .with({ type: 'tree-done' },    () => { /* no-op */ })
        .with({ type: 'takeoff-done' }, () => { /* no-op */ })
        .with({ type: 'cobie-done' },   () => { /* no-op */ })
        .exhaustive()
    }

    // ── Error handlers ────────────────────────────────────────────────────────

    const errorHandler0 = (e: ErrorEvent): void => {
      if (settled) return
      if (rescueId !== null) {
        log.warn('Worker 0 failed while re-running the second worker rules:', e.message)
        _pool[0] = null
        w1Done = true
        tryFinalize()
        return
      }
      settled = true
      _pool[0] = null
      if (!w0Alive && !e.message && !_retried) {
        log.warn('Worker 0 failed to start — retrying once on a fresh worker')
        cleanup()
        worker0.terminate()
        if (worker1) { worker1.terminate(); _pool[1] = null }
        runValidation(modelId, rules, force, true).then(resolve, reject)
        return
      }
      const workerErr = new WorkerError(
        'WORKER_CRASHED',
        `Validator worker crashed: ${e.message || 'the worker failed to start'}. Validation is temporarily unavailable.`,
        { filename: e.filename, lineno: e.lineno, colno: e.colno },
      )
      log.error('Worker 0 script error — disposing instance:', formatDevError(workerErr))
      const text = i18n.t(w0Alive ? 'validation:runError.crashed' : 'validation:runError.start')
      toast(text, 'error')
      setValidationStatus('error', text)
      appBus.emit('validation:failed', { runId: id, error: workerErr.message })
      cleanup()
      reject(workerErr)
    }

    const errorHandler1 = (e: ErrorEvent): void => {
      _pool[1] = null
      log.warn('Worker 1 script error (non-fatal):', e.message)
      onWorker1Failed()
    }

    // ── Wire listeners + dispatch ─────────────────────────────────────────────

    worker0.addEventListener('message', handler0)
    worker0.addEventListener('error',   errorHandler0)
    worker1?.addEventListener('message', handler1)
    worker1?.addEventListener('error',   errorHandler1)

    sendCopy0 = sendIfc(worker0, { type: 'validate', id, rules: rules0, skipTree: false }, ifcBuffer!, resolvedId)
    if (worker1 && rules1) {
      const buf1 = ifcBuffer!.slice(0)
      ;(worker1.postMessage as (msg: unknown, transfer: Transferable[]) => void)(
        { type: 'validate', id, buffer: buf1, rules: rules1, skipTree: true },
        [buf1],
      )
    }

    // Start the silence watchdog now that work has been dispatched.
    resetWatchdog()
  })
}

// ── Multi-model validation ──────────────────────────────────────────────────────

/**
 * Validate EVERY model currently in the scene, in sequence, then show the
 * aggregate result (issues from all models) in the panel.
 *
 * This is what the main "Validate" / "Re-validate" button should call when more
 * than one model is loaded, so the user sees the full picture instead of only
 * the active model. Each model is validated by the existing single-model
 * `runValidation`, which caches its result per model; after each one finishes we
 * recompose the displayed aggregate from `cachedResultsByModel`.
 *
 * Runs sequentially (not in parallel) on purpose: the two-worker pool is already
 * saturated by a single model's rule split, so parallel models would contend for
 * the same workers and serialise anyway — sequencing keeps progress readable and
 * memory bounded.
 *
 * @param rules  Override the stored rules config for this run.
 * @param force  Bypass the per-model result cache (use for explicit user re-runs).
 */
export async function runValidationAll(rules?: RulesConfig, force = false): Promise<void> {
  const all = useSceneStore.getState().models.map((m) => m.id)
  // Models opened without their IFC cannot be validated: say so once, and
  // validate the rest. With nothing else, the single path below says it.
  const ids = all.filter((id) => !lacksIfc(id))
  if (ids.length === 0 && all.length > 0) return runValidation(all[0], rules, force)
  if (ids.length < all.length) toast(i18n.t('toasts:model.someNeedIfc', { count: all.length - ids.length }), 'info')

  // Zero or one model → defer to the normal single-model path (active model).
  if (ids.length <= 1) {
    return runValidation(ids[0], rules, force)
  }

  log.info(`Validating all ${ids.length} scene models sequentially`)

  let firstError: unknown = null
  for (const id of ids) {
    try {
      await runValidation(id, rules, force)
    } catch (err) {
      // Keep going so one bad model doesn't hide the others' results.
      firstError = firstError ?? err
      log.warn(`runValidationAll: model "${id}" failed — continuing`, err)
    }
  }

  // Final recompose so the panel shows every model's issues, regardless of which
  // model's run happened to finish last (or errored).
  publishAggregateResult()

  if (firstError) throw firstError
}

/** Largest model's context summary (by element count), for federated results. */
export function pickContextSummary(list: (ContextSummaryV1 | undefined)[]): { contextSummary?: ContextSummaryV1 } {
  let best: ContextSummaryV1 | undefined
  for (const s of list) if (s && (!best || s.totalElements > best.totalElements)) best = s
  return best ? { contextSummary: best } : {}
}
