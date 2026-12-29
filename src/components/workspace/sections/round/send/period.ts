import { useEffect, useState } from 'react'
import { isDay } from '../../../../../lib/evidence/sets'
import { localDate } from '../../../../../lib/site/local-date'
import { dayAfter } from '../../../../../lib/workspace/memory/data'

export interface Period { from: string; to: string }
export const lastSeven = (today = localDate()): Period => ({ from: dayAfter(today, -6), to: today })
/** For openWorkspace. Null: how the project is now. */
export const reportPath = (projectId: string, p: Period | null, everything = false): string => `projects/${projectId}?tab=minutes${p ? `&from=${p.from}&to=${p.to}` : everything ? '&paper=all' : ''}`

/** Null: the address says none, or two days that are not in order. */
export function periodAsked(search = location.search): Period | null {
  const q = new URLSearchParams(search), real = (d: string | null): d is string => isDay(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && dayAfter(d, 0) === d, from = q.get('from'), to = q.get('to')
  return real(from) && real(to) && from <= to ? { from, to } : null
}
/** Without days: the page for the client, or everything there is. */
const everythingAsked = (): boolean => new URLSearchParams(location.search).get('paper') === 'all'
export function usePaper(): { period: Period | null; everything: boolean } {
  const [p, set] = useState(() => ({ period: periodAsked(), everything: everythingAsked() }))
  useEffect(() => { const read = (): void => set({ period: periodAsked(), everything: everythingAsked() }); addEventListener('popstate', read); return () => removeEventListener('popstate', read) }, [])
  return p
}
