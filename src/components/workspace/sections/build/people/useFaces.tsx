// The colleagues who have the same bar open, each on their day. Only which day:
// nothing of what they see goes through here, and nothing of it is kept.

import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { nameOf, useTogether } from '../../../../../lib/workspace/live/together'
import type { LinkKind } from '../../../../../lib/workspace/links/link'
import { initials } from '../../../work/roster'
import { firstName } from '../../../together/Face'
import { useBeing } from '../../../together/Here'
import type { Here, Theirs } from '../lanes'
import { ring } from './Rows'
import { useP } from './strings'

/** Not a thing with a link: a place where one is. */
const DAYS = 'days' as LinkKind, SLOW = 600
/** The day that is told: it does not go out with each step of a finger, and it does go out while the bar runs. */
function useSlow(day: string): string {
  const [v, set] = useState(day), last = useRef(0)
  useEffect(() => { if (day === v) return; const id = setTimeout(() => { last.current = Date.now(); set(day) }, Math.max(SLOW, last.current + 2 * SLOW - Date.now())); return () => clearTimeout(id) }, [day]) // eslint-disable-line react-hooks/exhaustive-deps
  return v
}
export function useFaces(here: Here): Pick<Theirs, 'faces' | 'told'> {
  const { t } = useP(), { who, people, me } = useTogether(), { projectId, day, go } = here, slow = useSlow(day)
  useBeing({ project: projectId, kind: DAYS, id: slow }, !slow)
  const [near, setNear] = useState<{ u: string; follow: boolean } | null>(null), put = useRef(''), { first, last } = here, inside = (d: string): string => (d < first ? first : d > last ? last : d)
  const l = useMemo(() => who.flatMap((w) => (w.u !== me && w.at?.project === projectId && w.at.kind === DAYS && w.at.id ? [{ u: w.u, day: w.at.id, name: nameOf(w.u, people) }] : [])), [who, people, me, projectId])
  const theirs = l.find((x) => x.u === near?.u), at = theirs?.day
  const step = useRef(go); step.current = go
  // Following ends with one's own hand on the bar.
  useEffect(() => { if (!near?.follow || !at) return; put.current = inside(at); step.current(put.current) }, [near?.follow, near?.u, at]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (near && day !== put.current) setNear(null) }, [day]) // eslint-disable-line react-hooks/exhaustive-deps -- only when the day changes here
  const name = theirs ? firstName(theirs.name) || t('Somebody') : ''
  return {
    faces: l.slice(0, 12).map((x) => ({ id: x.u, day: x.day, name: x.name || t('Somebody'), initials: initials(x.name || '?'), onPress: () => { put.current = inside(x.day); go(put.current); setNear({ u: x.u, follow: false }) } })),
    told: near && theirs ? <span role="status" data-testid="follow" className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[var(--soft)] pl-3 pr-1 text-[13px]">
      {near.follow ? t('Following {{name}}', { name }) : <button type="button" onClick={() => setNear({ ...near, follow: true })} className={`min-h-[44px] sm:min-h-[28px] font-medium text-[var(--accent-text)] rounded-[6px] hover:underline ${ring}`}>{t('Follow {{name}}', { name })}</button>}
      <button type="button" aria-label={near.follow ? t('Stop following') : t('Close')} onClick={() => setNear(null)} className={`grid place-items-center w-11 h-11 sm:w-7 sm:h-7 rounded-full text-[var(--text-dim)] ${ring}`}><X aria-hidden size={14} /></button></span> : undefined,
  }
}
