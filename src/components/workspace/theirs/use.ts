// What the company changed, as hooks: its cells, its columns and its fields.

import { useMemo, useSyncExternalStore } from 'react'
import { fieldsOf, allFields, type Field, type On } from '../../../lib/workspace/theirs/fields'
import { laneOf, lanesOf, OURS, stepsOf, type Lane } from '../../../lib/workspace/theirs/steps'
import { loadCells, MINE_KEY, onTheirs, THEIRS_KEY, type Cells } from '../../../lib/workspace/theirs/store'
import type { Entry } from '../../../lib/workspace/work/work-all'
import { isRoundOn } from '../../../lib/workspace/round/flag'
import { useRoundOn } from '../sections/round/on'
import { colText } from '../sections/all-work/pick'
import type { At } from '../sections/all-work/strings'

const NONE: Cells = {}, none = (): Cells => NONE
const company = (): Cells => loadCells(THEIRS_KEY), mine = (): Cells => loadCells(MINE_KEY)
/** What the company said. Nothing with the round off. */
export const useTheirs = (): Cells => { const on = useRoundOn(); return useSyncExternalStore(onTheirs, on ? company : none, none) }
export const useMine = (): Cells => { const on = useRoundOn(); return useSyncExternalStore(onTheirs, on ? mine : none, none) }

export function useLanes(projectId?: string): readonly Lane[] {
  const c = useTheirs()
  return useMemo(() => { const { steps } = stepsOf(c, projectId); return steps.length ? lanesOf(steps) : OURS }, [c, projectId])
}
/** The same out of a component: for the search and for a file. */
export function lanesAt(projectId?: string): readonly Lane[] { if (!isRoundOn()) return OURS; const { steps } = stepsOf(company(), projectId); return steps.length ? lanesOf(steps) : OURS }
export const laneText = (a: At, l: Lane): string => l.name ?? colText(a, l.col)
/** Where a thing is, in the words of its project. */
export const stepText = (a: At, e: Pick<Entry, 'col' | 'step' | 'projectId'>): string => laneText(a, laneOf(e, lanesAt(e.projectId)))

export const onOf = (e: Pick<Entry, 'kind'>): On | null => (e.kind === 'problem' ? 'problem' : e.kind === 'delivery' ? null : 'task')
/** The fields that a thing of this kind has there. Without a project, the ones of all of them: for a list. */
export function useFields(on: On | null, projectId?: string): readonly Field[] {
  const c = useTheirs()
  return useMemo(() => (on ? (projectId === undefined ? allFields(c) : fieldsOf(c, projectId || undefined)).filter((f) => f.on.includes(on)) : []), [c, on, projectId])
}
