// E-PROJECT P6 (D-446): mobile "Project" overview. A 44 px entry row inside the mobile
// validation sheet opens a stacked MobileSheet that drills project → discipline →
// finding. Only the navigation path lives in state (no copies of the context), and the
// sheet content unmounts when closed, so iPhone Safari pays nothing extra while idle.
// Single-model sessions: the store stays idle and nothing renders.

import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectContextStore, useProjectContextSync } from '../../stores/projectContextStore'
import type { CrossFinding } from '../../lib/project/checks'
import { MobileSheet } from '../mobile/MobileSheet'
import { useSceneStore } from '../../stores/sceneStore'
import { groupByDiscipline } from './ProjectOverview'
import { FindingRow, SEVERITY_COLOR, disciplineLabel, type ProjectT } from './DisciplineCard'
import { evidenceText } from './evidenceText'

const SEV_RANK: Record<CrossFinding['severity'], number> = { E: 0, W: 1, I: 2 }
const worstOf = (fs: CrossFinding[]) =>
  fs.reduce<CrossFinding['severity'] | null>((w, f) => (!w || SEV_RANK[f.severity] < SEV_RANK[w] ? f.severity : w), null)
const sortFindings = (fs: CrossFinding[]) =>
  [...fs].sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || a.id.localeCompare(b.id))

const ROW = 'w-full min-h-[44px] flex items-center gap-2 px-4 py-2 text-left active:bg-[var(--surface-2)]'

export default function ProjectSheet({ onScopeModel }: { onScopeModel: (modelId: string) => void }) {
  useProjectContextSync()
  const status = useProjectContextStore((s) => s.status)
  if (status === 'idle') return null
  return <ProjectEntry onScopeModel={onScopeModel} />
}

type Level = { discipline: string | null; finding: number | null }

function ProjectEntry({ onScopeModel }: { onScopeModel: (modelId: string) => void }) {
  const { t: tRaw } = useTranslation('project')
  const { t: tc } = useTranslation('common')
  const { t: tWhyRaw } = useTranslation('context-why')
  const t: ProjectT = (k, o) => tRaw(k as never, o as never) as unknown as string
  const typeName = (id: string) => tWhyRaw(`type.${id}.name` as never, { defaultValue: id } as never) as unknown as string
  const { status, ctx, findings } = useProjectContextStore()
  const [open, setOpen] = useState(false)
  const [level, setLevel] = useState<Level>({ discipline: null, finding: null })

  const groups = useMemo(() => (ctx ? groupByDiscipline(ctx, findings) : []), [ctx, findings])
  // Labels use the loaded file name; the IFC header FILE_NAME stays evidence only.
  const sceneModels = useSceneStore((s) => s.models)
  const fileNameOf = useMemo(() => {
    const loaded = new Map(sceneModels.map((m) => [m.id, m.fileName]))
    const header = new Map(ctx?.models.map((x) => [x.modelId, x.fileName]) ?? [])
    return (id: string) => loaded.get(id) || header.get(id) || id
  }, [ctx, sceneModels])

  const worst = worstOf(findings)
  const group = level.discipline ? groups.find((g) => g.discipline === level.discipline) : undefined
  const groupFindings = group ? sortFindings(group.findings) : []
  const finding = level.finding != null ? groupFindings[level.finding] : undefined

  const close = () => { setOpen(false); setLevel({ discipline: null, finding: null }) }
  const back = () => setLevel((l) => (l.finding != null ? { ...l, finding: null } : { discipline: null, finding: null }))
  const scope = (id: string) => { onScopeModel(id); close() }

  const summary = status === 'loading' && !ctx ? t('ui.loading')
    : status === 'error' || !ctx ? t('ui.error')
    : findings.length ? t('ui.findings', { count: findings.length }) : t('ui.noFindings')

  const title = finding ? finding.id : group ? disciplineLabel(t, group.discipline) : t('ui.title')

  return (
    <>
      <button type="button" data-testid="project-entry" disabled={!ctx} onClick={() => setOpen(true)}
        className="w-full my-1 min-h-[44px] flex items-center gap-2 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-1,transparent)] text-left disabled:opacity-60">
        <span className="text-[12px] font-medium text-[var(--text)]">{t('ui.title')}</span>
        {ctx && <span className="text-[11px] text-[var(--text-dim)]">{t('ui.models', { count: ctx.models.length })}</span>}
        <span className="ml-auto flex items-center gap-1.5 text-[11px] text-[var(--text-dim)]">
          {worst && <span className="w-2 h-2 rounded-full" style={{ background: SEVERITY_COLOR[worst] }} />}
          {summary}
          {ctx && <span aria-hidden className="text-[var(--text-faint)]">›</span>}
        </span>
      </button>

      <MobileSheet open={open && !!ctx} onClose={close} label={t('ui.title')} snapPoints={[0.55, 0.92]} detentIndex={0}>
        {open && ctx && (
          <div data-testid="project-sheet" className="flex flex-col min-h-0 h-full">
            <div className="flex items-center gap-1 px-2 shrink-0 border-b border-[var(--border-subtle)]">
              {(group || finding) ? (
                <button type="button" data-testid="project-sheet-back" onClick={back} aria-label={tc('actions.back')}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[18px] text-[var(--text)]">‹</button>
              ) : <span className="w-[44px]" />}
              <h2 data-testid="project-sheet-title" className="m-0 flex-1 truncate text-[14px] font-semibold text-[var(--text)]">{title}</h2>
              <button type="button" data-testid="project-sheet-close" onClick={close} aria-label={tc('actions.close')}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[18px] text-[var(--text-dim)]">×</button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
              {finding ? (
                <div data-testid="project-sheet-finding" className="px-4 py-2 flex flex-col gap-2">
                  <ul className="m-0 p-0 list-none">
                    <FindingRow f={finding} t={t} fileNameOf={fileNameOf} onScopeModel={scope} referenceId={ctx.relations.reference} />
                  </ul>
                  {finding.evidence.length > 0 && (
                    <div>
                      <div className="text-[11px] uppercase tracking-wide text-[var(--text-faint)]">{t('ui.evidence')}</div>
                      <ul className="m-0 mt-1 pl-4 list-disc text-[12px] text-[var(--text-dim)]">
                        {finding.evidence.map((e, i) => <li key={i} className="break-words">{e.detail}</li>)}
                      </ul>
                    </div>
                  )}
                  {finding.modelId && (
                    <button type="button" data-testid="project-sheet-show-model" onClick={() => scope(finding.modelId)}
                      className="min-h-[44px] rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] text-[13px] font-medium px-4">
                      {t('ui.showModel')}
                    </button>
                  )}
                </div>
              ) : group ? (
                <div data-testid="project-sheet-discipline" data-discipline={group.discipline}>
                  <ul className="m-0 p-0 list-none">
                    {group.models.map((m) => (
                      <li key={m.modelId} className="px-4 py-2 text-[12px] border-b border-[var(--border-subtle)]">
                        <div className="text-[var(--text)] break-all" data-testid="project-model-name">{fileNameOf(m.modelId)}
                          {m.modelId === ctx.relations.reference && <span className="text-[11px] text-[var(--text-faint)]"> · {t('ui.reference')}</span>}
                        </div>
                        <div className="text-[11px] text-[var(--text-dim)]">{t(`ui.role.${m.role}`)} · {t('ui.confidenceLabel')}: {t(`ui.confidence.${m.confidence}`)}</div>
                        {m.evidence.length > 0 && (
                          <div className="text-[11px] text-[var(--text-faint)] break-words">{m.evidence.map((e) => evidenceText(e, t)).join(' · ')}</div>
                        )}
                      </li>
                    ))}
                  </ul>
                  {groupFindings.length === 0 && <div className="px-4 py-3 text-[12px] text-[var(--text-dim)]">{t('ui.noFindings')}</div>}
                  <ul className="m-0 p-0 list-none">
                    {groupFindings.map((f, i) => (
                      <li key={`${f.id}-${f.modelId}-${i}`}>
                        <button type="button" data-testid="project-sheet-finding-row" data-check={f.id}
                          onClick={() => setLevel({ discipline: group.discipline, finding: i })} className={ROW}>
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: SEVERITY_COLOR[f.severity] }} />
                          <span className="font-mono text-[11px] text-[var(--text-faint)] shrink-0">{f.id}</span>
                          <span className="flex-1 min-w-0 text-[12px] text-[var(--text)] line-clamp-2">{t(f.messageKey, f.params)}</span>
                          <span aria-hidden className="text-[var(--text-faint)]">›</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div data-testid="project-sheet-root">
                  <dl className="m-0 px-4 py-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
                    <dt className="text-[var(--text-faint)]">{t('ui.function')}</dt>
                    <dd className="m-0 text-[var(--text)]">{ctx.function[0] ? `${typeName(ctx.function[0].id)} · ${t(`ui.confidence.${ctx.function[0].confidence}`)}` : t('ui.noEvidence')}</dd>
                    <dt className="text-[var(--text-faint)]">{t('ui.mission')}</dt>
                    <dd className="m-0 text-[var(--text)]">{ctx.mission ? t(`ui.missionId.${ctx.mission.id}`) : t('ui.noEvidence')}</dd>
                  </dl>
                  <ul className="m-0 p-0 list-none border-t border-[var(--border-subtle)]">
                    {groups.map((g) => {
                      const w = worstOf(g.findings)
                      return (
                        <li key={g.discipline}>
                          <button type="button" data-testid="project-sheet-discipline-row" data-discipline={g.discipline}
                            onClick={() => setLevel({ discipline: g.discipline, finding: null })} className={ROW}>
                            <span className="text-[13px] font-medium text-[var(--text)]">{disciplineLabel(t, g.discipline)}</span>
                            <span className="text-[11px] text-[var(--text-faint)]">{t('ui.models', { count: g.models.length })}</span>
                            <span className="ml-auto flex items-center gap-1.5 text-[11px] text-[var(--text-dim)]">
                              {w && <span className="w-2 h-2 rounded-full" style={{ background: SEVERITY_COLOR[w] }} />}
                              {g.findings.length > 0 && t('ui.findings', { count: g.findings.length })}
                              <span aria-hidden className="text-[var(--text-faint)]">›</span>
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </MobileSheet>
    </>
  )
}
