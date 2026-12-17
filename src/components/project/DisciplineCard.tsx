// E-PROJECT P5: one discipline of the federation. Lists its models (role, confidence,
// expandable evidence) and the cross-model findings attributed to it. Clicking a
// finding's model scopes the validation panel to that model.

import { Suspense, lazy, useState } from 'react'
import type { CrossFinding } from '../../lib/project/checks'
import type { ModelRole } from '../../lib/project/types'
import { modelRegistry } from '../../lib/model-registry'
import { queryForFinding, resolveFindingElements } from '../../lib/project/probe'
import { evidenceText } from './evidenceText'
import { FIXABLE_CHECKS } from '../../lib/project/fix-plan'

const ProjectFixDialog = lazy(() => import('./ProjectFixDialog'))

/** E-PROJECT P9: "Review and fix" on X-01 / X-02 — aligns this model to the reference. */
export function FixAction({ f, t, referenceId, fileNameOf }: { f: CrossFinding; t: ProjectT; referenceId: string; fileNameOf: (id: string) => string }) {
  const [open, setOpen] = useState(false)
  if (!FIXABLE_CHECKS.includes(f.id) || !f.modelId || f.modelId === referenceId) return null
  return (
    <>
      <button type="button" data-testid="project-finding-fix" onClick={() => setOpen(true)}
        title={t('fix.hint', { reference: fileNameOf(referenceId) })} className="text-[var(--accent-text)] hover:underline">
        {t('fix.open')}
      </button>
      {open && (
        <Suspense fallback={null}>
          <ProjectFixDialog finding={f} referenceId={referenceId} fileNameOf={fileNameOf} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  )
}

/** Isolate (and frame) elements of one model in 3D. Wired by the host (P7). */
export type IsolateElements = (targets: { expressId: number; modelId: string }[]) => void

export type ProjectT = (key: string, opts?: Record<string, unknown>) => string

export const SEVERITY_COLOR: Record<CrossFinding['severity'], string> = { E: 'var(--danger)', W: 'var(--warning)', I: 'var(--info)' }
const SEV_RANK: Record<CrossFinding['severity'], number> = { E: 0, W: 1, I: 2 }

export const disciplineLabel = (t: ProjectT, d: string) => t(`ui.discipline.${d}`, { defaultValue: d })

type IsoState = { s: 'idle' } | { s: 'busy' } | { s: 'done'; ids: number[]; total: number } | { s: 'error'; reason: string }

/** E-PROJECT P7: "Isolate in 3D" — worker probe resolves the finding's elements, then the viewer isolates them. */
export function IsolateAction({ f, t, onIsolate }: { f: CrossFinding; t: ProjectT; onIsolate: IsolateElements }) {
  const [st, setSt] = useState<IsoState>({ s: 'idle' })
  if (!queryForFinding(f)) return null
  const run = () => {
    setSt({ s: 'busy' })
    resolveFindingElements(f, (id) => modelRegistry.getBuffer(id)).then((r) => {
      if (!r) return setSt({ s: 'idle' })
      if (r.targets.length) onIsolate(r.targets)
      setSt({ s: 'done', ids: r.targets.filter((x) => x.modelId === f.modelId).map((x) => x.expressId), total: r.total })
    }).catch((e: unknown) => setSt({ s: 'error', reason: e instanceof Error ? e.message : String(e) }))
  }
  return (
    <>
      <button type="button" data-testid="project-finding-isolate" disabled={st.s === 'busy'} onClick={run}
        className="text-[var(--accent-text)] hover:underline disabled:opacity-50">
        {st.s === 'busy' ? t('ui.isolating') : t('ui.isolate')}
      </button>
      {st.s === 'done' && (
        <span data-testid="project-finding-elements" title={st.ids.slice(0, 50).map((i) => `#${i}`).join(' ')}>
          {st.total ? t('ui.elementsFound', { count: st.total }) : t('ui.noElements')}
        </span>
      )}
      {st.s === 'error' && (
        <span data-testid="project-finding-isolate-error">
          {st.reason === 'blocked' ? t('ui.isolateBlocked') : t('ui.isolateError')}
        </span>
      )}
    </>
  )
}

export function FindingRow({ f, t, fileNameOf, onScopeModel, onIsolate, referenceId }: {
  f: CrossFinding; t: ProjectT; fileNameOf: (id: string) => string; onScopeModel: (id: string) => void; onIsolate?: IsolateElements
  /** The project's reference model; enables "Review and fix" (P9). */
  referenceId?: string
}) {
  return (
    <li data-testid="project-finding" data-check={f.id} className="flex items-start gap-2 py-1">
      <span aria-label={t(`checks.severity.${f.severity}`)} title={t(`checks.severity.${f.severity}`)}
        className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: SEVERITY_COLOR[f.severity] }} />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] text-[var(--text)] break-words">
          <span className="font-mono text-[10px] text-[var(--text-faint)] mr-1">{f.id}</span>
          {t(f.messageKey, f.params)}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 text-[10px] text-[var(--text-faint)]">
          {f.sources.length > 0 && <span>{t('ui.source')}: {f.sources.join(', ')}</span>}
          {f.modelId ? (
            <button type="button" data-testid="project-finding-model" onClick={() => onScopeModel(f.modelId)}
              title={t('ui.showModel')} className="text-[var(--accent-text)] hover:underline break-all text-left">
              {fileNameOf(f.modelId)}
            </button>
          ) : <span>{t('ui.projectLevel')}</span>}
          {onIsolate && f.modelId && <IsolateAction f={f} t={t} onIsolate={onIsolate} />}
          {referenceId && <FixAction f={f} t={t} referenceId={referenceId} fileNameOf={fileNameOf} />}
        </div>
      </div>
    </li>
  )
}

function ModelLine({ m, t, isReference, label }: { m: ModelRole; t: ProjectT; isReference: boolean; label: string }) {
  const [open, setOpen] = useState(false)
  return (
    <li className="py-0.5">
      <div className="flex items-center gap-1.5 text-[11px]">
        <span data-testid="project-model-name" className="text-[var(--text)] break-all" title={m.fileName && m.fileName !== label ? m.fileName : undefined}>{label}</span>
        {isReference && <span className="text-[10px] text-[var(--text-faint)]">· {t('ui.reference')}</span>}
        <span className="ml-auto shrink-0 text-[10px] text-[var(--text-dim)]">
          {t(`ui.role.${m.role}`)} · <span title={t('ui.confidenceLabel')}>{t(`ui.confidence.${m.confidence}`)}</span>
        </span>
        <button type="button" data-testid="project-model-why" aria-expanded={open} onClick={() => setOpen((v) => !v)}
          className="shrink-0 text-[10px] text-[var(--text-dim)] hover:text-[var(--text)] underline decoration-dotted">
          {t('ui.why')}
        </button>
      </div>
      {open && (
        <ul data-testid="project-model-evidence" className="m-0 mt-0.5 pl-4 text-[10px] text-[var(--text-dim)] list-disc">
          {m.evidence.length
            ? m.evidence.map((e, i) => <li key={i} className="break-words">{evidenceText(e, t)}{e.source ? ` (${e.source})` : ''}</li>)
            : <li>{t('ui.noEvidence')}</li>}
        </ul>
      )}
    </li>
  )
}

export default function DisciplineCard({ discipline, color, models, findings, referenceId, t, fileNameOf, onScopeModel, onIsolate }: {
  discipline: string
  color?: string
  models: ModelRole[]
  findings: CrossFinding[]
  referenceId: string
  t: ProjectT
  fileNameOf: (id: string) => string
  onScopeModel: (id: string) => void
  onIsolate?: IsolateElements
}) {
  const [open, setOpen] = useState(false)
  const worst = findings.reduce<CrossFinding['severity'] | null>((w, f) => (!w || SEV_RANK[f.severity] < SEV_RANK[w] ? f.severity : w), null)
  const sorted = [...findings].sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || a.id.localeCompare(b.id))
  return (
    <section data-testid="project-discipline" data-discipline={discipline} className="border-t border-[var(--border-subtle)] first:border-t-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 py-1.5 text-left hover:bg-[var(--surface-2)] rounded">
        <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: color ?? 'var(--text-faint)' }} />
        <span className="text-[12px] font-medium text-[var(--text)]">{disciplineLabel(t, discipline)}</span>
        <span className="text-[10px] text-[var(--text-faint)]">{t('ui.models', { count: models.length })}</span>
        <span className="ml-auto flex items-center gap-1 text-[10px] text-[var(--text-dim)]">
          {worst && <span className="w-1.5 h-1.5 rounded-full" style={{ background: SEVERITY_COLOR[worst] }} />}
          {findings.length > 0 && t('ui.findings', { count: findings.length })}
          <span aria-hidden className="text-[var(--text-faint)]">{open ? '▾' : '▸'}</span>
        </span>
      </button>
      {open && (
        <div className="pl-4 pb-1.5">
          {models.length > 0 && (
            <ul className="m-0 p-0 list-none">
              {models.map((m) => <ModelLine key={m.modelId} m={m} t={t} isReference={m.modelId === referenceId} label={fileNameOf(m.modelId)} />)}
            </ul>
          )}
          {sorted.length > 0 && (
            <ul className="m-0 p-0 list-none mt-1">
              {sorted.map((f, i) => <FindingRow key={`${f.id}-${f.modelId}-${i}`} f={f} t={t} fileNameOf={fileNameOf} onScopeModel={onScopeModel} onIsolate={onIsolate} referenceId={referenceId} />)}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
