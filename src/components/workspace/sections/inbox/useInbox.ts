// The link of one project and what arrived by it. On the server a project is a
// "requirement set"; which one is this project's is written in its settings, so
// that two people with a copy of the same project share the link.

import { useCallback, useMemo } from 'react'
import { usePaidLive, usePaidQuery, useRefreshWhile } from '../../../../hooks/usePaidQuery'
import { standingOf, type Standing } from '../../../../lib/cloud/inbox'
import { paidApi, type ApiDelivery, type ApiRequirementSet, type PaidError, type PaidResult } from '../../../../lib/cloud/paid-client'
import { checkKey, type Project } from '../../../../lib/workspace/projects/model'

export interface LinkSettings { wsp?: string; check?: string; check_key?: string; naming?: boolean; note?: string }
export const settingsOf = (s: ApiRequirementSet): LinkSettings => { try { const v = JSON.parse(s.content ?? '') as unknown; return v && typeof v === 'object' ? v as LinkSettings : {} } catch { return {} } }

/** What the link asks for, taken from the project: nobody fills a form. */
export function asksOf(p: Project, note = ''): { name: string; min: number; content: string; ids: { name: string; xml: string } | null } {
  const c = p.check, settings: LinkSettings = { wsp: p.id, naming: false, check_key: checkKey(c), ...(c.kind === 'profile' ? { check: c.id } : {}), ...(note.trim() ? { note: note.trim() } : {}) }
  return { name: p.name.slice(0, 120), min: p.minScore ?? 0, content: JSON.stringify(settings), ids: c.kind === 'ids' ? { name: c.name.slice(0, 255), xml: c.xml } : null }
}
/** With what the project already asks for: one press, and no form. */
export async function createLink(p: Project, set: ApiRequirementSet | null): Promise<PaidResult<unknown>> {
  if (set) return paidApi.makeProjectLink(set.id)
  const a = asksOf(p), made = await paidApi.createRequirementSet(a.name, a.min, a.content, a.ids ?? undefined)
  return made.ok ? paidApi.makeProjectLink(made.value.requirement_set.id) : made
}
/** The project changed what it asks for since. The name alone is not a question for anybody. */
export const behind = (s: ApiRequirementSet, p: Project): boolean => settingsOf(s).check_key !== checkKey(p.check) || s.min_score !== (p.minScore ?? 0)

export interface Arrived { d: ApiDelivery; s: Standing; /** The same file is a version of the project. */ had: boolean }
export interface InboxState {
  /** Off: no account or no server. The page says nothing of it. */
  is: 'off' | 'loading' | 'error' | 'on'
  error: PaidError | null
  set: ApiRequirementSet | null
  arrived: Arrived[]
  /** Came whole and is not in the project. */
  fresh: number
  reload: () => void
}
const NONE = { requirement_sets: [] as ApiRequirementSet[] }, NOTHING = { deliveries: [] as ApiDelivery[] }

export function useInbox(p: Project): InboxState {
  const live = usePaidLive(), sets = usePaidQuery(() => paidApi.requirementSets(), NONE), all = usePaidQuery(() => paidApi.deliveries({ limit: 200 }), NOTHING)
  const set = sets.data.requirement_sets.find((s) => settingsOf(s).wsp === p.id) ?? null
  const arrived = useMemo(() => {
    const had = new Set(p.deliveries.map((d) => d.sha256))
    return all.data.deliveries.filter((d) => set && d.requirement_set_id === set.id).map((d): Arrived => ({ d, s: standingOf({ ...d, person: !!d.review }), had: !!d.file_hash && had.has(d.file_hash) }))
  }, [all.data, set, p.deliveries])
  const { reload: again } = sets, { reload: more } = all, reload = useCallback(() => { again(); more() }, [again, more])
  useRefreshWhile(arrived.some((x) => x.s === 'checking'), more, 5000, 60)
  return {
    is: !live ? 'off' : sets.source === 'live' && all.source === 'live' ? 'on' : sets.source === 'error' || all.source === 'error' ? 'error' : 'loading',
    error: sets.error ?? all.error, set, arrived, fresh: arrived.filter((x) => !x.had && x.d.uploaded && x.s !== 'broken' && x.s !== 'returned').length, reload,
  }
}
