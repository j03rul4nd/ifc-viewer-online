// Work given to somebody in a building that the company does not have: where it
// was given, on its row and in what is said after, with one press to share it.

import { useSyncExternalStore } from 'react'
import { Lock } from 'lucide-react'
import { shareNow, useSharing } from '../../../lib/workspace/share/live'
import { useAway } from '../../../lib/workspace/live/reach'
import { memberOf, useTogether } from '../../../lib/workspace/live/together'
import { ShareWindow } from '../sections/company/ShareLine'
import { Quiet } from '../ui'
import { useWaiting } from './Away'
import { firstName } from './Face'
import { reachText } from './Here'
import { useG, type Gt } from './strings'

let asked = ''; const hear = new Set<() => void>()
/** What happens with the files is asked, wherever one is. */
export const askShare = (project: string): void => { asked = project; for (const f of hear) f() }
export function ShareAsked() {
  const id = useSyncExternalStore((f) => { hear.add(f); return () => { hear.delete(f) } }, () => asked)
  return id ? <ShareWindow onClose={() => askShare('')} onShare={(files) => { askShare(''); void shareNow(id, files) }} /> : null
}
/** What is said after giving it, and its one press. Null when they have it. */
export function farOf(g: Gt, project: string, who: readonly string[]): { text: string; next?: { text: string; run: () => void } } | null {
  const r = reachText(g, project, who, true); return r ? { text: r.text, ...(r.share ? { next: { text: g('Share it'), run: () => askShare(project) } } : {}) } : null
}
/** Under what was given. */
export function Far({ project, who, className = '' }: { project: string; who: readonly string[]; className?: string }) {
  const g = useG(); useTogether(); useSharing(); const r = reachText(g, project, who); if (!r?.share) return null
  return <div data-testid="not-there" className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--text-dim)] ${className}`}><p className="min-w-0 [overflow-wrap:anywhere]">{r.text}</p><Quiet className="!h-[44px] md:!h-[34px]" onClick={() => askShare(project)}>{g('Share it')}</Quiet></div>
}
/** In the thing itself: why they do not have it. */
export function NotThere({ project, who, thing }: { project: string; who: readonly string[]; thing?: string | null }) {
  const g = useG(), waits = useWaiting(); useTogether(); useSharing(); useAway()
  const r = reachText(g, project, who, waits.some((x) => x.thing === thing))
  return !r ? null : r.share ? <Far project={project} who={who} className="mt-3" /> : <p data-testid="not-there" className="mt-3 text-[13px] text-[var(--text-dim)]">{r.text}</p>
}
/** Of the projects, the ones that the company does not have. */
export function OnlyMine({ project }: { project: { id: string; example?: boolean } }) {
  const g = useG(), { on, people } = useTogether(), { mine, list } = useSharing()
  if (!on || people.length < 2 || !list || project.example || mine[project.id] || list.some((p) => p.id === project.id)) return null
  return <span data-testid="only-mine" className="mt-0.5 flex items-center gap-1 text-[12px] font-normal text-[var(--text-dim)]"><Lock aria-hidden size={12} strokeWidth={1.9} className="shrink-0" />{g('Only you see it')}</span>
}
/** On its row. */
export function RowFar({ project, who }: { project: string; who: readonly string[] }) {
  const g = useG(), { people } = useTogether(); useSharing(); const r = reachText(g, project, who), w = who.find((x) => memberOf(x, people)); if (!r?.share || !w) return null
  return <span data-testid="row-far" title={r.text} className="shrink-0 text-[12px] text-[var(--text-dim)] max-sm:max-w-[84px] max-sm:whitespace-normal text-right">{g('{{who}} does not see it yet', { who: firstName(w) })}</span>
}
