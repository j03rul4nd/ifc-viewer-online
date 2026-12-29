// A figure is of what is on this computer. What the company shares and is not
// here is said beside it, with one press to bring it; and what only this person
// has, where the figures are of everybody.

import { usePaidLive } from '../../../hooks/usePaidQuery'
import type { Project } from '../../../lib/workspace/projects/model'
import { useProjects } from '../../../lib/workspace/projects/store'
import { bringNow, useSharing } from '../../../lib/workspace/share/live'
import type { ApiShared } from '../../../lib/cloud/paid-client'
import type { ApiNotice } from '../../../lib/cloud/together-api'
import { useTogether } from '../../../lib/workspace/live/together'
import { wsLocale } from '../i18n'
import { and } from '../../../lib/workspace/round-send/strings'
import { fmtInt } from '../ui'
import { small } from './bits'
import { useBring } from './bring'
import { useG } from './strings'

const SHOWN = 3
export const said = (l: readonly string[]): string => and([...l.slice(0, SHOWN), ...(l.length > SHOWN ? [`+${fmtInt(l.length - SHOWN)}`] : [])], wsLocale())
/** Shared by the company and not in this browser. */
export function useNotHere(): ApiShared[] {
  const live = usePaidLive(), { list } = useSharing(), here = new Set(useProjects().map((p) => p.id))
  return live ? (list ?? []).filter((p) => !here.has(p.id)) : []
}
/** What somebody gave to this person in a project that is not here: how many things, and in which projects. */
export function toBring(waits: readonly ApiNotice[], away: ReadonlySet<string>): { n: number; projects: string[] } {
  const l = waits.filter((x) => x.kind === 'given' && !!x.thing && away.has(x.project)); return { n: new Set(l.map((x) => `${x.thing!.kind}|${x.thing!.id ?? ''}|${x.project}`)).size, projects: [...new Set(l.map((x) => x.project))] }
}
/**
 * Beside "Mine": what is not in that figure and is of this person. It is brought with a press and not by itself: a
 * project comes with its files, and nobody knows what they weigh until they are asked for.
 */
export function ToBring() {
  const g = useG(), away = useNotHere(), { waits } = useTogether(), { busy, bad, bring } = useBring(), { n, projects } = toBring(waits, new Set(away.map((p) => p.id)))
  if (!n) return null
  return <><button type="button" data-testid="to-bring" disabled={busy} title={said(away.filter((p) => projects.includes(p.id)).map((p) => p.name))} onClick={() => void bring(projects.map((p) => () => bringNow(p)))} className={`${small} !text-[var(--accent-text)] font-medium`}>{busy ? `${g('Bringing it')}…` : g('{{n}} to bring', { n: fmtInt(n) })}</button>{bad && <span role="alert" className="text-[13px] text-[var(--danger)]">{g('It could not be brought. Try again.')}</span>}</>
}
export default function NotHere({ project = '', className = '' }: { /** Only one is being looked at: the others are not missed. */ project?: string; className?: string }) {
  const g = useG(), away = useNotHere(), { how } = useSharing(), { busy, bad, bring } = useBring()
  if (!away.length || project) return null
  const names = said(away.map((p) => p.name)), pct = Math.max(0, ...away.map((p) => (how[p.id]?.now === 'working' ? how[p.id].pct : 0)))
  return (
    <p data-testid="not-here" className={`flex flex-wrap items-center gap-x-2 text-[13px] text-[var(--text-dim)] ${className}`}>
      <span className="[overflow-wrap:anywhere]">{away.length === 1 ? g('Not counted here: {{names}}. Your company shares it and it is not on this computer.', { names }) : g('Not counted here: {{names}}. Your company shares them and they are not on this computer.', { names })}</span>
      <button type="button" disabled={busy} onClick={() => void bring(away.map((p) => () => bringNow(p.id)))} className={`${small} !text-[var(--accent-text)] font-medium`}>{busy ? `${g('Bringing it')}${pct ? ` ${pct} %` : '…'}` : away.length === 1 ? g('Bring it') : g('Bring them')}</button>
      {bad && <span role="alert" className="text-[var(--danger)]">{g('It could not be brought. Try again.')}</span>}
    </p>
  )
}
/** Beside the figures of the others: what is counted here and they cannot see. `loose`: something without a project is counted too. */
export function OnlyHere({ projects, loose, className = '' }: { projects: readonly Project[]; loose: boolean; className?: string }) {
  const g = useG(), { on } = useTogether(), { list, mine } = useSharing()
  if (!on || !list) return null
  const own = projects.filter((p) => !p.example && !mine[p.id] && !list.some((x) => x.id === p.id)).map((p) => p.name), l = [...own, ...(loose ? [g('what has no project')] : [])]
  return l.length ? <p data-testid="only-here" className={`text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere] ${className}`}>{g('It counts what is on this computer. Your colleagues do not see {{names}}, so their figures may be others.', { names: said(l) })}</p> : null
}
