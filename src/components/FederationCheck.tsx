// ─── FederationCheck ─────────────────────────────────────────────────────────
// The coordination check of a federation, in the Scene panel: a summary row
// per file (discipline, schema, unit, authoring app, elements, georeference,
// last validation score) and, per file against the reference, what does not
// line up, why, how to fix it at the source, and a one-click temporary
// alignment (base point / shared grid / storey / bounding box). Files are read
// in a worker; nothing leaves the browser. Logic: lib/federation-scan,
// lib/federation-alignment.

import React, { useMemo, useRef } from 'react'
import type { SceneModel } from '../types'
import type { ViewerAPI } from '../lib/viewer'
import { modelRegistry } from '../lib/model-registry'
import { lacksIfc, needsIfcText } from '../lib/ifc-availability'
import { scanInWorker, SCAN_MAX_BYTES } from '../lib/federation-scan-client'
import { diagnoseFederation, actionable, georefStatus, type AlignFix, type AlignModel, type PairDiagnosis } from '../lib/federation-alignment'
import { useFederationCheckStore } from '../stores/federationCheckStore'
import { useFederationStore, disciplineOf, disciplineColor } from '../stores/federationStore'
import { useValidationStore } from '../stores/validationStore'
import { useFedCheckT, type FedCheckKey } from '../lib/federation-check-i18n'
import { useScenePlacement } from '../hooks/useScenePlacement'
import { trackFederationAlignmentChecked } from '../lib/analytics'
import ClashTeaser from './clash/ClashTeaser'

interface Props {
  models: SceneModel[]
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  chipClass: string
}

const SEV_COLOR = { error: 'var(--danger)', warning: 'var(--warn)', info: 'var(--text-muted)' } as const
const fmt = (n: number) => (Math.abs(n) < 0.0005 ? '0' : n.toFixed(Math.abs(n) >= 100 ? 1 : 3))

/** Current state of every model as the alignment math needs it. */
function alignModels(models: SceneModel[], viewer: ViewerAPI | null): AlignModel[] {
  const scans = useFederationCheckStore.getState().scans
  return models.flatMap((m) => {
    const e = scans[m.id]
    if (!e || !('facts' in e)) return []
    const t = viewer?.getModelTransform(m.id)
    return [{
      id: m.id, name: m.fileName, facts: e.facts,
      bounds: viewer?.getModelBounds(m.id) ?? null,
      coordination: viewer?.getModelCoordination(m.id) ?? null,
      transform: { position: t?.position ?? { x: 0, y: 0, z: 0 }, rotation: t?.rotation ?? { x: 0, y: 0, z: 0 } },
    }]
  })
}

export default function FederationCheck({ models, viewerApiRef, chipClass }: Props) {
  const { t, lang } = useFedCheckT()
  const scans = useFederationCheckStore((s) => s.scans)
  const diagnoses = useFederationCheckStore((s) => s.diagnoses)
  const progress = useFederationCheckStore((s) => s.progress)
  const referenceId = useFederationCheckStore((s) => s.referenceId)
  const applied = useFederationCheckStore((s) => s.applied)
  const disciplineById = useFederationStore((s) => s.disciplineById)
  const results = useValidationStore((s) => s.cachedResultsByModel)
  const placement = useScenePlacement(viewerApiRef)
  const abortRef = useRef<AbortController | null>(null)
  const loaded = models
  const nameOf = useMemo(() => new Map(loaded.map((m) => [m.id, m.fileName])), [loaded])

  const diagnose = (refId: string | null, track: boolean) => {
    const st = useFederationCheckStore.getState()
    const ams = alignModels(loaded, viewerApiRef.current)
    const ds = diagnoseFederation(ams, refId ?? undefined)
    st.setResult(ds, new Date().toISOString())
    if (!refId && ams[0]) st.setReference(ams[0].id)
    if (track) trackFederationAlignmentChecked({ models: ams.length, issues: actionable(ds) })
  }

  const run = async () => {
    const st = useFederationCheckStore.getState()
    st.prune(new Set(loaded.map((m) => m.id)))
    const ac = new AbortController()
    abortRef.current = ac
    try {
      for (let i = 0; i < loaded.length; i++) {
        st.setProgress({ done: i, total: loaded.length })
        const m = loaded[i]
        const buf = modelRegistry.getBuffer(m.id)
        if (!buf) { st.setScan(m.id, { error: 'failed' }); continue }
        if (buf.byteLength > SCAN_MAX_BYTES) { st.setScan(m.id, { error: 'tooBig' }); continue }
        try {
          const r = await scanInWorker(m.id, new Uint8Array(buf), ac.signal)
          st.setScan(m.id, r ?? { error: 'failed' })
        } catch (e) {
          if ((e as Error)?.name === 'AbortError') return
          st.setScan(m.id, { error: 'failed' })
        }
      }
      diagnose(useFederationCheckStore.getState().referenceId, true)
    } finally {
      st.setProgress(null)
      abortRef.current = null
    }
  }

  const applyFix = (d: PairDiagnosis, fix: AlignFix) => {
    const viewer = viewerApiRef.current
    if (!viewer) return
    const prev = viewer.getModelTransform(d.b)
    const position = { x: prev.position.x + fix.offset.x, y: prev.position.y + fix.offset.y, z: prev.position.z + fix.offset.z }
    const before = useFederationCheckStore.getState().applied.find((a) => a.modelId === d.b)?.prev ?? prev
    placement.setModelTransform(d.b, { ...prev, position })
    useFederationCheckStore.getState().pushApplied({ modelId: d.b, against: d.a, method: fix.method, offset: fix.offset, at: new Date().toISOString(), prev: before })
    // Re-diagnose against the new placement (the scene updates synchronously).
    diagnose(referenceId, false)
  }

  const undo = (modelId: string) => {
    const a = useFederationCheckStore.getState().applied.find((x) => x.modelId === modelId)
    if (!a) return
    placement.setModelTransform(modelId, a.prev)
    useFederationCheckStore.getState().dropApplied(modelId)
    diagnose(referenceId, false)
  }

  const setRef = (id: string) => {
    useFederationCheckStore.getState().setReference(id)
    diagnose(id, false)
  }

  const scanned = Object.keys(scans).length > 0
  const totalMb = Object.values(scans).reduce((n, e) => n + ('facts' in e ? e.facts.bytes : 0), 0) / 1024 ** 2
  const totalS = Object.values(scans).reduce((n, e) => n + ('facts' in e ? e.ms : 0), 0) / 1000

  return (
    <div className="rounded-md border border-[var(--border)] p-1.5 space-y-1.5" data-testid="federation-check">
      <div className="flex items-start gap-1.5">
        <div className="flex-1 min-w-0">
          <div className="text-[11px] font-semibold text-[var(--text)]">{t('title')}</div>
          <p className="text-[10px] text-[var(--text-dim)] leading-snug">{t('subtitle')}</p>
        </div>
        {progress
          ? <button className={chipClass} onClick={() => abortRef.current?.abort()}>{t('cancel')}</button>
          : <button className={chipClass} onClick={() => { void run() }} disabled={loaded.length < 2} data-testid="federation-check-run">{scanned ? t('rerun') : t('run')}</button>}
      </div>
      {progress && (
        <div className="space-y-0.5" role="status">
          <div className="text-[10px] text-[var(--text-dim)]">{t('running', { done: progress.done, total: progress.total })}</div>
          <div className="h-[3px] rounded bg-[var(--surface-2)] overflow-hidden"><div className="h-full bg-[var(--accent)] transition-[width]" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} /></div>
        </div>
      )}

      {scanned && (
        <>
          <div className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--text-muted)] font-medium pt-0.5">{t('summary')}</div>
          <div className="overflow-x-auto -mx-0.5">
            <table className="w-full text-[10.5px] tabular-nums" data-testid="federation-summary">
              <thead>
                <tr className="text-left text-[var(--text-muted)]">
                  {(['col_file', 'col_disc', 'col_schema', 'col_unit', 'col_elements', 'col_georef', 'col_score'] as FedCheckKey[]).map((k) => (
                    <th key={k} className="font-normal px-0.5 pb-0.5 whitespace-nowrap">{t(k)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loaded.map((m) => {
                  const e = scans[m.id]
                  const f = e && 'facts' in e ? e.facts : null
                  const d = disciplineOf(m, disciplineById)
                  const score = results[m.id]?.qualityScore
                  const g = f ? georefStatus(f) : null
                  return (
                    <tr key={m.id} className="border-t border-[var(--border)] align-top">
                      <td className="px-0.5 py-0.5 max-w-[110px] truncate text-[var(--text)]" title={[m.fileName, f?.app].filter(Boolean).join(' · ')}>
                        {m.id === referenceId && <span className="mr-1 text-[9px] font-mono text-[var(--accent-text)]" title={t('reference')}>REF</span>}
                        {m.fileName}
                      </td>
                      <td className="px-0.5 py-0.5"><span className="inline-block w-[7px] h-[7px] rounded-full mr-1 align-middle" style={{ background: disciplineColor(d) }} />{d}</td>
                      <td className="px-0.5 py-0.5 text-[var(--text-dim)]">{f?.schema ?? '·'}</td>
                      <td className="px-0.5 py-0.5 text-[var(--text-dim)]">{f?.unitName?.toLowerCase() ?? (e && 'error' in e ? '' : '·')}</td>
                      <td className="px-0.5 py-0.5 text-right text-[var(--text-dim)]">{f ? f.elements.toLocaleString(lang) : ''}</td>
                      <td className="px-0.5 py-0.5 text-[var(--text-dim)] whitespace-nowrap">
                        {e && 'error' in e ? <span className="text-[var(--warn)]" title={lacksIfc(m.id) ? needsIfcText() : undefined}>{t(e.error === 'tooBig' ? 'tooBig' : 'scanError')}</span> : g ? t(`georef_${g}` as FedCheckKey) : ''}
                      </td>
                      <td className="px-0.5 py-0.5 text-right text-[var(--text-dim)]">{typeof score === 'number' ? Math.round(score) : '·'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {totalMb > 0 && <p className="text-[9.5px] text-[var(--text-muted)]">{t('perf', { mb: totalMb.toFixed(1), s: totalS.toFixed(2) })}</p>}

          <div className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--text-muted)] font-medium pt-0.5">{t('alignment')}</div>
          <ul className="space-y-1.5" data-testid="federation-alignment">
            {diagnoses.map((d) => {
              const act = d.issues.filter((i) => i.severity !== 'info').length
              const done = applied.find((a) => a.modelId === d.b)
              return (
                <li key={d.b} className="space-y-0.5">
                  <div className="flex items-center gap-1">
                    <span className="flex-1 min-w-0 truncate text-[11px] text-[var(--text)]" title={nameOf.get(d.b)}>{nameOf.get(d.b)}</span>
                    <span className="text-[10px]" style={{ color: act ? SEV_COLOR[d.issues[0].severity] : 'var(--success, var(--text-dim))' }}>
                      {act ? t('issues', { n: act }) : t('aligned')}
                    </span>
                    <button className="text-[9.5px] text-[var(--text-muted)] hover:text-[var(--text)]" onClick={() => setRef(d.b)}>{t('setReference')}</button>
                  </div>
                  {d.issues.map((i) => (
                    <div key={i.code} className="pl-2 border-l-2 space-y-0" style={{ borderColor: SEV_COLOR[i.severity] }}>
                      <p className="text-[10.5px] text-[var(--text)] leading-snug">{t(`code_${i.code}` as FedCheckKey, { value: i.value ?? '', detail: i.detail ?? '' })}</p>
                      <p className="text-[10px] text-[var(--text-dim)] leading-snug">{t(`fix_${i.code}` as FedCheckKey)}</p>
                    </div>
                  ))}
                  {done ? (
                    <div className="flex items-center gap-1 text-[10px] text-[var(--text-dim)]">
                      <span className="flex-1">{t('applied', { method: t(`align_${done.method}` as FedCheckKey) })}</span>
                      <button className={chipClass} onClick={() => undo(d.b)}>{t('undo')}</button>
                    </div>
                  ) : (d.suggested || act > 0) && d.fixes.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {d.fixes.map((f) => {
                        const primary = d.suggested?.method === f.method
                        return (
                          <button
                            key={f.method}
                            className={`${chipClass} ${primary ? '!text-[var(--text)] !border-[var(--accent)]' : ''}`}
                            title={t('alignHint', { x: fmt(f.offset.x), y: fmt(f.offset.y), z: fmt(f.offset.z) })}
                            onClick={() => applyFix(d, f)}
                            data-testid={`align-${f.method}`}
                          >
                            {t(`align_${f.method}` as FedCheckKey)}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
      {loaded.length >= 2 && <ClashTeaser models={loaded} viewerApiRef={viewerApiRef} chipClass={chipClass} />}
    </div>
  )
}
