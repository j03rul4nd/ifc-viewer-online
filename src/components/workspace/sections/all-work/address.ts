// What of the list is on the screen, in the address: it can be sent, and the way
// back works. The addresses of before open the same (docs/ONE_WORK_LIST.md).

import { useCallback, useEffect, useState } from 'react'
import { parseQuery } from '../../../../lib/workspace/work/model'
import { fromQuery, ME, NO_FILTER, toQuery, type Filter } from '../../../../lib/workspace/work/work-all'
import { NAV_EVENT, notifyNav } from '../../ui'

export type Tab = 'work' | 'people' | 'projects'
export type View = 'list' | 'board' | 'calendar'
export const VIEWS: readonly View[] = ['list', 'board', 'calendar']
export interface Place {
  tab: Tab
  view: View | null
  filter: Filter
  /** Whether the address says whose: if not, it is worked out from what there is. */
  whose: boolean
  /** Key of what is open. */
  open: string | null
  /** Number of a task of before: /workspace/work/12. */
  n: number | null
  isNew: boolean
  /** Names of issues, or their numbers in an address of before: Today speaks of those and of no other ones. */
  these: string[]
  /** The list in groups of this: `step`, or one of their fields. Without it, by day. */
  by?: string
}

const OURS = ['view', 'mine', 'project', 'who', 'kind', 'state', 'late', 'label', 'find', 'open', 'q', 'these', 'of', 'stand', 'own', 'by']
export function readPlace(pathname: string, search: string): Place {
  const seg = decodeURIComponent(pathname.split('/workspace/work')[1]?.split('/')[1] ?? ''), q = new URLSearchParams(search), view = q.get('view') as View
  const old = q.get('q'), p = old ? parseQuery(old) : null
  const filter = p ? { ...NO_FILTER, find: p.text, label: p.label ?? '', late: p.is === 'late', state: p.is === 'done' ? 'done' as const : p.is ? 'open' as const : 'all' as const, mine: p.assignee === 'me', who: p.assignee === 'none' ? '-' : p.assignee && p.assignee !== 'me' ? p.assignee : '', kind: p.is === 'review' || p.review ? 'delivery' as const : '' as const, project: p.project === 'none' ? '-' : '' } : fromQuery(q)
  return { tab: seg === 'people' || seg === 'projects' ? seg : 'work', view: VIEWS.includes(view) ? view : null, filter, whose: !!p || q.has('mine') || q.has('who'), open: q.get('open'), n: /^\d+$/.test(seg) ? Number(seg) : null, isNew: seg === 'new', ...(q.get('by') ? { by: q.get('by')! } : {}), these: (q.get('these') ?? '').split(',').filter(Boolean) }
}
export function writePlace(p: Partial<Place>, was: Place, search: string): string {
  const next = { ...was, n: null, isNew: false, ...p }, q = new URLSearchParams(search)
  for (const k of OURS) q.delete(k)
  if (next.tab === 'work') {
    if (next.view) q.set('view', next.view)
    for (const [k, v] of Object.entries(toQuery(next.filter))) q.set(k, v)
    // Everybody's, and said: it is not the same as not saying whose.
    if (next.whose && !next.filter.mine) q.set('mine', '0')
    if (next.by) q.set('by', next.by)
    if (next.these.length) q.set('these', next.these.join())
  }
  if (next.open) q.set('open', next.open)
  const s = q.toString()
  return `workspace/work${next.tab === 'work' ? '' : `/${next.tab}`}${s ? `?${s}` : ''}`
}

const here = (): Place => (typeof location === 'undefined' ? readPlace('/workspace/work', '') : readPlace(location.pathname, location.search))
export function usePlace(): [Place, (p: Partial<Place>, step?: boolean) => void] {
  const [at, setAt] = useState(here)
  useEffect(() => {
    // The page is being left: what the address says is of another one.
    const on = (): void => { if (/\/workspace\/work(\/|$)/.test(location.pathname)) setAt(here()) }
    addEventListener('popstate', on); addEventListener(NAV_EVENT, on)
    return () => { removeEventListener('popstate', on); removeEventListener(NAV_EVENT, on) }
  }, [])
  /** `step`: the way back stops here. */
  const go = useCallback((p: Partial<Place>, step = false): void => {
    const url = `${import.meta.env.BASE_URL ?? '/'}${writePlace(p, here(), location.search)}`
    history[step ? 'pushState' : 'replaceState'](null, '', url)
    setAt(here()); notifyNav()
  }, [])
  return [at, go]
}
/** The list of issues is this one: what its address asked for, asked here. `open`: the key of the one that was being looked at. */
export function workOfIssues(search: string, open?: string): string {
  const q = new URLSearchParams(search), tab = q.get('tab'), at = readPlace('/workspace/work', '')
  return writePlace({ open: open ?? null, whose: true, these: readPlace('', search).these, filter: { ...NO_FILTER, kind: 'problem', project: q.get('project') ?? '', mine: tab === 'mine', late: tab === 'overdue', state: tab === 'done' ? 'done' : 'open' } }, at, '').replace(/^workspace\//, '')
}
/** For links from other pages. */
export const workPath = (o: { open?: string; filter?: Partial<Filter>; tab?: Tab; all?: boolean } = {}): string => writePlace({ tab: o.tab ?? 'work', open: o.open ?? null, filter: { ...NO_FILTER, ...o.filter }, whose: !!o.all || !!o.filter }, readPlace('/workspace/work', ''), '').replace(/^workspace\//, '')
export { ME }
