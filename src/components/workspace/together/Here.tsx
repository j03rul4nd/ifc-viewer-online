// Who else is here, now: their initials at the top of the page and on the row
// that they have open. Pressing them goes where they are. Nothing of it is kept.

import { createContext, useContext, useEffect, useRef } from 'react'
import { beAt, markDone, memberOf, nameOf, serverNow, togetherNow, useTogether } from '../../../lib/workspace/live/together'
import { paidApi } from '../../../lib/cloud/paid-client'
import { seenBy } from '../../../lib/workspace/live/seen'
import type { Place } from '../../../lib/workspace/live/socket'
import { LINK_KINDS, type LinkKind, type Thing } from '../../../lib/workspace/links/link'
import { awayNow, useAway } from '../../../lib/workspace/live/reach'
import { sharingNow, useSharing } from '../../../lib/workspace/share/live'
import Face, { firstName } from './Face'
import { useWaiting } from './Away'
import { useG, type Gt } from './strings'
import { openThing } from './usePassed'
import { openWorkspace } from '../sections/MyChecklist'
import { daysPath } from '../sections/site/path'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]', SEEN_MS = 1500
/** What is open over a page is where one is; closing it, the page is again. */
let open: Array<{ place: Place }> = []
const say = (): void => beAt(document.visibilityState === 'visible' ? open[open.length - 1]?.place ?? null : null)

/** Of what the company can open: of the rest, nobody is told. */
export function useBeing(of: Thing, off = false): void {
  const { project, kind, id = '' } = of, { mine, list } = useSharing(), ours = !!project && (!!mine[project] || !!list?.some((p) => p.id === project)), { on } = useTogether()
  useEffect(() => {
    if (!on || !ours || off) return
    const me = { place: { project, kind, id } }; open = [...open, me]; say()
    document.addEventListener('visibilitychange', say)
    return () => { open = open.filter((x) => x !== me); document.removeEventListener('visibilitychange', say); say() }
  }, [on, ours, off, project, kind, id])
  // From when it is open here: what comes later has not been read by having the page there.
  // Seen: what only said "look at this" does not wait any more. What came with files stays until something is done with it.
  const { waits } = useTogether(), since = useRef(''), said = waits.filter((n) => seenBy(n, { project, kind, id }, since.current)).map((n) => n.id).join()
  useEffect(() => { since.current = new Date(serverNow()).toISOString() }, [on, project, kind, id])
  useEffect(() => {
    if (!said || off || (!id && kind !== 'project')) return
    const t = setInterval(() => { if (document.visibilityState !== 'visible') return; clearInterval(t); const l = said.split(','); for (const n of togetherNow().waits) if (n.passed && l.includes(n.id)) void paidApi.passOpen(n.passed.id); void markDone(l, true) }, SEEN_MS)
    return () => clearInterval(t)
  }, [said, off, id, kind])
}

/** At the top of a page: of a project, everybody who is somewhere in it. */
export default function Here({ of }: { of: Thing }) {
  const g = useG(), { who, people, me } = useTogether(), l = who.filter((w) => w.u !== me && w.at && w.at.project === of.project && (of.kind === 'project' || (w.at.id === (of.id ?? '') && w.at.kind === of.kind)))
  useBeing(of)
  if (!l.length) return null
  return (
    <span data-testid="here" className="mr-1 inline-flex items-center gap-0.5">{l.slice(0, 5).map((w) => {
      const name = firstName(nameOf(w.u, people)) || g('Somebody'), same = w.at!.kind === of.kind && w.at!.id === (of.id ?? ''), says = same ? g('{{who}} is here too', { who: name }) : g('Go where {{who}} is', { who: name })
      return same ? <span key={w.u} role="img" aria-label={says} title={says} className="grid h-[34px] w-[34px] place-items-center"><Face name={nameOf(w.u, people)} size={28} on /></span>
        : <button key={w.u} type="button" aria-label={says} title={says} onClick={() => { const at = w.at!; if ((at.kind as string) === 'days') openWorkspace(daysPath(at.project, '', at.id)); else if (LINK_KINDS.includes(at.kind as LinkKind)) openThing({ kind: at.kind as LinkKind, project: at.project, ...(at.id ? { id: at.id } : {}) }) }} className={`grid h-[44px] w-[40px] sm:h-[34px] sm:w-[34px] place-items-center rounded-full hover:bg-[var(--surface-2)] ${ring}`}><Face name={nameOf(w.u, people)} size={28} on /></button>
    })}{l.length > 5 && <span className="text-[13px] text-[var(--text-dim)]">+{l.length - 5}</span>}</span>
  )
}

/** On its row. */
export function RowHere({ id }: { id: string }) {
  const g = useG(), { who, people, me } = useTogether(), l = who.filter((w) => w.u !== me && w.at?.id === id)
  return l.length ? <span data-testid="row-here" className="inline-flex shrink-0 -space-x-1.5 pl-1">{l.slice(0, 2).map((w) => { const t = g('{{who}} has it open', { who: firstName(nameOf(w.u, people)) || g('Somebody') }); return <span key={w.u} role="img" aria-label={t} title={t}><Face name={nameOf(w.u, people)} size={24} on /></span> })}</span> : null
}
/** Given to somebody of the company who cannot have it: why, in words. Null: they have it, or it is on its way. */
export function reachText(g: Gt, project: string, who: readonly string[], waits = false): { text: string; /** Choosing a project is what is missing. */ choose: boolean } | null {
  const { on, people } = togetherNow(), { mine, list } = sharingNow(), away = awayNow(), w = who.find((x) => memberOf(x, people)), v = { who: firstName(w ?? '') }
  if (!on || !w || !list) return null
  if (!project) return { text: g('Only on this computer: {{who}} does not see it.', v), choose: true }
  if (!mine[project] && !list.some((p) => p.id === project)) return { text: g('{{who}} does not see it yet: this project is not shared with your company.', v), choose: false }
  return away && waits ? { text: away.why === 'net' ? g('{{who}} will get it when there is connection.', v) : g('{{who}} will get it when our server answers.', v), choose: false } : null
}
export function NotThere({ project, who, thing }: { project: string; who: readonly string[]; thing?: string | null }) {
  const g = useG(), waits = useWaiting(); useTogether(); useSharing(); useAway()
  const r = reachText(g, project, who, waits.some((x) => x.thing === thing))
  return r ? <p data-testid="not-there" className="mt-3 text-[13px] text-[var(--text-dim)]">{r.text}</p> : null
}
/** On its row, while it has not gone. */
export function RowWaits({ id }: { id: string }) {
  const g = useG(), waits = useContext(Waits)
  return waits.has(id) ? <span data-testid="row-waits" className="shrink-0 text-[12px] text-[var(--text-dim)]">{g('Not sent yet')}</span> : null
}
/** By `i|guid` or `t|when it was written`: asked once for a whole list. */
export const Waits = createContext<ReadonlySet<string>>(new Set())
/** Under a conversation. */
export function Writing({ id }: { id: string }) {
  const g = useG(), { who, people, me } = useTogether(), w = who.find((x) => x.u !== me && x.w && x.at?.id === id)
  return <p role="status" className="mt-2 min-h-[18px] text-[13px] text-[var(--text-dim)]">{w ? g('{{who}} is writing…', { who: firstName(nameOf(w.u, people)) || g('Somebody') }) : ''}</p>
}
