// When the company cannot be reached: one quiet line under the bar at the top,
// the same on every page. What is of the company stays on the screen; this says
// why it does not move, since when, and what waits here to go.

import { useEffect, useMemo, useState } from 'react'
import { useAway } from '../../../lib/workspace/live/reach'
import { talkIn } from '../../../lib/workspace/live/talk'
import { useTogether } from '../../../lib/workspace/live/together'
import { allIssues } from '../../../lib/workspace/issues/store'
import { loadLog, loadPerson } from '../../../lib/workspace/projects/gate'
import { loadProjects } from '../../../lib/workspace/projects/store'
import { useSharing, type Sharing } from '../../../lib/workspace/share/live'
import { waitingOf, type Waiting } from '../../../lib/workspace/share/waits'
import { loadWork, WORK_EVENT } from '../../../lib/workspace/work/store'
import { wsLocale } from '../i18n'
import { useG } from './strings'

const SHOWN = 2, LOOK_MS = 4000
async function waitingNow(mine: Sharing['mine']): Promise<Waiting[]> {
  const issues = await allIssues(), work = loadWork() ?? [], me = loadPerson()
  const l = await Promise.all(Object.values(mine).map(async (s) => waitingOf(s, issues, work, me, { said: await talkIn(s.id), title: loadProjects().find((p) => p.id === s.id)?.name ?? '' }, loadLog()) ?? []))
  return l.flat()
}
/** Only looked at while there is nobody to send it to. */
export function useWaiting(): readonly Waiting[] {
  const away = useAway(), { mine } = useSharing(), [l, setL] = useState<readonly Waiting[]>([]), on = !!away
  useEffect(() => {
    if (!on) { setL([]); return }
    let live = true; const look = (): void => { void waitingNow(mine).then((x) => { if (live) setL(x) }, () => undefined) }
    look(); const every = setInterval(look, LOOK_MS); addEventListener(WORK_EVENT, look)
    return () => { live = false; clearInterval(every); removeEventListener(WORK_EVENT, look) }
  }, [on, mine])
  return l
}
/** On the rows: what waits for the net, and what was noted here by somebody who may not change that project any more. */
export function useNotOut(): ReadonlySet<string> { const waits = useWaiting(), { mine } = useSharing(); return useMemo(() => notOut(waits, mine), [waits, mine]) }
export const notOut = (waits: readonly Waiting[], mine: Sharing['mine']): ReadonlySet<string> => new Set([...waits.map((x) => x.thing), ...Object.values(mine).flatMap((s) => (s.held ?? []).map((x) => x.thing))])
const ISSUE = /^[tip]\|/
export default function Away() {
  const g = useG(), away = useAway(), { on } = useTogether(), { mine } = useSharing(), waits = useWaiting()
  // Whoever works alone has nothing to wait for.
  if (!away || (!on && !Object.keys(mine).length)) return null
  const since = new Date(away.since), today = since.toDateString() === new Date().toDateString(), time = new Intl.DateTimeFormat(wsLocale(), { ...(today ? {} : { day: 'numeric', month: 'short' }), hour: '2-digit', minute: '2-digit' }).format(since)
  const named = waits.filter((w) => ISSUE.test(w.thing) && w.title), names = `${named.slice(0, SHOWN).map((w) => (w.gone ? g('“{{what}}”, deleted', { what: w.title }) : `“${w.title}”`)).join(' · ')}${named.length > SHOWN ? ` +${named.length - SHOWN}` : ''}`
  return (
    <p role="status" data-testid="away" data-why={away.why} className="border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6 py-2 text-[13px] leading-snug text-[var(--text-dim)] [overflow-wrap:anywhere]">
      {away.why === 'net' ? g('No connection since {{time}}. What you do stays on this computer and goes to your company by itself when it comes back.', { time }) : g('Our server has not answered since {{time}}. What you do stays on this computer and goes to your company by itself when it answers.', { time })}
      {named.length > 0 && <> {g('Waiting to go: {{names}}.', { names })}</>}
    </p>
  )
}
