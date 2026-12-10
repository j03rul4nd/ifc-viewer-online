// E-PROJECT P9 (D-446): "Review and fix" for X-01 / X-02. Aligns ONE model to the
// reference model through the confirm-fixer machinery: two geo probes (one worker
// each, strictly in sequence), a before/after preview naming the reference, and the
// verified loop (write, re-validate, roll back if the score regresses). Only kept
// diffs reach the editor. Phones: Modal is a bottom sheet, verifyLoopGate picks
// 'lean' (two taps: open, apply) or 'blocked'.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '../Modal'
import FixResultSummary, { type VerifiedFixState } from '../fix/FixResultSummary'
import type { CrossFinding } from '../../lib/project/checks'
import { crossFixBatches, planCrossModelFix, type ProjectFixPlan } from '../../lib/project/fix-plan'
import { confirmBatchesToCommands } from '../../lib/autofix/registry'
import { applyAndRevalidate, verifyLoopGate } from '../../lib/autofix/verify-loop'
import { requestProbe } from '../../lib/autofix/probe-client'
import { fixedFileName } from '../../lib/fix/fix-run'
import { generateIfcGuid, getDiffsForModel } from '../../lib/diffStore'
import { modelRegistry } from '../../lib/model-registry'
import { useValidationStore } from '../../stores/validationStore'
import { useEditorStore } from '../../stores/editorStore'

type State =
  | { s: 'loading' }
  | { s: 'blocked'; reason: string }
  | { s: 'error'; message: string }
  | { s: 'ready'; plan: ProjectFixPlan }

export default function ProjectFixDialog({ finding, referenceId, fileNameOf, onClose }: {
  finding: CrossFinding
  referenceId: string
  fileNameOf: (id: string) => string
  onClose: () => void
}) {
  const { t: tRaw } = useTranslation('project')
  const t = (k: string, o?: Record<string, unknown>) => tRaw(k as never, o as never) as unknown as string
  const modelId = finding.modelId
  const [state, setState] = useState<State>({ s: 'loading' })
  const [fixState, setFixState] = useState<VerifiedFixState>(null)
  const running = useRef(false)

  const buffer = modelRegistry.getBuffer(modelId)
  const refBuffer = modelRegistry.getBuffer(referenceId)
  const gate = useMemo(
    () => (buffer && refBuffer ? verifyLoopGate(Math.max(buffer.byteLength, refBuffer.byteLength)) : null),
    [buffer, refBuffer],
  )

  useEffect(() => {
    if (!buffer || !refBuffer || !gate) { setState({ s: 'error', message: t('fix.noModel') }); return }
    if (gate.mode === 'blocked') { setState({ s: 'blocked', reason: gate.reason ?? 'too_large' }); return }
    const abort = new AbortController()
    ;(async () => {
      // In sequence: one web-ifc heap alive at a time.
      const target = await requestProbe({ kind: 'geo', buffer, mode: gate.mode, signal: abort.signal })
      const reference = await requestProbe({ kind: 'geo', buffer: refBuffer, mode: gate.mode, signal: abort.signal })
      const plan = planCrossModelFix(finding.id, target, reference, generateIfcGuid)
      setState(plan ? { s: 'ready', plan } : { s: 'error', message: t('fix.noModel') })
    })().catch((err: unknown) => {
      if (abort.signal.aborted) return
      setState({ s: 'error', message: err instanceof Error ? err.message : String(err) })
    })
    return () => abort.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buffer, refBuffer, gate])

  const fix = state.s === 'ready' && state.plan.ok ? state.plan.fix : null

  const apply = useCallback((): void => {
    if (running.current || !fix || !buffer || !gate || gate.mode === 'blocked') return
    const batches = crossFixBatches(fix)
    if (batches.length === 0) return
    running.current = true
    setFixState({ status: 'running' })
    const store = useValidationStore.getState()
    applyAndRevalidate(buffer, batches, {
      modelId,
      before: store.cachedResultsByModel[modelId],
      baseDiffs: getDiffsForModel(modelId),
      mode: gate.mode,
      rules: store.rules,
    })
      .then((result) => {
        const addCommand = useEditorStore.getState().addCommand
        for (const cmd of confirmBatchesToCommands(batches, modelId, new Set([...result.rejected, ...result.review]))) addCommand(cmd)
        setFixState({ status: 'done', result, modelId, fileName: fixedFileName(fileNameOf(modelId)) })
      })
      .catch((err: unknown) => setFixState({ status: 'error', message: err instanceof Error ? err.message : String(err) }))
      .finally(() => { running.current = false })
  }, [fix, buffer, gate, modelId, fileNameOf])

  const busy = fixState?.status === 'running'
  const done = fixState !== null && !busy
  const btn = 'h-9 px-4 rounded-[8px] text-[12px]'

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      dismissible={!busy}
      title={t(`fix.title.${finding.id}`)}
      description={t('fix.description', { model: fileNameOf(modelId), reference: fileNameOf(referenceId) })}
      footer={(
        <>
          <button type="button" data-testid="project-fix-cancel" onClick={onClose} disabled={busy}
            className={`${btn} border border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-40`}>
            {done ? t('fix.close') : t('fix.cancel')}
          </button>
          {!done && (
            <button type="button" data-testid="project-fix-apply" onClick={apply} disabled={busy || !fix}
              className={`${btn} font-semibold text-[var(--accent-contrast)] bg-[var(--accent)] disabled:opacity-40 disabled:cursor-not-allowed`}>
              {busy ? t('fix.applying') : t('fix.apply')}
            </button>
          )}
        </>
      )}
    >
      <div className="flex flex-col gap-3 px-4 py-3 text-[12px] text-[var(--text)]" data-testid="project-fix-body">
        {state.s === 'loading' && <p className="text-[var(--text-dim)]">{t('fix.loading')}</p>}
        {state.s === 'blocked' && <p className="text-[var(--text-dim)]">{t(`fix.blocked.${state.reason === 'device_too_large' ? 'device' : 'size'}`)}</p>}
        {state.s === 'error' && <p className="text-[var(--danger)]">{t('fix.error', { message: state.message })}</p>}
        {state.s === 'ready' && !state.plan.ok && (
          <p data-testid="project-fix-refused" className="text-[var(--text-dim)]">{t(`fix.refused.${state.plan.reason}`, { offset: state.plan.offsetM ?? 0, reference: fileNameOf(referenceId) })}</p>
        )}
        {fix && !done && (
          <section data-testid={`project-fix-${fix.id}`} className="flex flex-col gap-2">
            <p className="text-[var(--text-dim)]">
              {fix.id === 'alignStoreys' ? t('fix.why.alignStoreys', { count: fix.diffs.length }) : t('fix.why.alignGeoref')}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left tabular-nums">
                <thead className="text-[var(--text-dim)]">
                  <tr>
                    <th className="pr-2 font-normal">{t('fix.col.field')}</th>
                    <th className="pr-2 font-normal">{t('fix.col.before', { model: fileNameOf(modelId) })}</th>
                    <th className="font-normal">{t('fix.col.after', { reference: fileNameOf(referenceId) })}</th>
                  </tr>
                </thead>
                <tbody>
                  {fix.changes.map((c, i) => (
                    <tr key={`${c.field}-${i}`}>
                      <td className="pr-2 text-[var(--text-dim)]">{c.label ?? t(`fix.field.${c.field}`)}</td>
                      <td className="pr-2 break-all">{c.before}</td>
                      <td className="break-all font-semibold">{c.after}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p role="note" className="rounded-[8px] border border-[var(--warning)] p-2" data-testid="project-fix-note">
              {t(fix.moves ? 'fix.movesWarning' : 'fix.storeyNote')}
            </p>
          </section>
        )}
        {fixState && <FixResultSummary state={fixState} onDismiss={onClose} headline={t(`fix.done.${finding.id}`, { reference: fileNameOf(referenceId) })} />}
      </div>
    </Modal>
  )
}
