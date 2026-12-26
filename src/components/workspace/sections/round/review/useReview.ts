// What there is to decide, always of this moment: another tab, a new version or
// a round made again change it, and it is read again. What is on screen stays
// until the new list is ready.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useLog } from '../../../../../lib/workspace/decide/log'
import { openReview } from '../../../../../lib/workspace/decide/open'
import { lookOver, type Checked, type Held, type ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { useRound } from '../../../../../lib/workspace/round/store'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { useClashRun, useClashesFound } from '../clash/session'
import { keepOrder } from './list'
import { placeOf } from './place'

export interface Review { /** The search it was read with. */ run: ClashRun | null | undefined; input: ReviewInput; items: ReviewItem[]; checked: Checked; /** Everything that somebody settled and counts here, whatever version it was said in. */ held: Held[]; unread: number; /** Since it was opened: added at the end, and not there any more. */ came: number; went: number }
export type ReviewState = { is: 'loading' } | { is: 'none'; why: 'gone' | 'no-round' | 'blocked' } | { is: 'ready'; review: Review }

export function useReview(project: Project | undefined, deliveryId: string): ReviewState {
  const log = useLog(project?.id), issues = useIssues(), found = useClashesFound(), round = useRound(deliveryId), { run, placed } = useClashRun(project, deliveryId)
  const key = `${project?.id ?? ''}|${deliveryId}`
  const [got, set] = useState<{ key: string; state: ReviewState }>({ key: '', state: { is: 'loading' } }), turn = useRef(0), order = useRef<{ key: string; ids: string[] } | null>(null)
  const known = log !== 'loading' && round !== 'loading' && issues !== null
  useEffect(() => {
    if (!project) { set({ key, state: { is: 'none', why: 'gone' } }); return }
    if (!known) return
    const mine = ++turn.current
    void openReview(project.id, deliveryId).catch(() => ({ ok: false as const, why: 'blocked' as const })).then((o) => {
      if (mine !== turn.current) return
      if (!o.ok) { set({ key, state: { is: 'none', why: o.why } }); return }
      const input = o.input, { items: found, checked, held } = lookOver(input), { items, came, went } = keepOrder(order.current?.key === key ? order.current.ids : null, found, placeOf(deliveryId))
      order.current = { key, ids: items.map((x) => x.id) }
      set((s) => {
        const before = s.key === key && s.state.is === 'ready' ? s.state.review : null
        return { key, state: { is: 'ready', review: { run, input, items, checked, held, unread: o.unread, came: (before?.came ?? 0) + came, went: (before?.went ?? 0) + went } } }
      })
    })
    // `run`, `found`: a search that ends while this is open, also one asked for from another discipline. `placed`: a model that is put in its place, or taken out of it.
  }, [project, deliveryId, key, known, log, issues, round, run, placed, found])
  useEffect(() => () => { turn.current++ }, [])
  return useMemo(() => (got.key === key ? got.state : { is: 'loading' }), [got, key])
}
