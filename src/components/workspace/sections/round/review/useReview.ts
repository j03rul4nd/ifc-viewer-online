// What there is to decide, always of this moment: another tab, a new version or
// a round made again change it, and it is read again. What is on screen stays
// until the new list is ready.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useLog } from '../../../../../lib/workspace/decide/log'
import { openReview } from '../../../../../lib/workspace/decide/open'
import { lookOver, type Checked, type ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { useRound } from '../../../../../lib/workspace/round/store'
import { useClashRun } from '../clash/session'
import { keepOrder } from './list'

export interface Review { input: ReviewInput; items: ReviewItem[]; checked: Checked; unread: number; /** Since it was opened: added at the end, and not there any more. */ came: number; went: number }
export type ReviewState = { is: 'loading' } | { is: 'none'; why: 'gone' | 'no-round' | 'blocked' } | { is: 'ready'; review: Review }

export function useReview(project: Project | undefined, deliveryId: string, left: boolean): ReviewState {
  const log = useLog(project?.id), issues = useIssues(), round = useRound(deliveryId), { run } = useClashRun(deliveryId)
  const key = `${project?.id ?? ''}|${deliveryId}|${left ? 'left' : ''}`
  const [got, set] = useState<{ key: string; state: ReviewState }>({ key: '', state: { is: 'loading' } }), turn = useRef(0), order = useRef<{ key: string; ids: string[] } | null>(null)
  // Reading them for the review gives a new list with the same in it: what counts is what they say, or it would read for ever.
  const said = useMemo(() => (issues ? issues.flatMap((x) => (x.projectId === project?.id ? [`${x.guid}${x.updated}${x.status}${x.said?.length ?? 0}`] : [])).join() : null), [issues, project?.id])
  const known = log !== 'loading' && round !== 'loading' && said !== null
  useEffect(() => {
    if (!project) { set({ key, state: { is: 'none', why: 'gone' } }); return }
    if (!known) return
    const mine = ++turn.current
    void openReview(project.id, deliveryId).catch(() => ({ ok: false as const, why: 'blocked' as const })).then((o) => {
      if (mine !== turn.current) return
      if (!o.ok) { set({ key, state: { is: 'none', why: o.why } }); return }
      const input = { ...o.input, left }, { items: found, checked } = lookOver(input), { items, came, went } = keepOrder(order.current?.key === key ? order.current.ids : null, found)
      order.current = { key, ids: items.map((x) => x.id) }
      set((s) => {
        const before = s.key === key && s.state.is === 'ready' ? s.state.review : null
        return { key, state: { is: 'ready', review: { input, items, checked, unread: o.unread, came: (before?.came ?? 0) + came, went: (before?.went ?? 0) + went } } }
      })
    })
    // `run`: a search that ends while this is open.
  }, [project, deliveryId, left, key, known, log, said, round, run])
  useEffect(() => () => { turn.current++ }, [])
  return useMemo(() => (got.key === key ? got.state : { is: 'loading' }), [got, key])
}
