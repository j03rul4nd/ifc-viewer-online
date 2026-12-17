// "Detected context" chips (E-CONTEXT C-6, D-445). One compact row at the top of the
// validation panel: project type, country and phase are editable (the correction is
// stored per project in projectMemoryStore); tool and schema are read-only.
// The signatures pack and the context-why namespace load only once a result with a
// context summary exists; the matching type/national/tool packs only after detection.

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useValidationStore } from '../../stores/validationStore'
import { useProjectMemoryStore } from '../../stores/projectMemoryStore'
import { useSceneStore } from '../../stores/sceneStore'
import { resolveAdviceModelId } from '../../lib/autofix/diagnosis-stats'
import { applyContextOverride, detectContext } from '../../lib/context/detect'
import type { ContextOverride, ContextSummaryV1, ModelContext, Phase } from '../../lib/context/types'
import { COUNTRY_IDS, TYPE_IDS, loadNationalPack, loadSignatures, loadToolPack, loadTypePack } from '../../knowledge/loader'

const PHASES: Phase[] = ['design', 'as-built', 'renovation']
const TOOL_LABEL: Record<string, string> = {
  revit: 'Revit', archicad: 'Archicad', tekla: 'Tekla', allplan: 'Allplan', bonsai: 'Bonsai', civil3d: 'Civil 3D',
  openroads: 'OpenRoads', 'advance-steel': 'Advance Steel',
}

/**
 * Key the override is stored under: the scoped model's own file name, else its
 * model id. Never the project key: that is shared by every model of a federation.
 */
export function contextKey(s: ContextSummaryV1 | undefined, modelId: string | null = null): string {
  return s?.header.fileName || (modelId ? `model:${modelId}` : 'default')
}

/**
 * Summary of the model the panel is about: the scoped chip, else the only model
 * the issues belong to, else the scene's active model. Falls back to the merged
 * result's summary (largest model) when that model has no cached summary.
 */
export function useScopedSummary(scopedModelId: string | null = null): ContextSummaryV1 | undefined {
  return useScopedModel(scopedModelId).summary
}

function useScopedModel(scopedModelId: string | null): { id: string | null; summary: ContextSummaryV1 | undefined } {
  const result = useValidationStore((s) => s.result)
  const cached = useValidationStore((s) => s.cachedResultsByModel)
  const active = useSceneStore((s) => s.activeModelId ?? s.models[0]?.id ?? null)
  const id = useMemo(() => resolveAdviceModelId(scopedModelId, result?.issues ?? [], active), [scopedModelId, result, active])
  return { id, summary: (id ? cached[id]?.contextSummary : undefined) ?? result?.contextSummary }
}

export function useModelContext(scopedModelId: string | null = null): { ctx: ModelContext | null; detected: ModelContext | null; storeKey: string; override?: ContextOverride } {
  const { id: modelId, summary } = useScopedModel(scopedModelId)
  const singleModel = useSceneStore((s) => s.models.length <= 1)
  const projectKey = useProjectMemoryStore((s) => s.projectKey)
  const overrides = useProjectMemoryStore((s) => s.contextOverrides)
  const [detected, setDetected] = useState<ModelContext | null>(null)

  useEffect(() => {
    let alive = true
    if (!summary) { setDetected(null); return }
    loadSignatures()
      .then((pack) => {
        if (!alive) return
        const ctx = detectContext(summary, pack)
        setDetected(ctx)
        // Warm only the packs this context needs (each is its own chunk).
        if (ctx.projectTypes[0]) void loadTypePack(ctx.projectTypes[0].id).catch(() => null)
        if (ctx.jurisdiction.country) void loadNationalPack(ctx.jurisdiction.country).catch(() => null)
        void loadToolPack(ctx.authoringTool.id).catch(() => null)
      })
      .catch(() => { if (alive) setDetected(null) })
    return () => { alive = false }
  }, [summary])

  const storeKey = contextKey(summary, modelId)
  // Legacy overrides were stored under the project key; read them only with one model loaded.
  const override = overrides[storeKey] ?? (singleModel && projectKey ? overrides[projectKey] : undefined)
  const ctx = useMemo(() => (detected ? applyContextOverride(detected, override) : null), [detected, override])
  return { ctx, detected, storeKey, override }
}

export default function ContextChips({ hidden = false, mobile = false, scopedModelId = null }: { hidden?: boolean; mobile?: boolean; scopedModelId?: string | null }) {
  const state = useModelContext(scopedModelId)
  // The context-why namespace is requested only once a context exists (inner component).
  if (hidden || !state.ctx) return null
  return <Chips ctx={state.ctx} detected={state.detected} storeKey={state.storeKey} override={state.override} mobile={mobile} />
}

function Chips({ ctx, detected, storeKey, override, mobile }: ReturnType<typeof useModelContext> & { ctx: ModelContext; mobile: boolean }) {
  const { t: tRaw } = useTranslation('context-why')
  const t = (k: string, o?: Record<string, unknown>) => tRaw(k as never, o as never) as unknown as string
  const setOverride = useProjectMemoryStore((s) => s.setContextOverride)
  const [showWhy, setShowWhy] = useState(false)

  const top = ctx.projectTypes[0]
  const typeName = (id: string) => t(`type.${id}.name`)
  const countryName = (cc: string) => t(`national.${cc}.name`)
  const lowType = !ctx.overridden.projectTypes && (!top || top.confidence === 'low')
  const lowCountry = !ctx.overridden.jurisdiction && ctx.jurisdiction.confidence < 0.3
  const tool = ctx.authoringTool.id !== 'other'
    ? `${TOOL_LABEL[ctx.authoringTool.id] ?? ctx.authoringTool.id}${ctx.authoringTool.version ? ` ${ctx.authoringTool.version}` : ''}`
    : null
  const h = mobile ? 'h-8 text-[12px]' : 'h-6 text-[11px]'
  const chip = (dashed: boolean, user: boolean) =>
    `${h} px-2 rounded-full border bg-[var(--surface-2)] text-[var(--text)] outline-none shrink-0 ${dashed ? 'border-dashed' : ''} ${user ? 'border-[var(--accent)]' : 'border-[var(--border)]'}`
  const set = (patch: ContextOverride) => setOverride(storeKey, { ...override, ...patch })

  const evidence: string[] = [
    ...(top ? [`${typeName(top.id)}: ${top.evidence.join(', ')}`] : []),
    ...(ctx.jurisdiction.country ? [`${countryName(ctx.jurisdiction.country)}: ${ctx.jurisdiction.evidence.join(', ')}`] : []),
  ]

  return (
    <div data-testid="context-chips" className="flex flex-col gap-1 px-3 py-1.5 border-b border-[var(--border-subtle)] shrink-0" aria-label={t('ui.title')}>
      <div className={`flex items-center gap-1.5 ${mobile ? 'overflow-x-auto no-scrollbar' : 'flex-wrap'}`}>
        <span className="text-[10px] uppercase tracking-wide text-[var(--text-faint)] shrink-0">{t('ui.title')}</span>
        <select
          data-testid="context-type"
          aria-label={t('ui.type')}
          title={lowType ? t('ui.lowConfidence') : ctx.overridden.projectTypes ? t('ui.user') : t('ui.type')}
          className={chip(lowType, !!ctx.overridden.projectTypes)}
          value={top?.id ?? ''}
          onChange={(e) => set({ projectType: e.target.value || undefined })}
        >
          {!top && <option value="">{t('ui.type')}: {t('ui.none')}</option>}
          {TYPE_IDS.map((id) => <option key={id} value={id}>{typeName(id)}</option>)}
        </select>
        <select
          data-testid="context-country"
          aria-label={t('ui.country')}
          title={lowCountry ? t('ui.lowConfidence') : t('ui.country')}
          className={chip(lowCountry, !!ctx.overridden.jurisdiction)}
          value={ctx.jurisdiction.country ?? ''}
          onChange={(e) => set({ country: e.target.value || undefined })}
        >
          {!ctx.jurisdiction.country && <option value="">{t('ui.country')}: {t('ui.none')}</option>}
          {ctx.jurisdiction.country && !COUNTRY_IDS.includes(ctx.jurisdiction.country) && (
            <option value={ctx.jurisdiction.country}>{ctx.jurisdiction.country}</option>
          )}
          {COUNTRY_IDS.map((cc) => <option key={cc} value={cc}>{countryName(cc)}</option>)}
        </select>
        {tool && <span className={`${chip(false, false)} inline-flex items-center`} title={t('ui.tool')}>{tool}</span>}
        <span className={`${chip(false, false)} inline-flex items-center font-mono`} title={t('ui.schema')}>{ctx.schema}</span>
        <select
          data-testid="context-phase"
          aria-label={t('ui.phase')}
          className={chip(false, !!ctx.overridden.phase)}
          value={ctx.phase}
          onChange={(e) => set({ phase: e.target.value as Phase })}
        >
          {ctx.phase === 'unknown' && <option value="unknown">{t('ui.phases.unknown')}</option>}
          {PHASES.map((p) => <option key={p} value={p}>{t(`ui.phases.${p}`)}</option>)}
        </select>
        <button
          type="button"
          data-testid="context-why"
          aria-label={t('ui.why')}
          aria-expanded={showWhy}
          onClick={() => setShowWhy((v) => !v)}
          className={`${mobile ? 'w-8 h-8' : 'w-6 h-6'} rounded-full border border-[var(--border)] text-[var(--text-dim)] text-[11px] shrink-0`}
        >?</button>
      </div>
      {showWhy && (
        <div data-testid="context-evidence" className="text-[11px] text-[var(--text-dim)] rounded-lg px-2 py-1.5 bg-[var(--surface-2)] border border-[var(--border)]">
          <div className="font-medium mb-0.5">{t('ui.evidence')}</div>
          {evidence.length ? (
            <ul className="m-0 pl-4">{evidence.map((e) => <li key={e} className="break-words">{e}</li>)}</ul>
          ) : <div>{t('ui.none')}</div>}
          {override && detected && (
            <button type="button" className="mt-1 text-[var(--accent-text)] underline" onClick={() => {
              setOverride(storeKey, null)
              const legacy = useProjectMemoryStore.getState().projectKey
              if (legacy && legacy !== storeKey && useSceneStore.getState().models.length <= 1) setOverride(legacy, null)
            }}>{t('ui.reset')}</button>
          )}
        </div>
      )}
    </div>
  )
}
