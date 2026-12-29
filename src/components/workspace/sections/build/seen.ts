// What each person had open on this page, by project and in this browser: the
// next time it is as they left it. Nothing of it is of the project.

import { useCallback, useState } from 'react'
import type { Lane } from './lanes'

export interface Kept {
  open?: boolean; folded?: string[]; order?: string[]
  /** The models: which ones are seen, and which ones do not go with the days. */ seen?: string[]; still?: string[]
  /** What is seen besides them: only what is not as it comes. */ what?: Record<string, boolean>
  /** The 3D, the plan, or both, and the floor of the plan. */ view?: View; floor?: string
  /** Days that go by in a second. */ rate?: number
}
export type View = '3d' | 'plan' | 'both'
const KEY = 'ifc:build-seen:'
export function readKept(projectId: string): Kept { try { const v = JSON.parse(localStorage.getItem(KEY + projectId) ?? '{}') as Kept; return v && typeof v === 'object' ? v : {} } catch { return {} } }
/** Full or closed storage: it is only not remembered. */
export function keep(projectId: string, set: Partial<Kept>): Kept { const v = { ...readKept(projectId), ...set }; try { localStorage.setItem(KEY + projectId, JSON.stringify(v)) } catch { /* it opens as new the next time */ } return v }

export interface BarSeen { kept: Kept; save: (set: Partial<Kept>) => void; open: boolean; toggle: () => void; folded: ReadonlySet<string>; fold: (id: string) => void; order: (ids: string[]) => void; sorted: (l: readonly Lane[]) => Lane[] }
export function useBarSeen(projectId: string): BarSeen {
  const [k, set] = useState<Kept>(() => readKept(projectId)), [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set(k.folded ?? []))
  const toggle = useCallback(() => set((x) => keep(projectId, { open: !x.open })), [projectId])
  const fold = useCallback((id: string) => setFolded((x) => { const n = new Set(x); if (!n.delete(id)) n.add(id); keep(projectId, { folded: [...n] }); return n }), [projectId])
  const order = useCallback((ids: string[]) => set(keep(projectId, { order: ids })), [projectId])
  const asked = k.order, sorted = useCallback((l: readonly Lane[]): Lane[] => { if (!asked?.length) return [...l]; const at = (x: Lane, i: number): number => { const n = asked.indexOf(x.id); return n < 0 ? 1000 + i : n }; return l.map((x, i) => ({ x, n: at(x, i) })).sort((a, b) => a.n - b.n).map((y) => y.x) }, [asked])
  const save = useCallback((v: Partial<Kept>) => set(keep(projectId, v)), [projectId])
  return { kept: k, save, open: !!k.open, toggle, folded, fold, order, sorted }
}
