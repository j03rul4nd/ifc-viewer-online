// ─── FixResultSummary ─────────────────────────────────────────────────────────
// "Fix all" through the verified loop: the fixes are written, the fixed bytes
// re-validated, regressing fixers rolled back (or flagged on phones), and only
// then are the kept fixes added to the editor. This card shows the outcome:
// score before → after, resolved / rejected counts, and the fixed file.

import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { nothingKept } from '../../lib/autofix/verify-loop'
import { partialText } from '../../lib/rule-cuts'
import { LEAN_IDLE, afterScoreDisplay, leanDownloadReducer } from '../../lib/autofix/lean-download'
import { useTranslation } from 'react-i18next'
import type { EditorCommand, ValidationIssue } from '../../types'
import { planFixCommands, selectAutoFixable } from '../../lib/autofix/registry'
import { applyAndRevalidate, verifyLoopGate, type FixerBatch, type VerifyLoopResult } from '../../lib/autofix/verify-loop'
import { fixedFileName } from '../../lib/fix/fix-run'
import { downloadBlob, exportAsIfcDetailed, getDiffsForModel } from '../../lib/diffStore'
import { modelRegistry } from '../../lib/model-registry'
import { trackExportClicked } from '../../lib/analytics'
import { useValidationStore } from '../../stores/validationStore'

export type VerifiedFixState =
  | { status: 'running' }
  | { status: 'done'; result: VerifyLoopResult; fileName: string; modelId: string }
  | { status: 'blocked' | 'error'; message: string }
  | null

/** Commands per issue, and the same diffs grouped by fixer rule for the loop. */
export function planVerified(issues: readonly ValidationIssue[]): { byRule: Map<string, EditorCommand[]>; batches: FixerBatch[] } {
  const byRule = new Map<string, EditorCommand[]>()
  for (const i of selectAutoFixable(issues)) {
    const cmds = planFixCommands(i)
    if (cmds.length === 0) continue
    byRule.set(i.ruleId, [...(byRule.get(i.ruleId) ?? []), ...cmds])
  }
  const batches = [...byRule].map(([ruleId, cmds]) => ({ ruleId, diffs: cmds.flatMap((c) => c.diffs) }))
  return { byRule, batches }
}

/**
 * Runs one verified fix at a time. Falls back to the plain "add the commands"
 * path when the loop cannot run (several models, no buffer or result, blocked).
 */
export function useVerifiedFix(addCommand: (cmd: EditorCommand) => void, fileNames: Record<string, string>) {
  const [state, setState] = useState<VerifiedFixState>(null)
  const running = useRef(false)

  const start = useCallback((issues: readonly ValidationIssue[]): void => {
    if (running.current) return
    const { byRule, batches } = planVerified(issues)
    if (batches.length === 0) return
    const addAll = (skip: ReadonlySet<string> = new Set()) => {
      for (const [ruleId, cmds] of byRule) if (!skip.has(ruleId)) for (const c of cmds) addCommand(c)
    }
    const modelIds = new Set(selectAutoFixable(issues).map((i) => i.modelId ?? ''))
    const modelId = modelIds.size === 1 ? [...modelIds][0] : ''
    const buffer = modelId ? modelRegistry.getBuffer(modelId) : null
    const before = modelId ? useValidationStore.getState().cachedResultsByModel[modelId] : undefined
    if (!buffer || !before) { addAll(); return }
    const gate = verifyLoopGate(buffer.byteLength)
    if (gate.mode === 'blocked') {
      addAll()
      setState({ status: 'blocked', message: gate.reason ?? 'too_large' })
      return
    }
    running.current = true
    setState({ status: 'running' })
    // Pending edits ride along so the fixed file loses none of them.
    const baseDiffs = getDiffsForModel(modelId)
    applyAndRevalidate(buffer, batches, { modelId, before, baseDiffs, mode: gate.mode, rules: useValidationStore.getState().rules })
      .then((result) => {
        // Rolled-back and to-review fixers are not applied; the user can apply them one by one.
        addAll(new Set([...result.rejected, ...result.review]))
        setState({ status: 'done', result, modelId, fileName: fixedFileName(fileNames[modelId] ?? 'model.ifc') })
      })
      .catch((err: unknown) => {
        addAll()
        setState({ status: 'error', message: err instanceof Error ? err.message : String(err) })
      })
      .finally(() => { running.current = false })
  }, [addCommand, fileNames])

  // Release the fixed bytes when their model leaves the scene.
  useEffect(() => {
    if (state?.status === 'done' && !(state.modelId in fileNames)) setState(null)
  }, [state, fileNames])

  const dismiss = useCallback(() => setState(null), [])
  return { state, start, dismiss }
}

export default function FixResultSummary({ state, onDismiss, compact = false, headline }: {
  state: VerifiedFixState
  onDismiss: () => void
  compact?: boolean
  /** Replaces the score line when the fix is not measured by validator rules (cross-model, P9). */
  headline?: string
}) {
  const { t } = useTranslation('validation')
  if (!state) return null
  const box = `rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] ${compact ? 'p-2 text-[12px]' : 'p-2 text-[11px]'}`

  if (state.status === 'running') {
    return <div className={box} role="status">{t('verifiedFix.running')}</div>
  }
  if (state.status !== 'done') {
    const msg: string = state.status === 'blocked'
      ? t(state.message === 'device_too_large' ? 'verifiedFix.blockedDevice' : 'verifiedFix.blockedSize')
      // 'startup' / 'memory': the check worker could not run on this device (ConfirmFixDialog).
      : state.message === 'memory' || state.message === 'startup' ? t('verifiedFix.failedDevice')
      // 'noModel': nothing was added — the model's bytes were gone before the fix ran.
      : state.message === 'noModel' ? t('confirmFix.noModel') : t('verifiedFix.failed')
    return (
      <div className={box} role="status">
        <span>{msg}</span>
        <button onClick={onDismiss} className="ml-2 text-[var(--text-dim)] hover:underline">{t('verifiedFix.dismiss')}</button>
      </div>
    )
  }

  return <DoneCard state={state} box={box} onDismiss={onDismiss} headline={headline} />
}

function DoneCard({ state, box, onDismiss, headline }: {
  state: Extract<VerifiedFixState, { status: 'done' }>
  box: string
  onDismiss: () => void
  headline?: string
}) {
  const { t } = useTranslation('validation')
  const { result, fileName } = state
  const [lean, dispatch] = useReducer(leanDownloadReducer, LEAN_IDLE)
  // Prepared bytes are released after READY_TTL_MS (and on unmount, with the state).
  useEffect(() => {
    if (lean.kind !== 'ready') return
    const id = setTimeout(() => dispatch({ type: 'expire', now: Date.now() }), Math.max(0, lean.expiresAt - Date.now()))
    return () => clearTimeout(id)
  }, [lean])

  // Called straight from the tap: on browsers without a save picker (iOS
  // Safari) downloadBlob clicks its link before any await, so the gesture holds.
  const save = (bytes: Uint8Array): void => {
    void downloadBlob(new Blob([bytes as BlobPart], { type: 'application/x-step' }), fileName)
      .then(() => trackExportClicked({ format: 'ifc', model_count: 1, source: 'batch_fix' }))
  }
  const onTap = (): void => {
    if (result.patchedBuffer) { save(result.patchedBuffer); return }
    if (lean.kind === 'ready') { save(lean.bytes); dispatch({ type: 'downloaded' }); return }
    if (lean.kind === 'preparing') return
    // Lean tap 1: write the file again; tap 2 (a fresh gesture) downloads it.
    const buffer = modelRegistry.getBuffer(state.modelId)
    if (!buffer) return
    dispatch({ type: 'prepare' })
    exportAsIfcDetailed(buffer, result.finalDiffs, { stampHeader: true, ...(result.finalAudit ? { audit: result.finalAudit } : {}) })
      .then((r) => dispatch({ type: 'prepared', bytes: r.bytes, now: Date.now() }))
      .catch(() => dispatch({ type: 'failed' }))
  }
  const label: string = result.patchedBuffer || lean.kind === 'ready' ? t('verifiedFix.download')
    : lean.kind === 'preparing' ? t('verifiedFix.preparing')
    : lean.kind === 'failed' ? t('verifiedFix.prepareFailed')
    : t('verifiedFix.prepare')
  return (
    <div className={box} role="status" data-testid="fix-result-summary">
      <div className="flex items-center gap-2 flex-wrap">
        {headline && !nothingKept(result) ? <span className="font-medium text-[var(--ok)]" data-testid="fix-result-headline">{headline}</span> : <><span className="font-medium">{(() => {
          const shown = afterScoreDisplay(result)
          return shown.kind === 'final'
            ? t('verifiedFix.score', { before: result.before.score, after: shown.score })
            : t('verifiedFix.scoreUpTo', { before: result.before.score, after: shown.score, count: shown.reviewCount })
        })()}</span>
        <span className="text-[var(--ok)]">{t('verifiedFix.resolved', { count: result.resolved.length })}</span></>}
        {result.partial && !nothingKept(result) && (
          <span className="text-[var(--text-dim)]" data-testid="fix-result-partial">{t('runDiff.partial', partialText(result.partial))}</span>
        )}
        {result.rejected.length > 0 && (
          <span className="text-[var(--warn)]">{t('verifiedFix.rejected', { count: result.rejected.length })}</span>
        )}
        {result.review.length > 0 && (
          <span className="text-[var(--warn)]">{t('verifiedFix.review', { count: result.review.length })}</span>
        )}
      </div>
      {nothingKept(result) && (
        <div className="mt-1.5 text-[var(--text-dim)]" data-testid="fix-result-nothing-kept">{t('verifiedFix.nothingKept')}</div>
      )}
      <div className="flex items-center gap-2 mt-1.5">
        {!nothingKept(result) && <button
          onClick={onTap}
          disabled={lean.kind === 'preparing'}
          className="px-2 h-6 rounded border font-medium"
          style={{ color: 'var(--ok)', borderColor: 'color-mix(in srgb, var(--ok) 30%, transparent)' }}
        >
          {label}
        </button>}
        <button onClick={onDismiss} className="text-[var(--text-dim)] hover:underline">{t('verifiedFix.dismiss')}</button>
      </div>
    </div>
  )
}
