// Work: problems, tasks, questions and deliveries in one place
// (docs/ONE_WORK_LIST.md). The same filter and the same open thing in the list,
// the board and the calendar.

import Count from '../../kit/Count'
import { Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { CalendarRange, Columns3, List as ListIcon, PencilLine, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import { useY, type Yt } from '../../acts/strings'
import { isKey } from '../../../../lib/workspace/acts/keys'
import { byWhen, counts, filterEntries, isBare, isOpen, issueIn, KINDS, ME, NO_FILTER, NONE, type Entry, type Filter, type Wanted } from '../../../../lib/workspace/work/work-all'
import WhatItDoes from '../../../covers/WhatItDoes'
import ExampleHere, { useNoExample } from '../../first/ExampleHere'
import More from '../../clean/More'
import { useCame, useGone } from './gone'
import { useGoneFiles } from '../../attach/GoneFiles'
import { endHalf, half } from './half'
import { draft } from '../../../../lib/workspace/keep/draft'
import { useTx } from '../../i18n'
import MeetingItem from '../../meeting/Item'
import FiguresItem from '../../figures/FiguresItem'
import { page } from '../../page'
import Track, { part } from '../../kit/Track'
import { MenuItem, Pop } from '../../Pop'
import { Empty, Field, Head, inputClass, Primary, Quiet, Skeleton } from '../../ui'
import { setOwnPeople } from '../../work/roster'
import { AskName } from '../issues/shared'
import { openWorkspace } from '../MyChecklist'
import { useJ } from '../projects/strings'
import { usePlace, type View, writePlace } from './address'
import type { Doing } from './Files'
import { useAll, type All } from './data'
import List from './List'
import { kindText, ring } from './pick'
import Quick, { type QuickHandle, type Seed } from './Quick'
import Several from './Several'
import { useOfModels } from './of-models'
import { MissingThing } from '../../together/Missing'
import NotHere, { ToBring } from '../../together/NotHere'
import { useA } from './strings'
import OwnFilter, { useGroups, useListFields, useOwnSaid, wordsIn } from '../../theirs/OwnFilter'
import type { Field as OwnField } from '../../../../lib/workspace/theirs/fields'
import { wsLocale } from '../../i18n'
import { useLanes } from '../../theirs/use'
import { useTh } from '../../theirs/strings'
import { useQuickAccess } from '../../search/useQuickAccess'
import NameTip from '../../tips/NameTip'

const PinView = page(() => import('../ours/PinView'))
const Took = page(() => import('../../hours/Took')), Bin = page(() => import('./Bin')), Board = page(() => import('./Board')), Time = page(() => import('./Time')), Sheet = page(() => import('./Sheet')), New = page(() => import('./New')), Files = page(() => import('./Files')), Settled = page(() => import('./Settled'))
const VIEW_KEY = 'ifc:workspace-work-view'
const seenView = (): View => { try { const v = localStorage.getItem(VIEW_KEY); return v === 'board' || v === 'calendar' ? v : 'list' } catch { return 'list' } }

export default function AllWork() {
  const tx = useTx(), j = useJ(), a = useA()
  // Here nobody of the sample studio is anybody (../../work/roster).
  setOwnPeople(tx('Me'), j('The user'))
  const [at, go] = usePlace(), all = useAll({ project: at.filter.project, open: at.open, n: at.n }), [making, setMaking] = useState(false), [askName] = useState(() => !all.me), find = useRef<HTMLInputElement>(null)
  const mineN = all.open.get(ME) ?? 0, whole = at.tab === 'projects', view: View = whole ? 'calendar' : at.view ?? seenView(), quick = useRef<QuickHandle>(null), [spot, setSpot] = useState<Seed | null>(null)
  // Who comes by a link to what somebody else has sees it among everybody's, and not beside a list where it is missing.
  const came = useRef({ key: at.whose ? null : at.open, theirs: false }), first = came.current.key ? all.by.get(came.current.key) : null
  if (first) came.current = { key: null, theirs: !first.who.includes(ME) }
  const theirs = came.current.theirs
  // Who comes for the first time sees what is theirs; who has nothing, everything. It is decided once: writing one, or finishing the last, does not change the list under the finger.
  const begun = useRef<boolean | null>(null); if (all.ready && begun.current === null) begun.current = mineN > 0
  const own = begun.current ?? mineN > 0
  const filter = useMemo<Filter>(() => (at.whose || whole ? at.filter : { ...at.filter, mine: own && !theirs }), [at, own, whole, theirs])
  const set = useCallback((f: Partial<Filter>, whose = at.whose): void => go({ filter: { ...filter, ...f }, whose: whose || 'mine' in f }), [go, filter, at.whose])
  // An old link opens a task by its number.
  const open = useMemo(() => (at.open ? all.by.get(at.open) ?? null : at.n ? all.entries.find((e) => e.n === at.n && 'work' in e.of) ?? null : null), [at.open, at.n, all.by, all.entries])
  // The number is of this browser. What is in the address opens the same thing in anybody's: its key.
  useEffect(() => { if (at.n && open) go({ open: open.key }) }, [at.n, open, go])
  const show = useCallback((key: string | null): void => go({ open: key }, true), [go]), opened = useRef<string | null>(null), now = all.now
  opened.current = open?.key ?? null
  useEffect(() => { if (at.isNew) { setMaking(true); go({ isNew: false }) } }, [at.isNew, go])
  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      // The panel of one thing leaves the list at hand: its keys go on working there.
      const inside = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('input, textarea, select, [role=dialog]')
      if (inside && inside.dataset.testid !== 'work-sheet') return
      if (isKey('again', e)) { if (now.current?.again()) e.preventDefault(); return }
      if (isKey('undo', e)) { if (now.current?.undo()) e.preventDefault(); return }
      if (isKey('new', e)) { e.preventDefault(); if (quick.current) quick.current.focus(); else setMaking(true) }
      const down = isKey('next', e)
      if (down || isKey('before', e)) {
        const rows = [...document.querySelectorAll<HTMLElement>('[data-row]')], seen = opened.current, i = rows.findIndex((x) => (seen ? x.dataset.row === seen : x === document.activeElement)), to = rows[i < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, i + (down ? 1 : -1)))]
        if (to) { e.preventDefault(); if (seen) show(to.dataset.row!); else to.focus(); to.scrollIntoView?.({ block: 'nearest' }) }
      }
      if (isKey('filter', e)) { const b = document.getElementById('work-more'); if (b) { e.preventDefault(); b.click(); setTimeout(() => find.current?.focus(), 0) } }
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, [now, show])
  // The buttons answer at once, and a long list comes right behind.
  const fields = useListFields(filter.project === NONE ? '' : filter.project), groups = useGroups(at.by ?? '', fields, filter.project === NONE ? '' : filter.project, all.today), more = useMemo(() => (fields.length ? wordsIn(fields, a, wsLocale()) : undefined), [fields, a])
  const { isOf, about } = useOfModels(all, filter, set), by = useDeferredValue(filter), these = at.these.join(), list = useMemo(() => { const l = filterEntries(all.entries, view === 'board' && by.state === 'open' ? { ...by, state: 'all' } : by, all.today, all.name, more), only = new Set(these.split(',').filter(Boolean)), its = only.size ? l.filter((e) => only.has(issueIn(e)?.guid ?? '-') || (issueIn(e) && only.has(String(e.n)))) : l; return isOf ? its.filter(isOf) : its }, [all.entries, all.today, all.name, by, view, these, isOf, more])
  const total = useMemo(() => all.entries.filter((e) => isOpen(e) && !isBare(e) && counts(e)).length, [all.entries]), any = total > 0 || !!open || all.entries.some((e) => !isBare(e))
  // Several at once: what is chosen and is not in the list any more is not touched.
  const [keys, setKeys] = useState<ReadonlySet<string> | null>(null), picked = useMemo(() => (keys ? list.filter((e) => keys.has(e.key)) : []), [list, keys]), last = useRef(''), order = useRef(list); order.current = list
  const pick = useCallback((key: string, range: boolean): void => {
    const rows = byWhen(order.current, all.today).flatMap((w) => w.list.map((e) => e.key)), from = range ? rows.indexOf(last.current) : -1, to = rows.indexOf(key), some = from < 0 ? [key] : rows.slice(Math.min(from, to), Math.max(from, to) + 1); last.current = key
    setKeys((s) => { const n = new Set(s), on = !n.has(key); for (const k of some) if (on) n.add(k); else n.delete(k); return n })
  }, [all.today])
  const choice = useMemo(() => (keys ? { keys, pick } : undefined), [keys, pick])
  const inScope = useMemo(() => all.entries.filter((e) => issueIn(e) && (!filter.project || e.projectId === filter.project)), [all.entries, filter.project])
  // Left half written: the window says it when it opens, and here is where it opens from on a phone.
  const [dropped, setDropped] = useState(0), left = useMemo(() => (making ? null : half()), [making, dropped]) // eslint-disable-line react-hooks/exhaustive-deps
  const gone = useGone(), goneToo = useGoneFiles(), nGone = (gone?.length ?? 0) + (goneToo?.length ?? 0), undoable = useCame(), allIssues = all.issues.length, [bin, setBin] = useState(false)
  const [doing, setDoing] = useState<Doing | null>(null), issueN = useMemo(() => list.filter((e) => issueIn(e)).length, [list])
  const lanes = useLanes(), { t: th } = useTh(), quickAccess = useQuickAccess(), [pinning, setPinning] = useState(false), here = writePlace({ open: null, these: [], view, whose: true }, at, '').replace(/^.*?workspace\//, ''), pinned = quickAccess.favKeys.has(`view:${here}`)
  const setView = (v: View): void => { try { localStorage.setItem(VIEW_KEY, v) } catch { /* private mode */ } go({ view: v, tab: 'work' }) }

  // What the filter says of what is written while it is on.
  const seed = useMemo<Seed>(() => ({ ...(filter.project && filter.project !== NONE ? { projectId: filter.project } : {}), ...(filter.mine ? { who: ME } : filter.who && filter.who !== NONE ? { who: filter.who } : {}), ...(filter.kind ? { kind: filter.kind } : {}), ...(filter.label ? { label: filter.label } : {}), ...spot }), [filter, spot])
  // People are one page, Team: this was their address for a while.
  useEffect(() => { if (at.tab === 'people') openWorkspace('team', true) }, [at.tab])
  const full = useNoExample()
  if (!all.ready || at.tab === 'people') return <><Head title={a('Work')} help="work" /><Skeleton rows={6} /></>
  return (
    <>
      <Head title={a('Work')} help="work" action={any && <>
        {<More>{(close) => { const go2 = (f: () => void) => (): void => { close(); f() }; return <>
          {list.length > 1 && <MenuItem onClick={go2(() => { go({ view: 'list', open: null }); setKeys(new Set()) })}>{a('Choose several')}</MenuItem>}
          <MeetingItem project={filter.project} onPick={close} />
          <FiguresItem project={filter.project === NONE ? '' : filter.project} onPick={close} />
          <MenuItem onClick={go2(() => setDoing('bring'))}>{a('Bring issues from another program (BCF)')}</MenuItem>
          {undoable && <MenuItem onClick={go2(() => setDoing('undo'))}>{a('Undo an import (BCF)')}</MenuItem>}
          {allIssues > 0 && <MenuItem onClick={go2(() => setDoing('bcf'))}>{a('Take the issues to another program (BCF)')}</MenuItem>}
          {issueN > 0 && <MenuItem onClick={go2(() => setDoing('paper'))}>{a('Report of the issues (PDF)')}</MenuItem>}
          {list.length > 0 && <MenuItem onClick={go2(() => setDoing('csv'))}>{a('Download this list for Excel (CSV)')}</MenuItem>}
          <MenuItem onClick={go2(() => (pinned ? quickAccess.toggle({ kind: 'view', id: here, label: '' }) : setPinning(true)))}>{pinned ? th('Take this view out of the menu') : th('Keep this view in the menu')}</MenuItem>
          {nGone > 0 && <MenuItem onClick={go2(() => setBin(true))}>{a('Deleted')} ({nGone})</MenuItem>}
        </> }}</More>}
        <span className={keys ? '' : 'max-sm:hidden'}><Primary onClick={() => setMaking(true)}><Plus aria-hidden size={16} />{a('New')}</Primary></span></>} />
      {/* The line is here from the first moment: it is the way everything is written. */}
      {!keys && <div className="mb-4"><Quick key={spot ? `${spot.projectId}${spot.day}` : ''} ref={quick} all={all} seed={seed} onMore={() => setMaking(true)} onPlaced={() => setSpot(null)} />
        {left && (left.text || left.line !== draft<string>('line')) && <p className="mt-2 flex items-center gap-1 text-[13px]" data-testid="half"><button type="button" onClick={() => setMaking(true)} className={`min-w-0 min-h-[44px] sm:min-h-[28px] inline-flex items-center gap-1.5 text-left text-[var(--accent-text)] hover:underline underline-offset-2 ${ring}`}><PencilLine aria-hidden size={14} className="shrink-0" /><span className="truncate">{a('Go on with “{{name}}”', { name: left.line.trim() || left.text.trim().slice(0, 60) })}</span></button><button type="button" onClick={() => { endHalf(); setDropped((n) => n + 1) }} aria-label={a('Throw away what was half written')} title={a('Throw away what was half written')} className={`shrink-0 grid place-items-center w-[44px] h-[44px] sm:w-[28px] sm:h-[28px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X aria-hidden size={14} /></button></p>}</div>}
      <MissingThing asked={at.open} found={!!open} className="mb-4" />
      {!any && <><ToBring /><NotHere className="mb-4" /></>}
      {!keys && <NameTip all={all} />}
      {!any && !(view === 'board' && lanes.some((x) => x.name)) ? <><Empty title={a('Nothing to do yet')} body={a('Write it in the line above, as you would say it: what, for when and who.')} picture={full ? undefined : <WhatItDoes id="work" />} action={<><Primary onClick={() => quick.current?.focus()}>{a('Write the first one')}</Primary><Quiet onClick={() => setDoing('bring')}>{a('Bring issues from another program (BCF)')}</Quiet></>} />{full && <ExampleHere place="work" />}</> : <>
        <div className="flex flex-wrap items-center gap-2" data-testid="work-bar">
          <Track role="group" aria-label={a('Whose')}>
            {([[true, a('Mine'), mineN], [false, a('Everybody’s'), total]] as const).map(([m, label, n]) => <button key={label} type="button" aria-pressed={filter.mine === m} onClick={() => set({ mine: m, ...(m ? { who: '' } : {}) }, true)} data-on={filter.mine === m} className={part(filter.mine === m)}>{label} <span className="hidden sm:inline text-[var(--text-dim)] font-normal"><Count n={n} /></span></button>)}
          </Track>
          <ToBring />
          {all.projects.length > 1 && <span className="hidden md:block"><Three all={all} filter={filter} set={set} bare /></span>}
          {about}
          <Filters all={all} filter={filter} set={set} find={find} fields={fields} by={at.by ?? ''} setBy={(x) => go({ by: x, view: 'list' })} clear={() => go({ filter: { ...NO_FILTER, mine: filter.mine }, whose: true })} />
          {these && <button type="button" onClick={() => go({ these: [] })} className={`h-[var(--tap,40px)] sm:h-[34px] px-3 inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--accent)] text-[13px] font-medium ${ring}`}>{a('Only {{n}}', { n: at.these.length })}<span className="sr-only">{a('Clear')}</span><X aria-hidden size={14} /></button>}
          {!keys && <Views value={view} onChange={setView} />}
        </div>
        <NotHere project={filter.project} className="mt-2" />
        <div className={open ? 'mt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-6' : 'mt-4'}><div className="min-w-0">
          {keys ? <Several picked={picked} of={list.length} all={all} onAll={(on) => setKeys(new Set(on ? list.map((e) => e.key) : []))} onEnd={() => { setKeys(null); go({ view: null }) }} />
            : all.issues.length > 0 && <Suspense fallback={null}><Settled list={inScope} all={all} onOpen={show} /></Suspense>}
          {list.length === 0 && !whole && any ? <Nothing all={all} filter={filter} narrow={!!these || !!isOf} clear={() => go({ filter: { ...NO_FILTER, state: all.entries.some((e) => isOpen(e) && !isBare(e)) ? 'open' : 'all' }, whose: true })} />
            : view === 'board' ? <Suspense fallback={<Skeleton rows={6} />}><Board list={list} all={all} openKey={open?.key ?? null} onOpen={show} oneProject={!!filter.project || all.projects.length < 2} seed={seed} /></Suspense>
            : view === 'calendar' ? <Suspense fallback={<Skeleton rows={6} />}><Time key={whole ? 'whole' : ''} whole={whole} list={list} all={all} openKey={open?.key ?? null} onOpen={show} toList={(f) => { setKeys(null); go({ tab: 'work', view: 'list', open: null, filter: { ...NO_FILTER, ...f, mine: false }, whose: true }, true) }} onSeed={(s) => { setSpot(s); setTimeout(() => quick.current?.focus(), 0) }} /></Suspense>
            : <List list={list} all={all} openKey={open?.key ?? null} onOpen={show} oneProject={!!filter.project || all.projects.length < 2} choice={choice} by={keys ? undefined : groups} />}
          </div>
          {open && <Suspense fallback={null}><Sheet key={open.key} e={open} all={all} onClose={() => show(null)} onOpen={show} /></Suspense>}
        </div>
        {askName && <AskName me={all.me} setMe={all.setMe} className="mt-8 max-w-[320px]"><p className="mt-1.5 text-[12px] text-[var(--text-dim)]">{a('So that what you write and what you finish says who it was.')}</p></AskName>}
      </>}
      {making && <Suspense fallback={null}><New all={all} kind={filter.kind || undefined} project={filter.project && filter.project !== NONE ? filter.project : undefined} onClose={() => setMaking(false)} onMade={(key) => { setMaking(false); if (key) show(key) }} /></Suspense>}
      {pinning && <Suspense fallback={null}><PinView label={[a('Work'), view === 'board' ? a('Board') : view === 'calendar' ? a('Timeline') : a('List')].join(' · ')} onClose={() => setPinning(false)} onSay={(label) => { quickAccess.toggle({ kind: 'view', id: here, label }); setPinning(false) }} /></Suspense>}
      {bin && <Suspense fallback={null}><Bin all={all} onClose={() => setBin(false)} onOpen={show} /></Suspense>}
      {doing && <Suspense fallback={null}><Files doing={doing} narrow={picked.length > 0 || these.length > 0 || !!(by.project || by.who || by.kind || by.late || by.label || by.own || by.find || by.of) || by.state === 'done' || (at.whose && by.mine)} list={picked.length ? picked : list} all={all} onEnd={(brought) => { setDoing(null); if (brought) go({ filter: { ...NO_FILTER, kind: 'problem' }, whose: true }) }} /></Suspense>}
      <Undo all={all} beside={!!open} />
    </>
  )
}

function Views({ value, onChange }: { value: View; onChange: (v: View) => void }) {
  const a = useA()
  return (
    <Track role="group" aria-label={a('View')} className="ml-auto">
      {([['list', a('List'), ListIcon], ['board', a('Board'), Columns3], ['calendar', a('Timeline'), CalendarRange]] as const).map(([v, label, I]) => (
        <button key={v} type="button" aria-pressed={value === v} aria-label={label} title={label} onClick={() => onChange(v)} data-on={value === v} className={part(value === v)}><I aria-hidden size={16} className="lg:hidden" /><span className="hidden lg:inline">{label}</span></button>))}
    </Track>
  )
}

/** Which project, asked every day; and who and what, when they are looked for. */
function Three({ all, filter, set, bare }: { all: All; filter: Filter; set: (f: Partial<Filter>) => void; /** The project alone, in a line, without its name over it. */ bare?: boolean }) {
  const a = useA(), cls = bare ? `h-[34px] max-w-[200px] rounded-[8px] border border-transparent !bg-[var(--soft)] hover:!bg-[var(--soft-2)] px-2.5 text-[13px] font-medium ${ring}` : inputClass
  const one = (label: string, value: string, on: (v: string) => void, options: ReadonlyArray<readonly [string, string]>, none?: string) => {
    const s = <select aria-label={bare ? label : undefined} value={value} onChange={(e) => on(e.target.value)} className={`${cls} ${value ? 'font-medium !border-[var(--accent)]' : ''}`}><option value="">{bare ? a('Every project') : a('Any')}</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}{none && <option value={NONE}>{none}</option>}</select>
    return bare ? s : <Field label={label}>{s}</Field>
  }
  const project = all.projects.length > 1 && one(a('Project'), filter.project, (p) => set({ project: p }), all.projects.map((p) => [p.id, p.name] as const), a('No project'))
  if (bare) return <>{project}</>
  return <>
    {project && <div className="md:hidden">{project}</div>}
    {all.people.length > 1 && one(a('Person'), filter.who, (who) => set({ who, ...(who ? { mine: false } : {}) }), all.people.map((p) => [p.id, p.name] as const), a('Nobody'))}
    {one(a('Kind'), filter.kind, (kind) => set({ kind: kind as Filter['kind'] }), KINDS.map((k) => [k, kindText(a, k)] as const))}
  </>
}

/** What is typed is seen at once; the list follows when the hand stops. */
function Find({ box, value, onChange }: { box: React.RefObject<HTMLInputElement>; value: string; onChange: (v: string) => void }) {
  const a = useA(), [s, setS] = useState(value), told = useRef(value), tell = useRef(onChange); tell.current = onChange
  useEffect(() => { if (value !== told.current) { told.current = value; setS(value) } }, [value])
  useEffect(() => { if (s === told.current) return; const t = setTimeout(() => { told.current = s; tell.current(s) }, 160); return () => clearTimeout(t) }, [s])
  const last = useRef(s); last.current = s
  useEffect(() => () => { if (last.current !== told.current) tell.current(last.current) }, [])
  return <input ref={box} data-autofocus value={s} onChange={(e) => setS(e.target.value)} placeholder={a('Search')} className={`${inputClass} !pl-8`} />
}

const wantedText = (y: Yt, s: Wanted): string => (s === 'ready' ? y('Ready, with nothing in front') : s === 'answer' ? y('Needs an answer') : s === 'person' ? y('Needs a person') : y('Handed in, to be looked at'))
function Filters({ all, filter, set, find, clear, fields, by, setBy }: { fields: readonly OwnField[]; by: string; setBy: (by: string) => void; all: All; filter: Filter; set: (f: Partial<Filter>) => void; find: React.RefObject<HTMLInputElement>; clear: () => void }) {
  const a = useA(), y = useY(), ownSaid = useOwnSaid(fields), labels = useMemo(() => [...new Set(all.entries.flatMap((e) => e.labels))].sort(), [all.entries])
  // What is on is said, and each one goes away with one press.
  const on: Array<readonly [string, Partial<Filter>]> = [
    ...(filter.who ? [[filter.who === NONE ? a('Nobody') : all.name(filter.who), { who: '' }] as const] : []), ...(filter.kind ? [[kindText(a, filter.kind), { kind: '' }] as const] : []), ...(filter.state !== 'open' ? [[filter.state === 'done' ? a('Finished') : a('All'), { state: 'open' }] as const] : []),
    ...(filter.stand ? [[wantedText(y, filter.stand), { stand: '' }] as const] : []), ...(filter.late ? [[a('Only what is late'), { late: false }] as const] : []), ...(filter.label ? [[filter.label, { label: '' }] as const] : []), ...(filter.own ? [[ownSaid(filter.own), { own: '' }] as const] : []), ...(filter.find ? [[`“${filter.find}”`, { find: '' }] as const] : [])]
  return <>
    <Pop label={a('Filter')} width={290} button={({ toggle, ref, open }) => (
      <button id="work-more" ref={ref} type="button" onClick={toggle} aria-expanded={open} className={`h-[var(--tap,40px)] sm:h-[34px] px-3 inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--soft)] text-[13px] font-medium hover:bg-[var(--soft-2)] ${ring}`}><SlidersHorizontal aria-hidden size={15} /><span className="max-sm:sr-only">{a('Filter')}</span>
{filter.project && <span className="md:hidden tabular-nums text-[var(--accent-text)] font-medium">1</span>}</button>)}>
      {() => (
        <div className="p-3 space-y-3 max-h-[min(70vh,560px)] overflow-y-auto">
          <label className="relative block"><span className="sr-only">{a('Search')}</span><Search aria-hidden size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" /><Find box={find} value={filter.find} onChange={(v) => set({ find: v })} /></label>
          <Three all={all} filter={filter} set={set} />
          <Field label={a('Show')}><select value={filter.state} onChange={(e) => set({ state: e.target.value as Filter['state'] })} className={inputClass}><option value="open">{a('Not finished')}</option><option value="done">{a('Finished')}</option><option value="all">{a('All')}</option></select></Field>
          {labels.length > 0 && <Field label={a('Label')}><select value={filter.label} onChange={(e) => set({ label: e.target.value })} className={inputClass}><option value="">{a('Any')}</option>{labels.map((l) => <option key={l}>{l}</option>)}</select></Field>}
          <Field label={y('To be given')}><select value={filter.stand ?? ''} onChange={(e) => set({ stand: e.target.value as Wanted })} className={inputClass}><option value="">{y('Any')}</option>{(['ready', 'answer', 'person', 'handed'] as const).map((s) => <option key={s} value={s}>{wantedText(y, s)}</option>)}</select></Field>
          <label className="flex items-center gap-2.5 min-h-[var(--tap,36px)] sm:min-h-[28px] text-[13px]"><input type="checkbox" checked={filter.late} onChange={(e) => set({ late: e.target.checked })} />{a('Only what is late')}</label>
          <OwnFilter fields={fields} list={all.entries} filter={filter} set={set} by={by} setBy={setBy} />
        </div>)}
    </Pop>
    {on.map(([text, off]) => <button key={text} type="button" onClick={() => set(off)} aria-label={a('Take off “{{name}}”', { name: text })} className={`h-[var(--tap,40px)] sm:h-[34px] pl-3 pr-2 inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-[13px] max-w-[220px] ${ring}`}><span className="truncate">{text}</span><X aria-hidden size={13} className="shrink-0 text-[var(--text-dim)]" /></button>)}
    {on.length > 1 && <button type="button" onClick={clear} className={`h-[var(--tap,40px)] sm:h-[34px] px-1.5 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:underline underline-offset-4 rounded-[6px] ${ring}`}>{a('Clear')}</button>}
  </>
}

function Nothing({ all, filter, narrow, clear }: { all: All; filter: Filter; /** Something outside the filter leaves things out too. */ narrow: boolean; clear: () => void }) {
  const a = useA(), only = filter.mine && !filter.project && !filter.who && !filter.kind && !filter.late && !filter.find && !filter.label && !filter.own && !filter.stand && filter.state === 'open', bare = filter.kind === 'delivery' ? all.entries.filter((e: Entry) => isBare(e)).length : 0
  // Empty because it is all done is good news, and it says so: with this same filter, how many are finished.
  const done = filter.state === 'open' && !filter.late && !filter.stand && !bare && !narrow ? filterEntries(all.entries, { ...filter, state: 'done' }, all.today, all.name).length : 0
  return (
    <div className="py-6 text-[15px]">
      <p>{done > 0 ? a('Everything is finished: {{n}}.', { n: done }) : only ? a('Nothing is waiting for you.') : bare ? a('No delivery is waiting. Versions with nothing written: {{n}}.', { n: bare }) : a('Nothing here with this filter.')}</p>
      <div className="mt-3"><Quiet onClick={clear}>{a('See everything')}</Quiet></div>
    </div>
  )
}

/** What was just done, and the way back. It stays until something else is done, or a while. */
export function Undo({ all, beside }: { all: All; beside: boolean }) {
  const a = useA(), { said, quiet, undo } = all, [held, setHeld] = useState<string | null>(null), took = said?.took ? all.by.get(said.took) : undefined
  // Somebody is saying how long it took: it does not go away from under the hand.
  const hold = !!took && held === took.key, /** On a phone, long words have the line for themselves: what comes last is what matters most. */ two = !!said?.undo && (!!said.next || said.text.length > 60)
  useEffect(() => { if (!said || said.bad || hold) return; const t = setTimeout(quiet, took ? 20_000 : 12_000); return () => clearTimeout(t) }, [said, quiet, hold, !!took]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div role="status" aria-live="polite" className={`fixed z-[45] left-4 right-4 bottom-[calc(72px+var(--dock,0px)+env(safe-area-inset-bottom))] md:bottom-[calc(20px+var(--dock,0px))] flex justify-center pointer-events-none ${beside ? 'lg:right-[460px]' : ''}`}>
      {said && <div key={said.took ?? said.n} className={`pointer-events-auto max-w-[560px] k-said rounded-[12px] bg-[var(--surface)] px-4 py-2 text-[13px] shadow-[var(--float,0_8px_28px_rgba(0,0,0,.24))] ${said.bad ? 'ring-1 ring-[var(--danger)]' : ''}`}>
        <div className={`flex items-center gap-3 ${two ? 'max-sm:flex-wrap max-sm:justify-end max-sm:gap-y-1' : ''}`}><span className={`flex-1 min-w-0 line-clamp-4 [overflow-wrap:anywhere] ${two ? 'max-sm:basis-full max-sm:pt-1' : ''}`}>{said.text}</span>
        {said.next && <button type="button" onClick={() => { const { run } = said.next!; quiet(); run() }} className={`shrink-0 max-w-[45%] truncate min-h-[var(--tap,36px)] sm:min-h-[28px] px-2 font-medium text-[var(--accent-text)] rounded-[6px] hover:underline ${ring}`}>{said.next.text}</button>}
        {said.undo && <button type="button" onClick={undo} className={`shrink-0 min-h-[var(--tap,36px)] sm:min-h-[28px] px-2 font-medium text-[var(--accent-text)] rounded-[6px] hover:underline ${ring}`}>{a('Undo')}</button>}
        <button type="button" onClick={quiet} aria-label={a('Close')} className={`shrink-0 w-[var(--tap,36px)] h-[var(--tap,36px)] sm:w-[28px] sm:h-[28px] -mr-2 grid place-items-center text-[var(--text-dim)] rounded-[6px] ${ring}`}><X aria-hidden size={15} /></button></div>
        {took && <Suspense fallback={null}><div aria-live="off"><Took entry={took} all={all} onHold={() => setHeld(took.key)} /></div></Suspense>}
      </div>}
    </div>
  )
}
