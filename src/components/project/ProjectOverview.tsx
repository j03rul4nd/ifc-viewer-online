// E-PROJECT P5 (D-446): desktop "Project" overview in the validation panel. Rendered
// only when two or more loaded models carry a ContextSummaryV2; single-model sessions
// get nothing (no packs, no namespace). Drill-down: project → discipline → finding →
// model (click scopes the panel to that model; element isolation is P7).

import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectContextStore, useProjectContextSync } from '../../stores/projectContextStore'
import { useSceneStore } from '../../stores/sceneStore'
import type { CrossCheckId, CrossFinding } from '../../lib/project/checks'
import type { ProjectContext } from '../../lib/project/types'
import DisciplineCard, { SEVERITY_COLOR, type IsolateElements, type ProjectT } from './DisciplineCard'
import { evidenceText } from './evidenceText'

const SEV_RANK: Record<CrossFinding['severity'], number> = { E: 0, W: 1, I: 2 }
const RELATIONS: { key: 'sameProject' | 'storeys' | 'georef' | 'origin'; check: CrossCheckId }[] = [
  { key: 'sameProject', check: 'X-07' },
  { key: 'storeys', check: 'X-01' },
  { key: 'georef', check: 'X-02' },
  { key: 'origin', check: 'X-03' },
]

export default function ProjectOverview({ onScopeModel, onIsolate }: { onScopeModel: (modelId: string) => void; onIsolate?: IsolateElements }) {
  useProjectContextSync()
  const status = useProjectContextStore((s) => s.status)
  if (status === 'idle') return null
  return <Overview onScopeModel={onScopeModel} onIsolate={onIsolate} />
}

/** Inner component: the `project` namespace is requested only with 2+ models. */
function Overview({ onScopeModel, onIsolate }: { onScopeModel: (modelId: string) => void; onIsolate?: IsolateElements }) {
  const { t: tRaw } = useTranslation('project')
  const { t: tWhyRaw } = useTranslation('context-why')
  const t: ProjectT = (k, o) => tRaw(k as never, o as never) as unknown as string
  const typeName = (id: string) => tWhyRaw(`type.${id}.name` as never, { defaultValue: id } as never) as unknown as string
  const { status, ctx, findings } = useProjectContextStore()
  const [open, setOpen] = useState(true)
  const [showWhy, setShowWhy] = useState(false)

  const sceneModels = useSceneStore((s) => s.models)
  // Labels use the loaded file name; the IFC header FILE_NAME (ModelRole.fileName) is evidence only.
  const fileNameOf = useMemo(() => {
    const loaded = new Map(sceneModels.map((m) => [m.id, m.fileName]))
    const header = new Map(ctx?.models.map((x) => [x.modelId, x.fileName]) ?? [])
    return (id: string) => loaded.get(id) || header.get(id) || id
  }, [ctx, sceneModels])
  const relabel = useMemo(() => {
    const pairs = (ctx?.models ?? []).map((m) => [m.fileName, fileNameOf(m.modelId)] as const).filter(([h, l]) => h && h !== l)
    return (text: string) => pairs.reduce((acc, [h, l]) => (acc.startsWith(`${h}: `) ? `${l}: ${acc.slice(h.length + 2)}` : acc), text)
  }, [ctx, fileNameOf])

  const groups = useMemo(() => (ctx ? groupByDiscipline(ctx, findings) : []), [ctx, findings])

  if (status === 'loading' && !ctx) {
    return <div data-testid="project-overview" className="px-3 py-1.5 border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-faint)]">{t('ui.loading')}</div>
  }
  if (status === 'error' || !ctx) {
    return <div data-testid="project-overview" className="px-3 py-1.5 border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-dim)]">{t('ui.error')}</div>
  }

  const fn = ctx.function[0]
  const worst = findings.reduce<CrossFinding['severity'] | null>((w, f) => (!w || SEV_RANK[f.severity] < SEV_RANK[w] ? f.severity : w), null)
  const why = [
    ...ctx.function.flatMap((f) => f.evidence.map((e) => `${typeName(f.id)}: ${relabel(evidenceText(e, t))}`)),
    ...(ctx.mission?.evidence.map((e) => `${t(`ui.missionId.${ctx.mission!.id}`)}: ${relabel(evidenceText(e, t))}`) ?? []),
  ]

  return (
    <section data-testid="project-overview" aria-label={t('ui.title')} className="px-3 py-1.5 border-b border-[var(--border-subtle)] shrink-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} title={open ? t('ui.collapse') : t('ui.expand')}
        className="w-full flex items-center gap-2 text-left">
        <span className="text-[10px] uppercase tracking-wide text-[var(--text-faint)]">{t('ui.title')}</span>
        <span className="text-[11px] text-[var(--text-dim)]">{t('ui.models', { count: ctx.models.length })}</span>
        <span className="ml-auto flex items-center gap-1 text-[10px] text-[var(--text-dim)]">
          {worst && <span className="w-1.5 h-1.5 rounded-full" style={{ background: SEVERITY_COLOR[worst] }} />}
          {findings.length ? t('ui.findings', { count: findings.length }) : t('ui.noFindings')}
          <span aria-hidden className="text-[var(--text-faint)]">{open ? '▾' : '▸'}</span>
        </span>
      </button>

      {open && (
        <div className="mt-1 flex flex-col gap-1.5">
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-[11px]">
            <dt className="text-[var(--text-faint)]">{t('ui.function')}</dt>
            <dd data-testid="project-function" className="m-0 text-[var(--text)]">
              {fn ? <>{typeName(fn.id)} <span className="text-[10px] text-[var(--text-faint)]">· {t(`ui.confidence.${fn.confidence}`)}</span></> : <span className="text-[var(--text-dim)]">{t('ui.noEvidence')}</span>}
            </dd>
            <dt className="text-[var(--text-faint)]">{t('ui.mission')}</dt>
            <dd data-testid="project-mission" className="m-0 text-[var(--text)]">
              {ctx.mission ? t(`ui.missionId.${ctx.mission.id}`) : <span className="text-[var(--text-dim)]">{t('ui.noEvidence')}</span>}
              {why.length > 0 && (
                <button type="button" data-testid="project-why" aria-expanded={showWhy} onClick={() => setShowWhy((v) => !v)}
                  className="ml-2 text-[10px] text-[var(--text-dim)] hover:text-[var(--text)] underline decoration-dotted">{t('ui.why')}</button>
              )}
            </dd>
          </dl>
          {showWhy && (
            <ul data-testid="project-evidence" className="m-0 pl-4 list-disc text-[10px] text-[var(--text-dim)] rounded px-2 py-1 bg-[var(--surface-2)]">
              {why.map((w, i) => <li key={i} className="break-words">{w}</li>)}
            </ul>
          )}

          <div data-testid="project-relations" aria-label={t('ui.relationsTitle')} className="flex flex-wrap gap-1">
            {RELATIONS.map(({ key, check }) => {
              const sev = findings.filter((f) => f.id === check).reduce<CrossFinding['severity'] | null>((w, f) => (!w || SEV_RANK[f.severity] < SEV_RANK[w] ? f.severity : w), null)
              const state = !sev ? 'ok' : sev === 'E' ? 'error' : 'warn'
              return (
                <span key={key} data-testid={`project-relation-${key}`} data-state={state}
                  className="inline-flex items-center gap-1 h-5 px-1.5 rounded border border-[var(--border)] text-[10px] text-[var(--text-dim)]">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: sev ? SEVERITY_COLOR[sev] : 'var(--success, var(--text-faint))' }} />
                  {t(`ui.relations.${key}`)}: {t(`ui.relations.${state}`)}
                </span>
              )
            })}
          </div>

          <div>
            {groups.map((g) => (
              <DisciplineCard key={g.discipline} discipline={g.discipline} models={g.models} findings={g.findings}
                referenceId={ctx.relations.reference} t={t} fileNameOf={fileNameOf} onScopeModel={onScopeModel} onIsolate={onIsolate} />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

export function groupByDiscipline(ctx: ProjectContext, findings: CrossFinding[]) {
  const map = new Map<string, { discipline: string; models: ProjectContext['models']; findings: CrossFinding[] }>()
  const get = (d: string) => {
    let g = map.get(d)
    if (!g) { g = { discipline: d, models: [], findings: [] }; map.set(d, g) }
    return g
  }
  for (const m of ctx.models) get(m.discipline).models.push(m)
  for (const f of findings) get(f.discipline || 'coordination').findings.push(f)
  return [...map.values()]
}
