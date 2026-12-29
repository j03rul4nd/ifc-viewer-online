// The daily, for the screen of a room: first everything together, then one
// person or one project at a time with the arrows, and at the end the summary to
// paste in the chat of the team (docs/LINKS.md, M1–M8). What is decided is
// written there and then, in the same list as always.

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import { draftsOf } from '../../../lib/workspace/keep/draft'
import { noted, written, type Decided } from '../../../lib/workspace/meeting/decided'
import { begun, GOING_KEY, goingOn, isStale, keepGoing, likeBy, likedBy, pastOf, takeUp, type Going } from '../../../lib/workspace/meeting/past'
import { sinceOf, turns, whole, type By } from '../../../lib/workspace/meeting/meeting'
import { localDay } from '../../../lib/workspace/work/model'
import { isBare, NONE } from '../../../lib/workspace/work/work-all'
import WhatItDoes from '../../covers/WhatItDoes'
import { dueText } from '../dates'
import HelpButton from '../help/HelpButton'
import CopyLink from '../links/CopyLink'
import { useTx, wsLocale } from '../i18n'
import { page } from '../page'
import { openWorkspace, replaceWorkspace } from '../sections/MyChecklist'
import { Undo } from '../sections/all-work/AllWork'
import { useAll, type All } from '../sections/all-work/data'
import { useStill } from '../sections/all-work/still'
import { useA } from '../sections/all-work/strings'
import { useJ } from '../sections/projects/strings'
import { Empty, Primary, Quiet, Skeleton } from '../ui'
import { setOwnPeople } from '../work/roster'
import Ending from './Ending'
import { useM } from './strings'
import { meetingPath } from './path'
import TurnView from './Turn'
import { Named } from './Named'
import { TOUCH_MS, useTouch } from './useTouch'

const Sheet = page(() => import('../sections/all-work/Sheet'))
const ALL = '*', END = '.', ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const icon = `grid place-items-center w-[44px] h-[44px] rounded-[10px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-30 ${ring}`
const Decide = page(() => import('./Decide'))
const asked = (): string => new URLSearchParams(location.search).get('project') ?? ''

type Way = 'daily' | 'points'
/** Of one project there are two meetings: how everybody is, and what has to be decided. The one of everything is only the first. */
export default function MeetingPage() {
  const m = useM(), [scope] = useState(asked), [way, setWay] = useState<Way>(() => (scope && new URLSearchParams(location.search).get('by') === 'points' ? 'points' : 'daily'))
  const pick = (w: Way): void => { setWay(w); replaceWorkspace(meetingPath(scope, w === 'points')) }
  const tabs = scope ? <Two label={m('Meeting')} of={[['daily', m('How we are')], ['points', m('What to decide')]]} on={way} onPick={pick} /> : null
  return way === 'points' ? <Points scope={scope} tabs={tabs} /> : <Daily tabs={tabs} />
}
function Points({ scope, tabs }: { scope: string; tabs: ReactNode }) {
  const tx = useTx(), j = useJ(), all = useAll({ project: scope }); setOwnPeople(tx('Me'), j('The user'))
  const project = all.projects.find((p) => p.id === scope)
  return !project ? all.ready ? <Gone /> : <Skeleton rows={5} /> : <Suspense fallback={<Skeleton rows={5} />}><Decide all={all} project={project} tabs={tabs} clock={(start, last) => <Clock start={start} last={last} />} /></Suspense>
}
function Gone() { const m = useM(), tx = useTx(); return <div className="mt-10 max-w-[52ch]"><h1 className="text-[28px] font-semibold">{m('This project is not in this browser')}</h1><div className="mt-5"><Quiet className="!h-[44px]" onClick={() => openWorkspace('projects')}>{tx('Projects')}</Quiet></div></div> }
function Two<T extends string>({ label, of, on, onPick }: { label: string; of: ReadonlyArray<readonly [T, string]>; on: T; onPick: (x: T) => void }) {
  return <span role="group" aria-label={label} className="inline-flex max-sm:order-last max-sm:w-full rounded-[10px] border border-[var(--border)] overflow-hidden">
    {of.map(([b, t]) => <button key={b} type="button" aria-pressed={on === b} onClick={() => onPick(b)} className={`max-sm:flex-1 h-[44px] sm:h-[36px] px-3 whitespace-nowrap ${ring} focus-visible:-outline-offset-2 ${on === b ? 'bg-[var(--surface-2)] text-[var(--text)] font-medium' : 'hover:text-[var(--text)]'}`}>{t}</button>)}</span>
}

function Daily({ tabs }: { tabs: ReactNode }) {
  const tx = useTx(), j = useJ(), a = useA(), m = useM(); setOwnPeople(tx('Me'), j('The user'))
  const [scope] = useState(asked), { meet, at, setAt, note, close } = useGoing(scope), every = useAll({ project: scope }), project = every.projects.find((p) => p.id === scope), start = meet.start, since = useMemo(() => sinceOf(pastOf(scope), new Date(start)), [scope, start])
  // What is changed here is noted as it was before, and it is changed as always.
  const all: All = { ...every, act: (l, text) => { note((d, t) => noted(d, l, t)); return every.act(l, text) } }, made = (key: string): void => note((d, t) => written(d, key, t))
  const [by, setBy] = useState<By>(() => (scope ? 'people' : likedBy())), [open, setOpen] = useState<string | null>(null), title = useRef<HTMLHeadingElement>(null), moved = useRef(false), now = all.now
  const list = useMemo(() => (scope ? all.entries.filter((e) => e.projectId === scope) : all.entries), [all.entries, scope]), still = useStill(list, all.projects), together = useMemo(() => whole(list, since.at, all.today, still), [list, since.at, all.today, still])
  // Whoever has had a turn keeps it, though the last thing they had is somebody else's now.
  const seen = useRef<{ by: By; ids: Set<string> }>({ by, ids: new Set() }); if (seen.current.by !== by) seen.current = { by, ids: new Set() }
  // And whoever has something half written in theirs, or it would not be seen again.
  const half = `meeting:${scope}:`, halves = useMemo(() => draftsOf(`${half}${by}:`), [half, by])
  const name = all.name, l = useMemo(() => { for (const id of halves) if (id === NONE || by === 'people' || all.projects.some((p) => p.id === id)) seen.current.ids.add(id); const t = turns(list, { by, since: since.at, today: all.today, name, projects: all.projects, keep: seen.current.ids, still }); if (all.ready) t.forEach((x) => seen.current.ids.add(x.id)); return t }, [list, by, since.at, all.today, all.projects, all.ready, name, still, halves])
  const steps = useMemo(() => [ALL, ...l.map((t) => t.id), END], [l]), n = Math.max(0, steps.indexOf(at)), turn = l.find((t) => t.id === steps[n])
  const go = useCallback((to: number): void => { const id = steps[Math.max(0, Math.min(steps.length - 1, to))]; moved.current = true; setAt(id); setOpen(null) }, [steps, setAt])
  useEffect(() => { if (moved.current) { title.current?.focus({ preventScroll: true }); title.current?.scrollIntoView?.({ block: 'nearest' }) } }, [at])
  useEffect(() => {
    // The arrows, and what the clicker of a presentation sends.
    const on = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && !(e.target as HTMLElement | null)?.closest?.('input, textarea, select')) { if (now.current?.undo()) e.preventDefault(); return }
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented || (e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"], [role=dialog]') || document.querySelector('[role="dialog"][aria-modal="true"]')) return
      const to = e.key === 'ArrowRight' || e.key === 'PageDown' ? n + 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? n - 1 : null
      if (to !== null) { e.preventDefault(); go(to) }
    }
    addEventListener('keydown', on); return () => removeEventListener('keydown', on)
  }, [n, go, now])
  const leave = (): void => openWorkspace(scope ? `projects/${scope}` : 'work'), pick = (b: By): void => { likeBy(b); setBy(b); setAt(ALL) }
  const called = (id: string): string => (id === NONE ? (by === 'projects' ? m('Without a project') : m('Nobody has this yet')) : by === 'projects' ? all.projects.find((p) => p.id === id)?.name ?? '' : name(id))
  const sheet = open ? all.by.get(open) : undefined, empty = all.ready && !list.some((e) => !isBare(e)), gone = all.ready && !!scope && !project
  const from = since.how === 'meeting' ? m('Since the last meeting, {{day}}', { day: whenText(since.at) }) : m('Since {{day}}: there was no meeting before this one', { day: whenText(since.at) })
  return (
    <div data-testid="meeting" data-at={turn ? 'turn' : steps[n] === END ? 'end' : 'all'} className="min-h-[calc(100dvh-40px)] flex flex-col [--dock:56px]">
      <header className="flex max-sm:flex-wrap items-center gap-2 text-[14px] text-[var(--text-dim)]">
        <button type="button" className={icon} onClick={leave} aria-label={m('Leave the meeting')} title={m('Leave the meeting')}><X size={20} aria-hidden /></button>
        <Named title={!all.ready || empty}>{project?.name ?? m('Meeting')}</Named><HelpButton id="meeting" name={m('Meeting')} />
        <span className="flex-1" />
        {!scope && all.projects.length > 1 && steps[n] === ALL && !empty && <Two label={m('One by one')} of={[['people', m('By person')], ['projects', m('By project')]]} on={by} onPick={pick} />}
        {scope && steps[n] === ALL && !gone && tabs}
        <Clock start={start} last={meet.last} />
        <CopyLink of={{ kind: 'meeting', project: scope }} name={project ? `${m('Meeting')} · ${project.name}` : m('Meeting')} />
      </header>
      {!all.ready ? <div className="mt-10"><Skeleton rows={5} /></div>
        : gone ? <Gone />
        : empty ? <div className="mt-10"><Empty title={m('There is nothing to talk about yet')} body={m('Write down who does what, and here you see each day what was finished and what is stuck.')} picture={<WhatItDoes id="work" />} action={<Primary className="!h-[44px]" onClick={() => openWorkspace('work/new')}>{a('Write the first one')}</Primary>} /></div>
        : <div className={`flex-1 ${sheet ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8' : ''}`}>
          <div key={steps[n]} className="mx-auto w-full max-w-[980px] pt-6 sm:pt-10 pb-28 motion-safe:animate-[ws-meet_200ms_ease-out]">
            <style>{'@keyframes ws-meet{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}'}</style>
            <h1 ref={title} tabIndex={-1} className="text-[32px] sm:text-[46px] leading-[1.08] font-semibold tracking-[-0.025em] text-balance outline-none [overflow-wrap:anywhere]">{turn ? called(turn.id) : steps[n] === END ? m('That is all') : m('How we are')}</h1>
            {steps[n] === ALL && <p className="mt-2 text-[16px] sm:text-[18px] text-[var(--text-dim)]">{from}</p>}
            {steps[n] === END ? <Ending scope={scope} project={project?.name ?? ''} all={all} said={together} decided={meet.decided} since={since} onEnd={close} onLeave={leave} />
              : <TurnView key={steps[n]} said={turn ?? together} all={all} together={!turn} many={by === 'projects' ? 'people' : scope || all.projects.length < 2 ? 'none' : 'projects'} onOpen={setOpen} onMade={made} half={turn ? `${half}${by}:${turn.id}` : half}
                add={turn ? (by === 'projects' ? { projectId: turn.id === NONE ? '' : turn.id } : { projectId: scope, ...(turn.id === NONE ? {} : { who: turn.id }) }) : { projectId: scope }} />}
          </div>
          {sheet && <Suspense fallback={null}><Sheet key={sheet.key} e={sheet} all={all} onClose={() => setOpen(null)} onOpen={setOpen} /></Suspense>}
        </div>}
      {all.ready && !empty && !gone && <nav aria-label={m('Turns')} className="fixed z-[30] inset-x-0 bottom-0 flex items-center justify-center gap-2 px-4 pt-2 pb-[max(10px,env(safe-area-inset-bottom))] bg-[var(--bg)]">
        <button type="button" className={icon} disabled={n === 0} onClick={() => go(n - 1)} aria-label={m('Before')} title={`${m('Before')} (←)`}><ArrowLeft size={22} aria-hidden /></button>
        <span aria-live="polite" className="min-w-0 max-w-[60vw] truncate text-center text-[14px] text-[var(--text-dim)]">{n < steps.length - 1 ? m('Next: {{name}}', { name: steps[n + 1] === END ? m('the end') : called(steps[n + 1]) }) : ''}</span>
        <button type="button" className={icon} disabled={n === steps.length - 1} onClick={() => go(n + 1)} aria-label={m('Next')} title={`${m('Next')} (→)`}><ArrowRight size={22} aria-hidden /></button>
      </nav>}
      <Undo all={all} beside={!!sheet} />
    </div>
  )
}
/** The day here of an instant; of today, with its hour: there may be several meetings in a day. */
const whenText = (iso: string): string => { const d = new Date(iso), day = localDay(d); return [dueText(day), day === localDay(new Date()) && d.toLocaleTimeString(wsLocale(), { hour: 'numeric', minute: '2-digit' })].filter(Boolean).join(' ') }

/** The meeting that is going on, of this browser. Closed, or hours after anybody touched it, the next thing somebody does begins another. */
function useGoing(scope: string): { meet: Going; at: string; setAt: (id: string) => void; note: (f: (l: Decided[], at: string) => Decided[]) => void; close: () => void } {
  const [meet, setMeet] = useState(() => takeUp(scope)), [at, put] = useState(meet.at || ALL), now = useRef({ meet, at, over: false })
  const live = useCallback((f: (g: Going, t: number) => Going = (g) => g): void => {
    // Read again each time: another tab may have decided something in it.
    const t = Date.now(), x = now.current, was = x.over ? null : goingOn(scope, t) ?? x.meet, g = was && !isStale(was, t) ? was : { ...begun(t), decided: was?.decided ?? [] }
    x.meet = f({ ...g, last: t, at: x.at }, t); x.over = false; keepGoing(scope, x.meet, t); setMeet(x.meet)
  }, [scope])
  const setAt = useCallback((id: string): void => { now.current.at = id; put(id); live() }, [live]), close = useCallback((): void => { now.current.over = true }, [])
  const note = useCallback((f: (l: Decided[], at: string) => Decided[]): void => live((g, t) => ({ ...g, decided: f(g.decided, new Date(t).toISOString()) })), [live])
  useEffect(() => { if (!now.current.over) live() }, [live])
  useTouch(useCallback((t: number) => { const x = now.current; if (!x.over && t - x.meet.last >= TOUCH_MS) live() }, [live]))
  useEffect(() => {
    const on = (e: StorageEvent): void => { if (e.key !== GOING_KEY) return; const g = goingOn(scope); if (g) { now.current.meet = g; now.current.over = false; setMeet(g) } else now.current.over = true }
    addEventListener('storage', on); return () => removeEventListener('storage', on)
  }, [scope])
  return { meet, at, setAt, note, close }
}

/** The minutes, and nothing that hurries anybody. With nobody there for hours it is not a meeting, and it says nothing. */
function Clock({ start, last = start }: { start: number; last?: number }) {
  const m = useM(), [now, setNow] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t) }, [])
  const n = Math.max(0, Math.floor((now - start) / 60_000))
  if (isStale({ start, last }, now)) return null
  return <span className="tabular-nums whitespace-nowrap px-1" title={m('How long it has been')}>{m('{{n}} min', { n })}</span>
}
