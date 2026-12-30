// What was pressed: a piece, a week, or one of the counts of the day.

import { useMemo, useState } from 'react'
import { ArrowLeft, ChevronRight, X } from 'lucide-react'
import { daysOf, type Shift } from '../../../../lib/workspace/build/against'
import { isoDay, isoOf, type Day } from '../../../../lib/workspace/build/days'
import { OPEN_END, type Build, type Piece } from '../../../../lib/workspace/build/pieces'
import { DONE, GOING, GONE, NOT_YET, stateOf, TAKING } from '../../../../lib/workspace/build/state'
import type { Part } from '../../../../lib/workspace/build/join'
import type { Shown } from '../../../../lib/workspace/build/said'
import type { BuildFile } from '../../../../lib/workspace/build/types'
import type { About } from '../../../../lib/workspace/what/about'
import { fmtInt, Quiet } from '../../ui'
import What from '../../what/What'
import { noun } from '../round/review/say'
import { groupsOf, type Group, type Item } from './groups'
import type { Mark, Pressed, Theirs } from './lanes'
import { Dot } from './LaneRows'
import { sayBasis } from './basis'
import { firstOf, kindOf, nameOf, shortDay, spanText, type Names } from './say'
import { useB } from './strings'
import type { Versus } from './versus'

export type Lit = { /** Of the things of the file: they are lit in the 3D. */ lit?: readonly number[] }
type Listing = Lit & ({ kind: 'state'; s: number } | { kind: 'undated' } | { kind: 'week'; from: Day; to: Day; /** Only of this model. */ of?: string } | { kind: 'moved'; which: 'later' | 'earlier' | 'same' | 'here' | 'there' } | { kind: 'marks'; title: string; marks: readonly Mark[] })
export type Open = Listing | { kind: 'piece'; /** In the things of the file. */ t: number; back?: Listing }
/** Something that was taken on the site (./ThereSide). */
export type OpenThere = { kind: 'there'; id: string } & Lit
interface Props {
  f: BuildFile; shown: Shown; names: Names; day: Day; open: Open; week: { begins: number[]; ends: number[]; down: number[] } | null
  states: Uint8Array; undated: readonly number[]; pieceAt: ReadonlyMap<number, number>; versus: Versus | null; stateNames: Record<number, string>; /** Who says it: "by the plan". Empty when it is what happened. */ basis: string
  about: (t: number) => About; /** The model that a thing is of. */ whose: (t: number) => Part; /** There is more than one. */ several: boolean; /** The line to write on what is pressed (./lanes). */ write?: Theirs['write']; onOpen: (o: Open | null) => void; onDay: (d: Day) => void
}
const PAGE = 60, ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

export default function Side(p: Props) {
  const { t, many, lang } = useB(), { open, f, shown: { build }, names } = p, back = open.kind === 'piece' ? open.back : undefined
  const light = (l: readonly number[] | undefined): void => { if (open.kind !== 'piece') p.onOpen({ ...open, lit: l }) }
  const rows = (list: readonly Item[]): React.ReactNode => <Grouped f={f} build={build} list={list} lit={open.kind === 'piece' ? undefined : open.lit} onLight={light} onPick={(x) => p.onOpen({ kind: 'piece', t: x, back: open.kind === 'piece' ? open.back : open })} />
  const some = (title: string, l: readonly number[]): React.ReactNode => l.length > 0 && <><h3 className="px-4 pt-3 pb-1 text-[13px] text-[var(--text-dim)]">{title} <span className="tabular-nums">{fmtInt(l.length)}</span></h3>{rows(l.map((i) => ({ t: build.pieces[i].t })))}</>
  const moved = (s: Shift): string => (daysOf(s) > 0 ? many('{{n}} day later/{{n}} days later', daysOf(s)) : daysOf(s) < 0 ? many('{{n}} day earlier/{{n}} days earlier', -daysOf(s)) : t('On the same day'))
  let title = '', body: React.ReactNode = null
  if (open.kind === 'piece') { title = nameOf(f, open.t, lang); body = <One {...p} t={open.t} moved={moved} /> }
  else if (open.kind === 'state') { const l = build.pieces.flatMap((x, i) => (p.states[i] === open.s ? [{ t: x.t, more: () => spanText(firstOf(x), x.b0 >= 0 ? x.b1 : x.d1, lang, names) }] : [])); title = p.stateNames[open.s]; body = l.length ? rows(l) : <p className="px-4 py-3 text-[13px] text-[var(--text-dim)]">{t('None on this day.')}</p> }
  else if (open.kind === 'undated') {
    title = t('Without a date')
    body = <><div className="px-4 pb-1 text-[13px] text-[var(--text-dim)] space-y-1">
      <p>{t('Nothing says when they are built. They are not counted as finished nor as missing.')}</p>
      {build.used.length > 0 && <p>{many('{{n}} is used by a task that does not say when it goes up./{{n}} are used by a task that does not say when they go up.', build.used.length)}</p>}
      {build.other.length > 0 && <p>{many('{{n}} is only moved, checked or looked after./{{n}} are only moved, checked or looked after.', build.other.length)}</p>}
      {build.dayless.length > 0 && <p>{p.shown.real ? many('{{n}} has a task, and nobody has said that it has begun./{{n}} have a task, and nobody has said that it has begun.', build.dayless.length) : many('{{n}} has a task without days./{{n}} have a task without days.', build.dayless.length)}</p>}
    </div>{rows(p.undated.map((x) => ({ t: x })))}</>
  } else if (open.kind === 'week') {
    title = names ? names[open.from] ?? '' : spanText(open.from, open.to, lang)
    const w = p.week!; body = w.begins.length + w.ends.length + w.down.length ? names ? rows(w.begins.map((i) => ({ t: build.pieces[i].t }))) : <>{some(t('Begin'), w.begins)}{some(t('End'), w.ends)}{some(t('Begin to be taken down'), w.down)}</> : <p className="px-4 py-3 text-[13px] text-[var(--text-dim)]">{t('Nothing begins or ends this week.')}</p>
  } else if (open.kind === 'marks') {
    title = open.title || many('{{n}} thing here/{{n}} things here', open.marks.length)
    body = <ul className="k-rows [--from:40px]">{open.marks.map((m) => { const d = isoDay(m.day); return <li key={m.id}><button type="button" onClick={m.onPress} className={`k-row flex w-full items-center gap-2.5 min-h-[44px] px-4 py-1.5 text-left text-[13px] hover:bg-[var(--point,var(--surface-2))] ${ring} focus-visible:-outline-offset-2`}><span className="grid place-items-center w-4 shrink-0"><Dot tone={m.tone} /></span><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{m.label}{d !== null && <span className="block text-[12px] text-[var(--text-dim)]">{shortDay(d, lang)}</span>}</span></button></li> })}</ul>
  } else if (p.versus && open.kind === 'moved') {
    const { a, there, file } = p.versus, w = open.which
    title = w === 'later' ? t('Later') : w === 'earlier' ? t('Earlier') : w === 'same' ? t('On the same day') : w === 'here' ? t('Only here') : p.versus.older ? t('Not here any more') : t('Only in {{name}}', { name: p.versus.name })
    body = w === 'there' ? <ul className="px-4 pb-2 text-[13px]">{a.onlyThere.slice(0, 200).map((q) => <li key={q} className="py-1.5 [overflow-wrap:anywhere]">{nameOf(file, there.pieces[q].t, lang)} <span className="block text-[12px] text-[var(--text-dim)]">{kindOf(file, there.pieces[q].t, lang)}</span></li>)}</ul>
      : rows(w === 'here' ? a.onlyHere.map((i) => ({ t: build.pieces[i].t })) : a[w].map((s) => ({ t: build.pieces[s.p].t, more: () => moved(s) })))
  }
  const at = ((): Pressed | null => {
    if (names || !p.write) return null
    if (open.kind === 'week') return { day: isoOf(open.from), to: isoOf(open.to), pieces: [], tasks: [] }
    if (open.kind !== 'piece') return null
    const x = f.things[open.t], i = p.pieceAt.get(open.t)
    return { day: isoOf(p.day), pieces: [{ guid: x.g, name: x.n, model: p.whose(open.t).stream, delivery: p.whose(open.t).delivery }], tasks: i === undefined ? [] : build.pieces[i].tasks.map((k) => f.tasks[k].n).filter(Boolean) }
  })()
  return (
    <SideBox title={title} what={open.kind === 'piece' ? p.about(open.t) : undefined} onBack={back && (() => p.onOpen(back))} onClose={() => p.onOpen(null)}
      sub={p.basis && open.kind !== 'piece' && open.kind !== 'undated' && open.kind !== 'moved' && open.kind !== 'marks' ? p.basis : ''} foot={at && p.write!(at)}>{body}</SideBox>
  )
}

/** The box beside the 3D; on a phone, a sheet from below. There is only one. */
export function SideBox({ title, what, sub, onBack, onClose, foot, children }: { title: string; what?: About; sub?: string; onBack?: () => void; onClose?: () => void; foot?: React.ReactNode; children: React.ReactNode }) {
  const { t } = useB(), icon = `grid place-items-center shrink-0 w-11 h-11 sm:w-8 sm:h-8 rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`
  return (
    <aside data-testid="build-side" aria-label={title || undefined} className="build-side flex flex-col bg-[var(--surface)] border-[var(--border)] max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-[60] max-sm:max-h-[48vh] max-sm:rounded-t-[12px] max-sm:border-t max-sm:shadow-[0_-8px_30px_rgba(0,0,0,.18)] max-sm:pb-[env(safe-area-inset-bottom)] sm:w-[300px] sm:shrink-0 sm:border-l">
      {(title || onClose) && <header className="flex items-start gap-1 pl-4 pr-1.5 pt-2 pb-1">
        {onBack && <button type="button" aria-label={t('Back to the list')} title={t('Back to the list')} onClick={onBack} className={`${icon} -ml-2.5`}><ArrowLeft aria-hidden size={16} /></button>}
        <h2 className="min-w-0 flex-1 pt-2.5 sm:pt-1 text-[15px] leading-snug font-semibold [overflow-wrap:anywhere]">{what ? <What of={what}>{title}</What> : title}</h2>
        {onClose && <button type="button" aria-label={t('Close')} title={t('Close')} onClick={onClose} className={icon}><X aria-hidden size={16} /></button>}
      </header>}
      {sub && <p className="px-4 pb-1 text-[13px] text-[var(--text-dim)]">{sub}</p>}
      <div className="min-h-0 flex-1 overflow-y-auto pb-2">{children}</div>
      {foot && <div className="shrink-0 border-t border-[var(--hair,var(--border))] px-4 py-2.5">{foot}</div>}
    </aside>
  )
}

/** Up to a dozen, each one; more, by kind and task. What is opened is lit in the 3D. */
function Grouped({ f, build, list, lit, onLight, onPick }: { f: BuildFile; build: Build; list: readonly Item[]; lit: readonly number[] | undefined; onLight: (l: readonly number[] | undefined) => void; onPick: (t: number) => void }) {
  const { t, lang } = useB(), [n, setN] = useState(PAGE), groups = useMemo(() => (list.length > 12 ? groupsOf(f, build, list) : []), [f, build, list])
  if (groups.length < 2) return <Rows f={f} list={list} onPick={onPick} />
  const on = (g: Group): boolean => !!lit && lit.length === g.items.length && lit[0] === g.items[0].t && lit[lit.length - 1] === g.items[g.items.length - 1].t
  return <><ul>{groups.slice(0, n).map((g) => <li key={g.key}>
    <button type="button" aria-expanded={on(g)} onClick={() => onLight(on(g) ? undefined : g.items.map((x) => x.t))} className={`flex w-full items-start gap-2 min-h-[44px] px-4 py-2 text-left text-[13px] hover:bg-[var(--surface-2)] ${ring} focus-visible:-outline-offset-2 ${on(g) ? 'font-medium' : ''}`}>
      <ChevronRight aria-hidden size={14} className={`mt-[3px] shrink-0 transition-transform motion-reduce:transition-none ${on(g) ? 'rotate-90' : ''}`} />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="first-letter:uppercase inline-block">{noun(lang, [g.c], g.items.length)}</span>{g.of && <span className="block text-[12px] font-normal text-[var(--text-dim)]">{g.of}</span>}</span><span className="tabular-nums">{fmtInt(g.items.length)}</span></button>
    {on(g) && <div className="pl-4 mb-1 border-l-2 border-[var(--accent)] ml-4"><Rows f={f} list={g.items} onPick={onPick} /></div>}
  </li>)}</ul>{groups.length > n && <div className="px-4 pt-2"><Quiet onClick={() => setN(n + PAGE * 5)}>{t('See more ({{n}})', { n: fmtInt(groups.length - n) })}</Quiet></div>}</>
}

function Rows({ f, list, onPick }: { f: BuildFile; list: readonly Item[]; onPick: (t: number) => void }) {
  const { t, lang } = useB(), [n, setN] = useState(PAGE)
  return <><ul>{list.slice(0, n).map((x) => <li key={x.t}><button type="button" onClick={() => onPick(x.t)} className={`block w-full min-h-[44px] px-4 py-1.5 text-left hover:bg-[var(--surface-2)] ${ring} focus-visible:-outline-offset-2`}><span className="block text-[13px] [overflow-wrap:anywhere]">{nameOf(f, x.t, lang)}</span><span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{x.more?.() ?? kindOf(f, x.t, lang)}</span></button></li>)}</ul>{list.length > n && <div className="px-4 pt-2"><Quiet onClick={() => setN(n + PAGE * 5)}>{t('See more ({{n}})', { n: fmtInt(list.length - n) })}</Quiet></div>}</>
}

/** A piece: how it is that day, its days, its tasks and what they wait for. */
function One({ f, shown: { build }, names, day, t: x, pieceAt, versus, onDay, moved, whose, several }: Props & { t: number; moved: (s: Shift) => string }) {
  const w = useB(), { t, many, lang } = w, part = whose(x), its = part.shown, { from, label } = its ?? { from: 'file' as const, label: '' }, basis = its ? sayBasis(w, its) : '', i = pieceAt.get(x), q: Piece | null = i === undefined ? null : build.pieces[i], shift = i === undefined ? undefined : versus?.a.shifts.find((s) => s.p === i), then = shift && versus?.there.pieces[shift.q]
  const waits = q ? [...new Set(f.waits.flatMap((w) => (q.tasks.includes(w.b) && !q.tasks.includes(w.a) && !f.tasks[w.a].title ? [w.a] : [])))] : []
  const link = `text-left underline decoration-[var(--border-strong,var(--border))] underline-offset-4 hover:decoration-current rounded-[6px] ${ring}`, line = 'px-4 py-1.5 text-[13px]', dim = 'block text-[12px] text-[var(--text-dim)]'
  const go = (d: Day): React.ReactNode => <button type="button" className={`${link} min-h-[28px] tabular-nums`} onClick={() => onDay(d)}>{shortDay(d, lang, names)}</button>
  return (
    <>
      <p className="px-4 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{kindOf(f, x, lang)}{several && ` · ${part.name}`}</p>
      {!q ? <p className={line}>{its && !part.moves ? t('Its model stands still: it does not go with the days.') : t('Nothing says when it is built.')}</p> : <>
        <p className={`${line} font-medium`}>{basis && <span className="block font-normal text-[12px] text-[var(--text-dim)]">{basis}</span>}{{ [NOT_YET]: t('It is not there yet'), [GOING]: t('It is being built'), [DONE]: t('It is finished'), [TAKING]: t('It is being taken down'), [GONE]: t('It has been taken down') }[stateOf(q, day)]}</p>
        {q.b0 >= 0 && <div className={line}><span className={dim}>{names ? t('It is built in') : q.stood ? t('Works on it') : t('It goes up')}</span>{go(q.b0)}{q.b1 !== q.b0 && <> – {q.b1 >= OPEN_END ? t('nobody has said that it ended') : go(q.b1)}</>}</div>}
        {q.d0 >= 0 && <div className={line}><span className={dim}>{t('It is taken down')}</span>{go(q.d0)}{q.d1 !== q.d0 && q.d1 < OPEN_END && <> – {go(q.d1)}</>}</div>}
        {q.via >= 0 && <p className={`${line} text-[var(--text-dim)]`}>{t('It has the days of the whole it is part of: {{name}}.', { name: nameOf(f, q.via, lang) })}</p>}
        {shift && then && <div className={line}><span className={dim}>{versus!.name}</span>{spanText(firstOf(then), then.b0 >= 0 ? then.b1 : then.d1, lang)}<span className="block font-medium">{moved(shift)}</span></div>}
        {q.tasks.length > 0 && <div className={line}><span className={dim}>{q.tasks.length > 1 ? many('It is in {{n}} task: from the first day to the last/It is in {{n}} tasks: from the first day to the last', q.tasks.length) : t('Task')}</span><ul>{q.tasks.slice(0, 12).map((k) => <Task key={k} f={f} k={k} />)}</ul></div>}
        {waits.length > 0 && <div className={line}><span className={dim}>{t('It waits for')}</span><ul>{waits.slice(0, 12).map((k) => <Task key={k} f={f} k={k} />)}</ul>{waits.length > 12 && <span className={dim}>{many('and {{n}} more/and {{n}} more', waits.length - 12)}</span>}</div>}
        {from !== 'file' && <p className={`${line} text-[12px] text-[var(--text-dim)]`}>{from === 'table' ? t('Its days come from the table {{name}}.', { name: label }) : t('It comes from the property {{name}}.', { name: label })}</p>}
      </>}
    </>
  )
}
function Task({ f, k }: { f: BuildFile; k: number }) {
  const { t, lang } = useB(), x = f.tasks[k], say = (s: typeof x.plan): string => (s ? s.s !== null && s.e !== null ? spanText(s.s, s.e, lang) : shortDay((s.s ?? s.e)!, lang) : '')
  return <li className="py-0.5 [overflow-wrap:anywhere]">{x.n || x.code || t('Without a name')}{x.plan && <span className="block text-[12px] text-[var(--text-dim)]">{x.real ? t('Planned: {{days}}', { days: say(x.plan) }) : say(x.plan)}</span>}{x.real && <span className="block text-[12px] text-[var(--text-dim)]">{t('Really: {{days}}', { days: x.real.e === null ? `${say(x.real)} –` : say(x.real) })}</span>}</li>
}
