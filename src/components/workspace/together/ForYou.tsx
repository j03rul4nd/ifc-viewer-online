// What waits for this person, in one place and calm: a number only when there
// is something, one line for each thing, and what is usually done with it
// beside it. Done, it goes away and can come back.

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { Bell, BellOff, Send, Settings2, X } from 'lucide-react'
import Count from '../kit/Count'
import { play } from '../signs/alive'
import Sign from '../signs/Sign'
import { ofLink } from '../signs/signs'
import type { ApiNotice } from '../../../lib/cloud/together-api'
import { isQuiet, markDone, nameOf, useTogether } from '../../../lib/workspace/live/together'
import { isIfc, showable } from '../../../lib/workspace/pass/arrive'
import { pass } from '../../../lib/workspace/pass/outbox'
import { answerTo } from '../../../lib/workspace/live/answer'
import { startNotifying } from '../../../lib/workspace/live/notify'
import { useSharing } from '../../../lib/workspace/share/live'
import { useIssues } from '../../../lib/workspace/issues/store'
import { loadWork } from '../../../lib/workspace/work/store'
import { lastOnes, likely } from '../../../lib/workspace/pass/likely'
import { shortDay } from '../dates'
import { wsLocale } from '../i18n'
import { Pop } from '../Pop'
import { ago } from '../sections/company/ago'
import { useR } from '../sections/round/strings'
import { chainText } from '../sections/round/words'
import { inputClass, Primary, Quiet } from '../ui'
import Face, { firstName } from './Face'
import { Whom } from './Pass'
import { small, usePlace, whereOpen } from './bits'
import Talk from './Talk'
import Hear from './Hear'
import PassedFiles from './PassedFiles'
import { NewerOne, useVersionName } from './Newer'
import { said } from './NotHere'
import { movedGroups, movedItems, useMovedMine } from './Moved'
import { BackRows, useBackLines } from './TookBack'
import Measured from './Measured'
import { useProjects } from '../../../lib/workspace/projects/store'
import { bodyOf, groupsOf, manyOf, sayOf } from './says'
import { useG } from './strings'
import { bringFor, openPassed, openThing, usePassed, type Busy } from './usePassed'

const num = (n: number): string => new Intl.NumberFormat(wsLocale(), { maximumFractionDigits: 2 }).format(n)
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

/** What two of them changed at once and this person has not answered: it is of this browser. */
interface Both { project: string; thing: string; title: string; by: string }
function useBoth(): Both[] {
  const { mine } = useSharing(), issues = useIssues(), key = JSON.stringify(Object.values(mine).map((s) => s.twice?.length ?? 0))
  return useMemo(() => { const out = new Map<string, Both>(); for (const s of Object.values(mine)) for (const x of s.twice ?? []) { const [k, id] = [x.thing[0], x.thing.slice(2)], title = k === 'i' ? issues?.find((i) => i.guid === id)?.title : (loadWork() ?? []).find((w) => w.created === id)?.title; if (title) out.set(x.thing, { project: s.id, thing: x.thing, title, by: x.by }) } return [...out.values()] }, [key, issues]) // eslint-disable-line react-hooks/exhaustive-deps
}
/** One swing for each thing that comes while the page is open, and never again for the same one. */
const heard = new Set<string>()
let first = true
function useRings(waits: readonly ApiNotice[] | null, press: MutableRefObject<HTMLButtonElement | null>): void {
  useEffect(() => {
    if (!waits) return
    const fresh = waits.filter((w) => !heard.has(w.id)); for (const w of fresh) heard.add(w.id)
    if (first) { first = false; return }
    if (fresh.length) play(press.current?.querySelector('svg'))
  }, [waits, press])
}
export default function ForYou() {
  const g = useG(), { on, waits, how, people } = useTogether(), quiet = isQuiet(how), both = useBoth(), moved = useMovedMine(), backs = useBackLines(), n = quiet ? 0 : groupsOf(waits).length + both.length + movedGroups(moved).length + backs.length, press = useRef<HTMLButtonElement | null>(null)
  useRings(on && !quiet ? waits : null, press)
  useEffect(() => startNotifying((x) => ({ title: sayOf(g, x, firstName(nameOf(x.from, people)) || g('Somebody')), body: bodyOf(g, x, shortDay, num) }), () => { if (press.current?.getAttribute('aria-expanded') !== 'true') press.current?.click() }), [g, people])
  if (!on) return null
  return (
    <Pop label={g('For you')} width={400} align="end" button={({ toggle, ref, open }) => (
      <button ref={(b) => { (ref as MutableRefObject<HTMLButtonElement | null>).current = b; press.current = b }} type="button" data-testid="for-you" aria-expanded={open} onClick={toggle} aria-label={n ? g('For you: {{n}}', { n }) : g('For you')} title={g('For you')}
        className={`relative grid h-8 w-8 max-sm:h-[44px] max-sm:w-[40px] shrink-0 place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}>
        {quiet ? <BellOff aria-hidden size={17} /> : <Bell aria-hidden size={17} />}
        {n > 0 && <span aria-hidden className="absolute right-0 top-0 max-sm:top-1.5 grid h-[16px] min-w-[16px] place-items-center rounded-full bg-[var(--accent)] px-1 text-[12px] font-semibold leading-none text-[var(--accent-contrast)] tabular-nums">{n > 99 ? '99+' : <Count n={n} />}</span>}
      </button>)}>
      {(close) => /* It comes from the bar at the top, that is under the one at the foot of a phone. */ <div data-bell-open className="max-sm:pb-[calc(61px+env(safe-area-inset-bottom))]"><Panel both={both} onClose={close} /></div>}
    </Pop>
  )
}

function Panel({ both, onClose }: { both: Both[]; onClose: () => void }) {
  const g = useG(), { waits, on, people, me, who } = useTogether(), moved = useMovedMine(), backs = useBackLines(), place = usePlace(), [talk, setTalk] = useState(''), [hear, setHear] = useState(false), [files, setFiles] = useState<File[] | null>(null), [undo, setUndo] = useState<{ ids: string[]; more?: () => Promise<void> } | null>(null), pick = useRef<HTMLInputElement>(null)
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 10_000); return () => clearTimeout(t) }, [undo])
  if (!on) return null
  if (hear) return <Hear onBack={() => setHear(false)} />
  if (talk) return <Talk id={talk} onBack={() => setTalk('')} onClose={onClose} />
  if (files) return <Whom list={[]} onDone={() => { setFiles(null); onClose() }} onPass={async (to, note) => { await pass({ to, note, files, things: whereOpen() }) }}><p className="truncate text-[13px] font-medium">{files[0].name}{files.length > 1 ? ` +${files.length - 1}` : ''}</p></Whom>
  const done = (l: readonly ApiNotice[], more?: () => Promise<void>): void => { const ids = l.map((n) => n.id); void markDone(ids, true).then((ok) => { if (ok) setUndo({ ids, more }) }) }
  // One list, the newest first: something of this minute under one of six hours ago is not seen by anybody.
  const rows = [...groupsOf(waits).map(({ l, same }) => ({ at: l.reduce((m, x) => (x.at > m ? x.at : m), ''), row: l.length > 1 ? <Group key={l[0].id} l={l} onDone={() => done(same)} onClose={onClose} /> : <One key={l[0].id} n={l[0]} onDone={(more) => done(same, more)} onTalk={setTalk} onClose={onClose} /> })), ...movedItems(moved, { name: place, onClose })].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  return (
    <div data-testid="for-you-panel">
      <div className="sticky top-0 z-[1] flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2">
        <h2 className="text-[15px] font-semibold">{g('For you')}</h2>
        <span className="flex items-center gap-1"><Quiet onClick={() => pick.current?.click()}><Send aria-hidden size={14} />{g('Pass a file')}</Quiet>
          <button type="button" onClick={() => setHear(true)} aria-label={g('What I want to hear')} title={g('What I want to hear')} className={`grid h-[44px] w-[44px] sm:h-[34px] sm:w-[34px] place-items-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] ${ring}`}><Settings2 aria-hidden size={16} /></button></span>
        <input ref={pick} type="file" multiple hidden onChange={(e) => { const l = [...e.target.files ?? []]; if (l.length) setFiles(l) }} />
      </div>
      {undo && <p role="status" className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-1 text-[13px]">{g('Done')}<button type="button" className={`${small} !text-[var(--accent-text)] font-medium`} onClick={() => { const u = undo; setUndo(null); void u.more?.(); void markDone(u.ids, false) }}>{g('Undo')}</button></p>}
      {both.length > 0 && <ul className="divide-y divide-[var(--border)] border-b border-[var(--border)]">{both.map((b) => <li key={b.thing} data-notice="both" className="px-4 py-3 text-[13px]"><p className="[overflow-wrap:anywhere]">{b.by ? g('{{who}} and you changed “{{what}}” at once', { who: firstName(b.by), what: b.title }) : g('Somebody and you changed “{{what}}” at once', { what: b.title })}</p><Quiet className="mt-1.5" onClick={() => { if (openThing(b.thing[0] === 'i' ? { kind: 'issue', project: b.project, id: b.thing.slice(2) } : { kind: 'task', project: b.project, id: `t-${b.thing.slice(2)}` })) onClose() }}>{g('Choose which one stays')}</Quiet></li>)}</ul>}
      {rows.length ? <ul className="divide-y divide-[var(--border)]">{rows.map((x) => x.row)}</ul>
        : !both.length && !backs.length && <p className="px-4 py-8 text-center text-[13px] text-[var(--text-dim)]">{g('Nothing is waiting for you.')}</p>}
      {backs.length > 0 && <div className="border-t border-[var(--border)]"><BackRows l={backs} people={people} /></div>}
      <div className="border-t border-[var(--border)] px-4 pt-2.5 pb-3">
        <h3 className="text-[13px] text-[var(--text-dim)]">{g('Talk to')}</h3>
        <ul className="mt-1.5 flex gap-1 overflow-x-auto -mx-1">{likely(people, me, { last: lastOnes() }).map((p) => (
          <li key={p.id}><button type="button" data-talk-to={p.id} onClick={() => setTalk(p.id)} aria-label={g('What you and {{who}} have passed to each other', { who: p.name })} className={`w-[68px] rounded-[8px] px-1 py-1.5 text-center hover:bg-[var(--surface-2)] ${ring}`}><Face name={p.name} size={34} on={who.some((w) => w.u === p.id)} /><span className="mt-0.5 block truncate text-[12px]">{firstName(p.name)}</span></button></li>))}</ul>
      </div>
    </div>
  )
}

const Icon = ({ n }: { n: ApiNotice }) => { const f = n.passed?.files[0]?.n; return <Sign of={f ? (isIfc(f) ? 'model' : showable(f) && !/\.(pdf|txt)$/i.test(f) ? 'photo' : 'document') : !n.thing || (n.kind === 'passed' && !n.title) || (n.thing.kind === 'project' && n.kind !== 'passed') ? 'talk' : ofLink(n.thing.kind)} className="!h-[14px] !w-[14px]" /> }

function Line({ n, says, where, children, onDone, busy }: { n: ApiNotice; says: string; where: string; children: React.ReactNode; onDone: () => void; busy?: Busy }) {
  const g = useG(), { people, who } = useTogether(), name = nameOf(n.from, people), body = bodyOf(g, n, shortDay, num)
  return (
    <li data-notice={n.kind} className="relative flex gap-3 px-4 py-3">
      <span className="relative h-[32px] shrink-0"><Face name={name} size={32} on={who.some((w) => w.u === n.from)} /><span className="absolute -bottom-1.5 -right-1.5 grid h-[20px] w-[20px] place-items-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-dim)]"><Icon n={n} /></span></span>
      <div className="min-w-0 flex-1">
        <p className="pr-7 text-[13px] leading-snug [overflow-wrap:anywhere]">{says}</p>
        {body && <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{body}</p>}
        <p className="mt-0.5 text-[12px] text-[var(--text-dim)]">{[where, ago(n.at, wsLocale())].filter(Boolean).join(' · ')}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">{children}</div>
        {busy?.is === 'down' && <div role="progressbar" aria-valuenow={busy.pct} aria-valuemin={0} aria-valuemax={100} aria-label={g('Bringing it')} className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full bg-[var(--accent)] motion-safe:transition-[width]" style={{ width: `${Math.max(3, busy.pct)}%` }} /></div>}
        {busy?.is === 'bad' && <p role="alert" className="mt-1.5 text-[13px] text-[var(--danger)]">{busy.why === 'gone' ? g('It is not there any more: it was taken back, or its thirty days are over.') : busy.why === 'no-net' ? g('No connection. Try again when there is.') : busy.why === 'no-room' ? g('It was not saved: this browser has no room left.') : g('It could not be brought. Try again.')}</p>}
      </div>
      <button type="button" onClick={onDone} aria-label={g('Take it out of the list')} title={g('Take it out of the list')} className={`absolute right-2 top-1.5 grid h-[44px] w-[44px] sm:h-[28px] sm:w-[28px] place-items-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] ${ring}`}><X aria-hidden size={15} /></button>
    </li>
  )
}

/** Of several, each has its own way in and the line stays until it is taken out: opening one is not having seen the rest. */
function One({ n: got, onDone, onTalk, onClose }: { n: ApiNotice; onDone: (more?: () => Promise<void>) => void; onTalk: (id: string) => void; onClose: () => void }) {
  const named = useVersionName(), n = got.kind === 'version' ? { ...got, title: named(got.thing) || got.title } : got
  const g = useG(), r = useR(), { people } = useTogether(), where = usePlace()(n.project), x = usePassed(n.passed, n.thing ?? undefined), who = firstName(nameOf(n.from, people)) || g('Somebody'), go = n.passed ? x.next : { do: 'open' as const }, thing = n.thing ?? n.passed?.things.find((t) => t.title)?.thing
  const text = go.do === 'version' ? (go.stream === null ? g('Add to {{project}}', { project: go.project.name }) : chainText(r, go.project, { stream: go.stream }) ? g('Add as version of {{what}} in {{project}}', { what: chainText(r, go.project, { stream: go.stream }), project: go.project.name }) : g('Add as version in {{project}}', { project: go.project.name }))
    : go.do === 'keep' ? (x.there ? '' : g('Keep it in {{project}}', { project: go.project.name })) : go.do === 'place' ? g('Put it in a project') : thing ? g('Open') : ''
  const several = manyOf(n) > 1, titled = n.passed?.things.filter((t) => t.title) ?? []
  const run = (): void => {
    void x.run().then((ok) => { if (!ok) return; /* Asked where, it can still be left: its line stays until it is somewhere. */ if (go.do !== 'place') onDone(ok.undo); if (go.do !== 'keep') onClose() })
  }
  return (
    <Line n={n} says={sayOf(g, n, who)} where={where} onDone={() => onDone()} busy={x.busy}>
      {(n.kind === 'named' || n.kind === 'answer') && n.body && <Reply n={n} who={who} onDone={() => onDone()} />}
      {n.kind === 'passed' && !text && !x.there && <Quiet onClick={() => onTalk(n.from)}>{g('Answer')}</Quiet>}
      {n.passed && n.passed.files.length > 0 && <PassedFiles p={n.passed} onSee={(h) => void x.open?.(h)} onSeen={x.seen} />}
      {several && titled.length > 0 && <ul className="w-full">{titled.map((t, k) => <li key={k}><button type="button" onClick={() => void openPassed(n.passed!, t.thing).then((ok) => { if (ok) onClose() })} className={`w-full min-h-[44px] sm:min-h-[34px] truncate text-left text-[13px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] ${ring}`}>{t.title}</button></li>)}</ul>}
      {text && !(several && go.do === 'open') && <Quiet disabled={x.busy?.is === 'down'} onClick={run} className="!text-[var(--text)] !h-auto min-h-[44px] sm:min-h-[34px] max-w-full !whitespace-normal text-left">{text}</Quiet>}
      {go.do === 'keep' && x.there && <p className="w-full text-[13px] text-[var(--text-dim)]">{g('It is kept in {{project}}', { project: go.project.name })}</p>}
      {thing?.kind === 'issue' && <OfOld id={thing.id} project={thing.project} />}
      <NewerOne thing={thing} onGo={() => { onDone(); onClose() }} />
      {n.passed?.files.length === 1 && x.open && <button type="button" className={small} onClick={() => void x.open!()}>{g('See it')}</button>}
      {!!n.passed?.files.length && <button type="button" className={small} onClick={() => void x.save()}>{g('Download')}</button>}
      {!!n.passed?.files.length && <span className="text-[12px] text-[var(--text-dim)]">{g('until {{day}}', { day: shortDay(n.passed.until.slice(0, 10)) })}</span>}
    </Line>
  )
}
/** What was given was measured in a version that is not the last one any more. */
function OfOld({ id, project }: { id?: string; project: string }) { const i = useIssues()?.find((x) => x.guid === id), p = useProjects().find((x) => x.id === project); return i ? <Measured i={i} p={p} className="w-full" /> : null }
/** Said there, as if it was open. */
function Reply({ n, who, onDone }: { n: ApiNotice; who: string; onDone: () => void }) {
  const g = useG(), [text, setText] = useState(''), [bad, setBad] = useState(false), [busy, setBusy] = useState(false), label = g('Answer {{who}}', { who })
  const send = async (): Promise<void> => { if (!text.trim() || busy) return; setBad(false); setBusy(true); const ok = await answerTo(n, text); setBusy(false); setBad(!ok); if (ok) onDone() }
  return (
    <form className="w-full" onSubmit={(e) => { e.preventDefault(); void send() }}>
      <span className="flex gap-1.5"><input value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} aria-label={label} placeholder={label} className={inputClass} />{text.trim() && <Primary type="submit" disabled={busy}>{busy ? g('Going…') : g('Send')}</Primary>}</span>
      {bad && <span role="alert" className="block text-[13px] text-[var(--danger)]">{g('It was not saved: open it and write it there.')}</span>}
    </form>
  )
}
function Group({ l, onDone, onClose }: { l: ApiNotice[]; onDone: () => void; onClose: () => void }) {
  const named = useVersionName(), g = useG(), { people } = useTogether(), n = l[0], where = usePlace()(n.project), who = firstName(nameOf(n.from, people)) || g('Somebody'), v = { who, n: l.length }, [open, setOpen] = useState(false)
  const says = n.kind === 'given' ? g('{{who}} gave you {{n}} things', v) : n.kind === 'named' ? g('{{who}} named you {{n}} times', v) : n.kind === 'answer' ? g('{{who}} wrote {{n}} times in what is yours', v) : n.kind === 'done' ? g('{{who}} finished {{n}} things that you gave', v) : n.kind === 'version' ? g('{{who}} has brought {{n}} versions: {{names}}', { ...v, names: said(l.map((x) => named(x.thing) || x.title)) }) : n.kind === 'hours' ? g('{{who}} changed your hours {{n}} times', v) : g('{{who}} asks you to look at {{n}} things', v)
  return (
    <Line n={{ ...n, body: '' }} says={says} where={where} onDone={onDone}>
      {open ? <ul className="w-full">{l.map((x) => <li key={x.id}><button type="button" onClick={() => { const t = x.thing; if (t) void bringFor(t).then(() => { if (openThing(t)) { void markDone([x.id], true); onClose() } }) }} className={`w-full min-h-[44px] sm:min-h-[34px] truncate text-left text-[13px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] ${ring}`}>{[named(x.thing) || x.title, n.kind === 'hours' && bodyOf(g, x, shortDay, num)].filter(Boolean).join(' · ')}</button></li>)}</ul> : <Quiet onClick={() => setOpen(true)}>{g('See them')}</Quiet>}
    </Line>
  )
}
