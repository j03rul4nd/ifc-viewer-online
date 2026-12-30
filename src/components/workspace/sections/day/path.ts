import { useEffect, useState } from 'react'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { isDay } from '../../../../lib/evidence/sets'

/** One day of a project. For openWorkspace. Without a day, the last one with something. */
export const dayPath = (projectId: string, on?: string): string => `projects/${projectId}/day${on ? `?on=${on}` : ''}`
export const isDayPath = (pathname: string): boolean => /\/workspace\/projects\/[^/]+\/day\/?$/.test(pathname) && isSiteOn()

/** The day of the address. Null: it says none, or one that is not in the calendar. */
export function dayAsked(search = location.search): string | null {
  const on = new URLSearchParams(search).get('on')
  return isDay(on) && !Number.isNaN(Date.parse(`${on}T00:00:00Z`)) && new Date(`${on}T00:00:00Z`).toISOString().slice(0, 10) === on ? on : null
}
export function useDayAsked(): string | null {
  const [on, set] = useState(() => dayAsked())
  useEffect(() => { const read = (): void => set(dayAsked()); addEventListener('popstate', read); return () => removeEventListener('popstate', read) }, [])
  return on
}
