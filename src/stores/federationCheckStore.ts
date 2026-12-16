// ─── federationCheckStore ────────────────────────────────────────────────────
// Coordination check state: facts read per model, the last diagnosis, and the
// temporary alignments applied (with the transform to go back to). In memory;
// what is worth keeping goes into the .ifcfed.json (federation-session).

import { create } from 'zustand'
import type { ModelTransform } from '../types'
import type { ScanFacts } from '../lib/federation-scan'
import type { AlignMethod, PairDiagnosis, SceneVec } from '../lib/federation-alignment'

export type ScanEntry = { facts: ScanFacts; ms: number } | { error: 'tooBig' | 'failed' }

export interface AppliedAlignment {
  modelId: string
  against: string
  method: AlignMethod
  offset: SceneVec
  at: string
  prev: ModelTransform
}

interface State {
  scans: Record<string, ScanEntry>
  diagnoses: PairDiagnosis[]
  checkedAt: string | null
  referenceId: string | null
  applied: AppliedAlignment[]
  progress: { done: number; total: number } | null
  setScan: (id: string, e: ScanEntry) => void
  setProgress: (p: State['progress']) => void
  setResult: (d: PairDiagnosis[], at: string) => void
  setReference: (id: string | null) => void
  pushApplied: (a: AppliedAlignment) => void
  dropApplied: (modelId: string) => void
  /** Forget models that left the scene. */
  prune: (ids: ReadonlySet<string>) => void
}

export const useFederationCheckStore = create<State>()((set) => ({
  scans: {},
  diagnoses: [],
  checkedAt: null,
  referenceId: null,
  applied: [],
  progress: null,
  setScan: (id, e) => set((s) => ({ scans: { ...s.scans, [id]: e } })),
  setProgress: (progress) => set({ progress }),
  setResult: (diagnoses, checkedAt) => set({ diagnoses, checkedAt }),
  setReference: (referenceId) => set({ referenceId }),
  pushApplied: (a) => set((s) => ({ applied: [...s.applied.filter((x) => x.modelId !== a.modelId), a] })),
  dropApplied: (modelId) => set((s) => ({ applied: s.applied.filter((x) => x.modelId !== modelId) })),
  prune: (ids) => set((s) => ({
    scans: Object.fromEntries(Object.entries(s.scans).filter(([k]) => ids.has(k))),
    diagnoses: s.diagnoses.filter((d) => ids.has(d.a) && ids.has(d.b)),
    applied: s.applied.filter((a) => ids.has(a.modelId)),
    referenceId: s.referenceId && ids.has(s.referenceId) ? s.referenceId : null,
  })),
}))
