// The meeting that prepares itself: what has to be decided among several, one
// point at a time with its proof, and at the end what came out of it
// (docs/MEETING_AND_CLIENT.md, A). Nothing is decided here that is not written
// where it always is.

import { useNoSearchHere } from '../together/here-yet'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, X } from 'lucide-react'
import { afterEnd, aged, AGENDA_KEY, endWhole, keep, keptOf, resultsOf, seenWith, type Kept, type Seen } from '../../../lib/workspace/meeting/kept'
import { joined, noted, outcomesOf, written, type Decided } from '../../../lib/workspace/meeting/decided'
import { GOING_KEY, goingOn, isStale } from '../../../lib/workspace/meeting/past'
import { waitOf } from '../../../lib/workspace/meeting/meeting'
import { agendaOf, moved, type Point } from '../../../lib/workspace/meeting/points'
import { saidNow } from '../../../lib/workspace/round-send/talk'
import { NO_PROJECT } from '../../../lib/workspace/work/extra'
import { isLate, isOpen, issueIn, workKeys, type Entry } from '../../../lib/workspace/work/work-all'
import Cover from '../../covers/Cover'
import { dueText } from '../dates'
import HelpButton from '../help/HelpButton'
import { page } from '../page'
import { openWorkspace } from '../sections/MyChecklist'
import { workPath } from '../sections/all-work/address'
import type { All } from '../sections/all-work/data'
import { about, givable, oneOnly } from '../sections/all-work/List'
import { DayPick, Finish, movable, pictureOf, WhoPick } from '../sections/all-work/pick'
import { Undo } from '../sections/all-work/AllWork'
import Quick from '../sections/all-work/Quick'
import { useStill } from '../sections/all-work/still'
import { useA } from '../sections/all-work/strings'
import One from '../sections/round/review/One'
import { saidText } from '../sections/round/send/said'
import { useS } from '../sections/round/send/strings'
import { officialOf } from '../../../lib/workspace/projects/lines'
import { latestIn, streamOf, type Project } from '../../../lib/workspace/projects/model'
import { changeWork } from '../../../lib/workspace/round/questions'
import { OnlyOf } from '../together/may'
import { Primary, Quiet, Skeleton, inputClass } from '../ui'
import Agreed from './Agreed'
import OptionTurn, { endedIn, studiedIn } from './Options'
import { OPTION } from './outcome'
import { useO } from '../sections/round/options/strings'
import { useR } from '../sections/round/strings'
import { useM, type Mt } from './strings'
import { optionText, waitText } from './Turn'
import { draft, keepDraft } from '../../../lib/workspace/keep/draft'
import { TOUCH_MS, useTouch } from './useTouch'
import { useCrossings, type Crossings } from './usePoints'
import { Named } from './Named'
import { clashes, useLooking } from '../sections/round/clash/session'

const Sheet = page(() => import('../sections/all-work/Sheet'))
const END = '.', FIRST = 10, ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const icon = `grid place-items-center w-[44px] h-[44px] shrink-0 rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-30 ${ring}`

export function whyText(m: Mt, p: Point): string {
  switch (p.why) {
    case 'clash': return m('Two disciplines cross, and nobody has it')
    case 'option': return m('Two solutions are being studied')
    case 'not-mine': return m('Whoever had it says it is not theirs')
    case 'asks': return m('Somebody asked, and nobody has answered')
    case 'still': return m('Called done, and the last version still has it')
    case 'back': return m('A delivery that was sent back')
    case 'waits': return m('It waits for somebody else')
    case 'late': return m('Late')
    case 'serious': return m('Serious, and nobody has it')
    case 'added': return m('Added by hand')
  }
}
/** What was agreed in a meeting that is over stays as it was, and what happened since is said below it. The same list when nothing changes. */
export function optionSeen(seen: Seen[], key: string, now: { text: string; mark: string } | null, open: string): Seen[] {
  const s = seen.find((x) => x.key === key); if (!s) return seen
  const { later: _, did: __, mark: ___, ...bare } = s, put = (n: Seen): Seen[] => (n.did === s.did && n.mark === s.mark && n.later === s.later ? seen : seen.map((x) => (x === s ? n : x)))
  if (!s.old || !s.did) return put(now ? { ...bare, did: now.text, mark: now.mark } : bare)
  const later = !s.mark || now?.mark === s.mark ? '' : now?.text ?? open
  return put({ ...bare, did: s.did, ...(s.mark ? { mark: s.mark } : {}), ...(later ? { later } : {}) })
}
/** What is written in the turn of some options came out of them, and their minutes say so. */
function ofOptions(key: string, project: Project, stream: string, label: string): void {
  const d = latestIn(project, stream) ?? project.deliveries.find((x) => officialOf(streamOf(x)) === stream); if (!d) return
  changeWork((l) => { const keys = workKeys(l); return l.map((w) => (keys.get(w.n) === key ? { ...w, links: [...w.links, { type: 'options' as const, id: d.id, parent: project.id, label }] } : w)) })
}
const titleOf = (p: Point): string => ('entry' in p.of ? p.of.entry.title : 'crossing' in p.of ? p.of.crossing.title : 'option' in p.of ? p.of.option.title : p.of.line)

export default function Decide({ all: every, project, tabs, clock }: { all: All; project: Project; /** The two ways of the meeting. */ tabs: ReactNode; clock: (start: number, last?: number) => ReactNode }) {
  const m = useM(), { i18n } = useTranslation(), lang = i18n?.language || 'en', crossings = useCrossings(project, lang), ready = every.ready && crossings.ready
  const [kept, setKept] = useState<Kept>(() => keptOf(project.id)), [bad, setBad] = useState(false), last = useRef(kept)
  // Written at once and not when it is drawn: whoever ends it leaves in the same press, and a tab closed in the middle loses nothing.
  const change = useCallback((f: (k: Kept) => Kept): void => { const k = f(last.current); if (k === last.current) return; last.current = k; setBad(!keep(project.id, k)); setKept(k) }, [project.id])
  // What was decided on the other page of this meeting. And what another tab did in it: ended there, it is over here.
  const [daily, setDaily] = useState(() => goingOn(project.id)?.decided ?? [])
  useEffect(() => { const on = (e: StorageEvent): void => { if (e.key === GOING_KEY) setDaily(goingOn(project.id)?.decided ?? []); if (e.key === AGENDA_KEY) { last.current = keptOf(project.id); setKept(last.current) } }; addEventListener('storage', on); return () => removeEventListener('storage', on) }, [project.id])
  // What is changed here is noted as it was before, and it is changed as always.
  const note = useCallback((f: (l: Decided[], at: string) => Decided[]): void => change((k) => { if (!k.going) return k; const now = Date.now(); return { ...k, going: { ...k.going, last: now, decided: f(k.going.decided ?? [], new Date(now).toISOString()) } } }), [change])
  const all: All = { ...every, act: (l, text) => { note((d, at) => noted(d, l, at)); return every.act(l, text) } }
  useTouch(useCallback((t: number) => change((k) => (!k.going || t - (k.going.last ?? k.going.start) < TOUCH_MS ? k : { ...k, going: { ...k.going, last: t, ...(isStale(k.going, t) ? { start: t, seen: aged(k.going.seen) } : {}) } })), [change]))
  const list = useMemo(() => all.entries.filter((e) => e.projectId === project.id), [all.entries, project.id]), still = useStill(list, all.projects)
  const o = useO(), r = useR(), options = useMemo(() => studiedIn(project, o, r), [project, o, r])
  const agenda = useMemo(() => agendaOf({ entries: list, crossings: crossings.list, options, still, today: all.today, touch: kept.touch }), [list, crossings.list, options, still, all.today, kept.touch]), { points } = agenda, going = kept.going
  // While it goes on, a point that had its turn keeps it, though it is settled now.
  useEffect(() => { if (going && ready) { const seen = seenWith(going.seen, points, titleOf); if (seen.length !== going.seen.length) change((k) => (k.going ? { ...k, going: { ...k.going, seen } } : k)) } }, [going, ready, points, change])
  const found = useMemo(() => new Map(points.map((p) => [p.key, p])), [points]), off = useMemo(() => new Set(kept.touch.off), [kept.touch.off])
  const turns = useMemo(() => (going ? going.seen.filter((s) => !off.has(s.key)).map((s) => s.key) : []), [going, off]), steps = useMemo(() => ['', ...turns, END], [turns]), at = going?.at ?? '', n = Math.max(0, steps.indexOf(at))
  const [open, setOpen] = useState<string | null>(null), title = useRef<HTMLHeadingElement>(null), walked = useRef(false), sheet = open ? all.by.get(open) : undefined
  const go = useCallback((to: number): void => { const id = steps[Math.max(0, Math.min(steps.length - 1, to))]; walked.current = true; setOpen(null); change((k) => (k.going ? { ...k, going: { ...k.going, at: id } } : k)) }, [steps, change])
  const begin = (): void => { const seen = seenWith([], points, titleOf); walked.current = true; change((k) => ({ ...k, going: { start: Date.now(), last: Date.now(), at: seen[0]?.key ?? END, seen } })) }
  useEffect(() => { if (walked.current) { title.current?.focus({ preventScroll: true }); title.current?.scrollIntoView?.({ block: 'nearest' }) } }, [at])
  const now = all.now
  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      const typing = (e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && !typing) { if (now.current?.undo()) e.preventDefault(); return }
      if (!going || typing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented || (e.target as HTMLElement | null)?.closest?.('[role=dialog]') || document.querySelector('[role="dialog"][aria-modal="true"]')) return
      const to = e.key === 'ArrowRight' || e.key === 'PageDown' ? n + 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? n - 1 : null
      if (to !== null) { e.preventDefault(); go(to) }
    }
    addEventListener('keydown', on); return () => removeEventListener('keydown', on)
  }, [n, go, going, now])
  const point = found.get(steps[n]), seen = going?.seen.find((s) => s.key === steps[n]), entry = all.by.get(steps[n]), head = steps[n] === END ? m('What came out of it') : seen ? (point ? titleOf(point) : entry?.title ?? seen.title) : m('What has to be decided')
  const did = (key: string, text: string): void => change((k) => (k.going && (k.going.seen.find((s) => s.key === key)?.did ?? '') !== text ? { ...k, going: { ...k.going, seen: k.going.seen.map((s) => (s.key === key ? (text ? { ...s, did: text } : { key: s.key, title: s.title, ...(s.was ? { was: s.was } : {}) }) : s)) } } : k))
  // Decided on their own page: what came out is of this meeting, though nobody goes back to that point.
  useEffect(() => { if (going && ready) for (const x of going.seen) if (x.key.startsWith(OPTION)) change((k) => { const seen = k.going && optionSeen(k.going.seen, x.key, endedIn(project, x.key.slice(OPTION.length), m, o, r), m('It is being studied again.')); return !seen || seen === k.going!.seen ? k : { ...k, going: { ...k.going!, seen } } }) }, [going, ready, project, m, o, r]) // eslint-disable-line react-hooks/exhaustive-deps
  const leave = (): void => openWorkspace(`projects/${project.id}`), out = useMemo(() => outcomesOf(joined(daily, going?.decided ?? []), all.by, all.name), [daily, going, all.by, all.name])
  // What was written here is not a point that was waiting, though it is one from now on.
  const results = useMemo(() => { const made = new Set(out.flatMap((o) => (o.made ? [o.e.key] : []))); return going ? resultsOf(going.seen.filter((s) => !made.has(s.key)), all.by, points, agenda.off) : { done: [], left: [] } }, [going, out, all.by, points, agenda.off]), besides = useMemo(() => out.filter((o) => o.made || !going?.seen.some((s) => s.key === o.e.key)), [out, going])
  const end = (): void => { change((k) => afterEnd(k, results.done)); endWhole(project.id, results.done) }
  return (
    <div data-testid="decide" data-at={!seen ? (steps[n] === END ? 'end' : 'agenda') : 'point'} className="min-h-[calc(100dvh-40px)] flex flex-col [--dock:56px]">
      <header className="flex max-sm:flex-wrap items-center gap-2 text-[15px] text-[var(--text-dim)]">
        <button type="button" className={icon} onClick={leave} aria-label={m('Leave the meeting')} title={m('Leave the meeting')}><X size={20} aria-hidden /></button>
        <Named title={!ready}>{project.name}</Named><HelpButton id="agenda" name={m('What has to be decided')} />
        <span className="flex-1" />
        {!seen && steps[n] !== END && tabs}{going && clock(going.start, going.last)}
      </header>
      {!ready ? <div className="mt-10"><Skeleton rows={5} /></div> : (
        <div className={`flex-1 ${sheet ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8' : ''}`}>
          <div key={steps[n]} className={`mx-auto w-full pt-6 sm:pt-10 pb-28 ${point && ('crossing' in point.of || 'option' in point.of) ? 'max-w-[1240px]' : 'max-w-[980px]'}`}>
            {seen && <p className="mb-2 text-[15px] sm:text-[15px] text-[var(--text-dim)]">{[m('{{n}} of {{of}}', { n, of: turns.length }), point && whyText(m, point), point && 'entry' in point.of && optionText(r, all, point.of.entry)].filter(Boolean).join(' · ')}</p>}
            <h1 ref={title} tabIndex={-1} className={`${seen ? 'text-[20px] sm:text-[20px]' : 'text-[20px] sm:text-[20px]'} leading-[1.12] font-semibold tracking-[-0.022em] text-balance outline-none [overflow-wrap:anywhere]`}>{head}</h1>
            {bad && <p role="alert" className="mt-3 text-[15px] text-[var(--danger)]">{m('This browser could not write the agenda. If you close the page, its changes are lost.')}</p>}
            {steps[n] === END && going ? <Agreed project={project} all={all} results={results} besides={besides} onEnd={end} onLeave={leave} />
              : seen ? <div className="mt-8"><Turn key={seen.key} point={point} seen={seen} entry={entry} all={all} project={project} onOpen={setOpen} onDid={(t) => did(seen.key, t)} />
                <div className="mt-10 max-w-[640px]"><Quick guest={`meeting:${project.id}:points:${seen.key}`} all={all} seed={{ projectId: project.id }} onMade={(key) => { note((d, at) => written(d, key, at)); if (seen.key.startsWith(OPTION)) ofOptions(key, project, seen.key.slice(OPTION.length), o('See them side by side')) }} /></div></div>
                : <Agenda all={all} project={project} agenda={agenda} crossings={crossings} kept={kept} change={change} going={!!going} onBegin={going ? () => go(1) : begin} />}
          </div>
          {sheet && <Suspense fallback={null}><Sheet key={sheet.key} e={sheet} all={all} onClose={() => setOpen(null)} onOpen={setOpen} /></Suspense>}
        </div>
      )}
      {ready && going && <nav aria-label={m('Turns')} className="fixed z-[30] inset-x-0 bottom-0 flex items-center justify-center gap-2 px-4 pt-2 pb-[max(10px,env(safe-area-inset-bottom))] bg-[var(--bg)]">
        <button type="button" className={icon} disabled={n === 0} onClick={() => go(n - 1)} aria-label={m('Before')} title={`${m('Before')} (←)`}><ArrowLeft size={22} aria-hidden /></button>
        <span aria-live="polite" className="min-w-0 max-w-[60vw] truncate text-center text-[15px] text-[var(--text-dim)]">{n < steps.length - 1 ? m('Next: {{name}}', { name: steps[n + 1] === END ? m('the end') : ((x) => (x ? titleOf(x) : going.seen.find((s) => s.key === steps[n + 1])?.title ?? ''))(found.get(steps[n + 1])) }) : ''}</span>
        <button type="button" className={icon} disabled={n === steps.length - 1} onClick={() => go(n + 1)} aria-label={m('Next')} title={`${m('Next')} (→)`}><ArrowRight size={22} aria-hidden /></button>
      </nav>}
      <Undo all={all} beside={!!sheet} />
    </div>
  )
}

/** What the clashes are worth, when they cannot be trusted to be all. */
const gapText = (m: Mt, c: Crossings): string => (c.unread || c.state === 'unread' ? m('Some decisions cannot be read in this browser, so a clash may be missing.') : c.state === 'never' ? m('Nobody has looked for clashes between these models yet, so there are none here.') : c.state === 'old' ? m('The clashes are of versions that are not the last ones.') : c.state === 'partial' ? m('Not everything could be measured, so a clash may be missing.') : '')

function Agenda({ all, project, agenda, crossings, kept, change, going, onBegin }: { all: All; project: Project; agenda: ReturnType<typeof agendaOf>; crossings: Crossings; kept: Kept; change: (f: (k: Kept) => Kept) => void; going: boolean; onBegin: () => void }) {
  const m = useM(), noSearch = useNoSearchHere(project.id), r = useR(), { points, alone, off } = agenda, [more, setMore] = useState(false), half = `meeting:${project.id}:line`, [text, keepText] = useState(() => draft<string>(half) ?? ''), setText = (s: string): void => { keepText(s); keepDraft(half, s) }, looking = useLooking().has(project.id), gap = looking ? m('Clashes are being looked for. They come here when it ends.') : crossings.state === 'never' && !crossings.unread && noSearch ? noSearch : gapText(m, crossings), say = useRef<HTMLParagraphElement>(null)
  const touch = (t: Partial<Kept['touch']>): void => change((k) => ({ ...k, touch: { ...k.touch, ...t } })), put = (e: FormEvent): void => { e.preventDefault(); const x = text.trim(); if (!x) return; touch({ lines: [...(kept.touch.lines ?? []), { key: `l-${crypto.randomUUID()}`, text: x.slice(0, 300) }] }); setText('') }
  const drop = (p: Point): void => ('line' in p.of ? touch({ lines: (kept.touch.lines ?? []).filter((l) => l.key !== p.key) }) : touch({ off: [...(kept.touch.off ?? []), p.key], added: (kept.touch.added ?? []).filter((k) => k !== p.key) }))
  const shown = more ? points : points.slice(0, FIRST)
  return (
    <div className="mt-3">
      <p className="text-[15px] sm:text-[15px] text-[var(--text-dim)]">{points.length ? m('Made from what is waiting: first what needs several people, then what is late.') : gap ? m('So far, nothing that is known needs several people.') : m('Nothing needs several people today.')}</p>
      {gap && <div role="status" className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px]"><p className="[overflow-wrap:anywhere]">{gap}</p>{!looking && (crossings.state === 'never' || crossings.state === 'old') ? <Quiet className="!h-[44px]" onClick={() => clashes.start(project, project.deliveries[project.deliveries.length - 1].id)}>{m('Look for clashes')}</Quiet> : null}</div>}
      {points.length > 0 && <Primary className="mt-6 !h-[48px] !text-[15px]" onClick={onBegin}>{going ? m('Go on with the meeting') : m('Begin')}</Primary>}
      <ol className="mt-6 divide-y divide-[var(--border)] border-y border-[var(--border)] empty:hidden">
        {shown.map((p, i) => (
          <li key={p.key} data-point={p.key} className="flex items-center gap-2 sm:gap-3 py-2">
            <span className="w-[24px] shrink-0 text-[15px] tabular-nums text-[var(--text-dim)]">{i + 1}</span>
            <span className="min-w-0 flex-1"><span className="block text-[15px] sm:text-[20px] leading-snug [overflow-wrap:anywhere]">{titleOf(p)}</span><span className={`block text-[15px] ${p.late ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{[whyText(m, p), 'entry' in p.of && optionText(r, all, p.of.entry), 'entry' in p.of && p.of.entry.who.map(all.name).join(', '), p.late && 'entry' in p.of && dueText(p.of.entry.due)].filter(Boolean).join(' · ')}</span></span>
            <span className="shrink-0 flex max-sm:flex-col">
              <button type="button" className={`${icon} max-sm:!h-[34px]`} disabled={i === 0} aria-label={m('Move “{{name}}” up', { name: titleOf(p) })} onClick={() => touch({ first: moved(points, p.key, -1) })}><ArrowUp size={18} aria-hidden /></button>
              <button type="button" className={`${icon} max-sm:!h-[34px]`} disabled={i === points.length - 1} aria-label={m('Move “{{name}}” down', { name: titleOf(p) })} onClick={() => touch({ first: moved(points, p.key, 1) })}><ArrowDown size={18} aria-hidden /></button>
            </span>
            <button type="button" className={icon} aria-label={m('Leave “{{name}}” out of this meeting', { name: titleOf(p) })} title={m('Not in this meeting')} onClick={() => { drop(p); say.current?.focus() }}><X size={18} aria-hidden /></button>
          </li>
        ))}
      </ol>
      {!more && points.length > FIRST && <Quiet className="mt-3 !h-[44px] !text-[15px]" onClick={() => setMore(true)}>{m('See {{n}} more', { n: points.length - FIRST })}</Quiet>}
      <form onSubmit={put} className="mt-5 flex max-w-[640px] gap-2"><input value={text} onChange={(e) => setText(e.target.value)} aria-label={m('Something else to talk about')} placeholder={m('Something else to talk about')} className={`${inputClass} flex-1 !h-[44px] !text-[16px]`} /><Quiet type="submit" className="!h-[44px]">{m('Add')}</Quiet></form>
      <p ref={say} tabIndex={-1} className="mt-5 flex flex-wrap items-center gap-x-4 text-[15px] text-[var(--text-dim)] outline-none">
        {alone > 0 && <button type="button" onClick={() => openWorkspace(workPath({ filter: { project: project.id || NO_PROJECT }, all: true }))} className={`min-h-[44px] text-left text-[var(--accent-text)] hover:underline underline-offset-4 rounded-[6px] ${ring}`}>{alone === 1 ? m('One more thing does not need a meeting') : m('{{n}} more things do not need a meeting', { n: alone })}</button>}
        {off.length > 0 && <button type="button" onClick={() => touch({ off: [] })} className={`min-h-[44px] text-left text-[var(--accent-text)] hover:underline underline-offset-4 rounded-[6px] ${ring}`}>{m('Bring back what you left out ({{n}})', { n: off.length })}</button>}
      </p>
      {/* Closed: this page is on the wall of a room. */}
      <details className="mt-6 max-w-[640px]"><summary className={`inline-flex items-center min-h-[44px] cursor-pointer text-[15px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] ${ring}`}>{m('Notes only for you')}</summary>
        <textarea rows={3} aria-label={m('Notes only for you')} value={kept.notes} onChange={(e) => { const notes = e.target.value.slice(0, 5000); change((k) => ({ ...k, notes })) }} className="mt-1 w-full rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] p-3 text-[15px]" /><p className="text-[15px] text-[var(--text-dim)]">{m('They stay in this browser. They are in no summary, and not in the copy of the project.')}</p></details>
    </div>
  )
}

function Turn({ point, seen, entry, all, project, onOpen, onDid }: { point: Point | undefined; seen: { key: string; did?: string }; entry: Entry | undefined; all: All; project: Project; onOpen: (key: string) => void; onDid: (text: string) => void }) {
  const m = useM(), a = useA(), { s } = useS(), [crossing] = useState(() => (point && 'crossing' in point.of ? point.of.crossing : null)), settled = m('This is settled, or the last version does not have it any more.')
  if (seen.key.startsWith('x:')) return crossing ? <One project={project} deliveryId={crossing.deliveryId} id={crossing.key} none={settled} onDone={onDid} /> : <p className="text-[20px]">{seen.did || settled}</p>
  if (seen.key.startsWith(OPTION)) return <OptionTurn project={project} stream={seen.key.slice(OPTION.length)} none={settled} />
  if (seen.key.startsWith('l-')) return <label className="block max-w-[640px]"><span className="text-[15px] text-[var(--text-dim)]">{m('What was agreed')}</span><textarea rows={3} value={seen.did ?? ''} onChange={(e) => onDid(e.target.value.slice(0, 1000))} className="mt-2 w-full rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] p-3 text-[15px]" /><span className="block text-[15px] text-[var(--text-dim)]">{m('Left empty, it goes to the next meeting.')}</span></label>
  if (!entry) return <p className="text-[20px] text-[var(--text-dim)]">{settled}</p>
  const issue = issueIn(entry), said = issue && saidNow(issue), wait = waitOf(entry, all.by), of = pictureOf(entry, all.projects), late = isLate(entry, all.today), back = !isOpen(entry) && point?.why === 'still'
  return (
    <div className={of ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10 lg:items-start' : ''}>
      <div className="min-w-0 space-y-3 text-[15px] sm:text-[20px] leading-relaxed">
        {issue?.description && <p className="whitespace-pre-line [overflow-wrap:anywhere] line-clamp-6">{issue.description}</p>}
        {said && <p>{saidText(s, said)}{said.note && <span className="block text-[var(--text-dim)] [overflow-wrap:anywhere]">“{said.note}”</span>}</p>}
        {wait && <p>{waitText(m, wait, all.name)}</p>}
        <p className={late ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}>{[entry.who.map(all.name).join(', ') || m('Nobody has this yet'), entry.due && dueText(entry.due)].filter(Boolean).join(' · ')}</p>
        <div className="flex flex-wrap items-center gap-2 pt-3">
          {back ? <Primary className="!h-[48px] !text-[15px]" onClick={() => void all.act([[entry, { col: 'todo' }]], a('“{{name}}” is open again.', { name: entry.title }))}>{a('Open again')}</Primary> : isOpen(entry) && <OnlyOf project={entry.projectId}>
            {movable(entry) && <Finish e={entry} all={all} size={26} onOpen={() => onOpen(entry.key)} />}
            {givable(entry) && <WhoPick wide value={entry.who} all={all} about={about(entry)} single={oneOnly(entry)} label={a('Who')} onChange={(who) => void all.act([[entry, { who }]], who.length ? a('{{who}} has “{{name}}” now.', { who: who.map(all.name).join(', '), name: entry.title }) : a('Nobody has “{{name}}” now.', { name: entry.title }))} />}
            <DayPick wide value={entry.due} all={all} late={late} label={a('Day')} onChange={(due) => void all.act([[entry, { due }]], due ? `“${entry.title}”: ${dueText(due)}.` : `“${entry.title}”: ${a('No day')}.`)} /></OnlyOf>}
          <Quiet className="!h-[48px] !text-[15px]" onClick={() => onOpen(entry.key)}>{point?.why === 'asks' ? m('Answer') : m('Open it')}</Quiet>
        </div>
      </div>
      {of && <div className="mt-6 lg:mt-0"><Cover of={of} size="lg" otherwise={null} /></div>}
    </div>
  )
}
