// E-PROJECT P5 (D-446): derived ProjectContext + cross-model findings for the loaded
// federation. Rebuilt whenever the per-model ContextSummaryV2s in the validation
// cache change. Packs (disciplines, expectations, signatures, sources) load lazily and
// only once two or more models have a V2 summary; single-model sessions never touch them.

import { useEffect, useMemo } from 'react'
import { create } from 'zustand'
import { loadSources } from '../knowledge/loader'
import { isContextSummaryV2, type ContextSummaryV2 } from '../lib/context/types'
import { buildProjectContext, loadProjectPacks } from '../lib/project/build'
import { runCrossModelChecks, type CrossFinding } from '../lib/project/checks'
import type { ProjectContext, ProjectModelInput, ProjectPacks } from '../lib/project/types'
import type { ValidationResult } from '../types'
import { useSceneStore } from './sceneStore'
import { useValidationStore } from './validationStore'

export type ProjectStatus = 'idle' | 'loading' | 'ready' | 'error'

interface ProjectContextState {
  status: ProjectStatus
  /** Fingerprint of the inputs the current ctx was built from. */
  inputsKey: string
  ctx: ProjectContext | null
  findings: CrossFinding[]
  sync: (inputs: ProjectModelInput[]) => Promise<void>
  reset: () => void
}

/** Per-model V2 summaries, in scene order, for models still loaded (or parked) in the scene. */
export function selectProjectInputs(cached: Record<string, ValidationResult>, modelIds: string[]): ProjectModelInput[] {
  const out: ProjectModelInput[] = []
  for (const id of modelIds) {
    const s = cached[id]?.contextSummary as ContextSummaryV2 | undefined
    if (isContextSummaryV2(s)) out.push({ modelId: id, summary: s })
  }
  return out
}

const keyOf = (inputs: ProjectModelInput[]) => inputs.map((x) => `${x.modelId}:${x.summary.modelKey.fileName}:${x.summary.totalElements}`).join('|')

let verifiedP: Promise<Set<string>> | null = null
function loadVerifiedSources(): Promise<Set<string>> {
  if (!verifiedP) {
    verifiedP = loadSources().then((p) => {
      const srcs = (p as unknown as { sources: Record<string, { verified?: boolean }> }).sources ?? {}
      return new Set(Object.entries(srcs).filter(([, v]) => v.verified).map(([k]) => k))
    })
    verifiedP.catch(() => { verifiedP = null })
  }
  return verifiedP
}

/** Pure: packs in, context + findings out. */
export function deriveProject(inputs: ProjectModelInput[], packs: ProjectPacks, verifiedSources: ReadonlySet<string>): { ctx: ProjectContext; findings: CrossFinding[] } {
  const ctx = buildProjectContext(inputs, packs)
  const findings = runCrossModelChecks(ctx, new Map(inputs.map((x) => [x.modelId, x.summary])), { verifiedSources, disciplines: packs.disciplines })
  return { ctx, findings }
}

export const useProjectContextStore = create<ProjectContextState>()((set, get) => ({
  status: 'idle',
  inputsKey: '',
  ctx: null,
  findings: [],
  reset: () => set({ status: 'idle', inputsKey: '', ctx: null, findings: [] }),
  sync: async (inputs) => {
    if (inputs.length < 2) {
      if (get().status !== 'idle') get().reset()
      return
    }
    const key = keyOf(inputs)
    if (key === get().inputsKey && get().status !== 'error') return
    set({ inputsKey: key, status: get().ctx ? 'ready' : 'loading' })
    try {
      const [packs, verified] = await Promise.all([loadProjectPacks(), loadVerifiedSources()])
      if (get().inputsKey !== key) return // superseded
      set({ ...deriveProject(inputs, packs, verified), status: 'ready' })
    } catch {
      if (get().inputsKey === key) set({ status: 'error', ctx: null, findings: [] })
    }
  },
}))

/** Keeps the store in step with the validation cache. Mount once (ProjectOverview). */
export function useProjectContextSync(): void {
  const cached = useValidationStore((s) => s.cachedResultsByModel)
  const models = useSceneStore((s) => s.models)
  const ids = useMemo(() => models.map((m) => m.id), [models])
  const inputs = useMemo(() => selectProjectInputs(cached, ids), [cached, ids])
  const sync = useProjectContextStore((s) => s.sync)
  useEffect(() => { void sync(inputs) }, [inputs, sync])
}
