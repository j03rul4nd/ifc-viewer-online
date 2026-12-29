// What a table is looked at against: the current version of each discipline of
// the project, and the zones that somebody drew.

import { useMemo } from 'react'
import { useMap } from '../../../../lib/evidence/store'
import { saidOf } from '../../../../lib/evidence/facts'
import type { Proof, TableJoin } from '../../../../lib/evidence/types'
import { decimalSeparator } from '../../../../lib/measure/measure-math'
import { newest } from '../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../lib/workspace/projects/model'

export interface Asking { comma: boolean; copies: string[]; zones: Array<{ id: string; name: string }> }
export const usesComma = (lang: string): boolean => decimalSeparator(lang) === ','
/** Null while the zones are being read. */
export function useAsking(project: Project, lang: string): Asking | null {
  const map = useMap(project.id)
  return useMemo(() => (map === 'loading' ? null : { comma: usesComma(lang), copies: newest(project).map((d) => d.id), zones: (map?.zones ?? []).map(({ id, name }) => ({ id, name })) }), [map, project, lang])
}
export const joinOf = (p: Pick<Proof, 'said'>): TableJoin | null => saidOf(p, 'table')?.value ?? null
