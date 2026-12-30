// What a discipline has gone through: its versions and what was decided about
// them, one dated thing after another, the newest first. It answers "what did
// each version bring?", and two of them are chosen here to be compared. One line
// each; the rest of a thing is under it when it is pressed.

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import What from '../../../what/What'
import { Dialog, Primary, Quiet, fmtInt, inputClass } from '../../../ui'
import { shortDay } from '../../../dates'
import { useTx, wsLocale } from '../../../i18n'
import { useLog } from '../../../../../lib/workspace/decide/log'
import { publishedIn, useGateLog } from '../../../../../lib/workspace/projects/gate'
import { lineParts } from '../../../../../lib/workspace/projects/lines'
import { NOT_WRITTEN } from '../../../../../lib/workspace/round-send/rule-words'
import { inStream, previous, problemsIn, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import { getRound } from '../../../../../lib/workspace/round/store'
import { openWorkspace } from '../../MyChecklist'
import ScoreHistory from '../../projects/ScoreHistory'
import { isKept, letGo } from '../../../figures/kept'
import { useJ } from '../../projects/strings'
import { useAgainEnded } from '../again'
import { CompareVersion } from '../ask/CompareWith'
import { AsideLine, OptionLine } from '../options/InHistory'
import { wasOption } from '../options/lanes'
import { useO } from '../options/strings'
import { letterText } from '../options/words'
import RoundAction from '../RoundAction'
import { OtherMark, type Marks } from '../RoundMarks'
import { useLines } from '../session'
import { many, useR } from '../strings'
import { chainText } from '../words'
import { comparePath, severalPath } from './place'
import Mark from './Stop'
import { useH } from './strings'
import Cover from '../../../../covers/Cover'
import Hint from '../../../../covers/Hint'
import Changed from '../../../kit/seen/Changed'
import { changedPath } from '../view'
import { broughtBy, chainsOf, pick, stopsOf, type Brought, type Stop, type StopOf } from './timeline-stops'
import { aboutText, broughtText, toldText, whatText, whoOf, type Said } from './words'

const SHOW = 5, MORE = 20
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

/** The versions being compared now, and a number that changes when one ends. */
export function useMaking(): { now: ReadonlySet<string>; ended: number } {
  const lines = useLines(), ended = lines.filter((l) => l.state === 'done').length + useAgainEnded()
  const ids = lines.flatMap((l) => (l.make && l.state !== 'done' && l.state !== 'failed' ? [l.make] : [])).join()
  return { now: useMemo(() => new Set(ids.split(',').filter(Boolean)), [ids]), ended }
}

/** Read when they are shown, and only what is said of them is kept. A version that is not here is still being read. */
function useBrought(p: Project, list: readonly Delivery[]): ReadonlyMap<string, Brought> {
  const [all, set] = useState<ReadonlyMap<string, Brought>>(new Map()), { now, ended } = useMaking(), ids = list.map((d) => d.id).join()
  useEffect(() => {
    let live = true
    void (async () => {
      const out = new Map<string, Brought>()
      for (const id of ids.split(',').filter(Boolean)) { const d = p.deliveries.find((x) => x.id === id), r = d ? await getRound(id).catch(() => null) : null; if (!live) return; if (d) out.set(id, broughtBy(p, d, r, now.has(id))) }
      set(out)
    })()
    return () => { live = false }
  }, [ids, p, now, ended])
  return all
}

/** What it brought, painted, once somebody has worked it out; if not, how it is. */
const Seen = ({ p, d, painted, ...more }: { p: Project; d: Delivery; painted: boolean; size: 'sm' | 'md'; className?: string }) => { const whole = <Cover of={{ kind: 'version', project: p, delivery: d }} {...more} />; return painted ? <Cover of={{ kind: 'changes', project: p, delivery: d }} {...more} says={more.size === 'md'} otherwise={whole} /> : whole }

const line = `w-full text-left flex items-start gap-3 min-h-[44px] py-2.5 rounded-[6px] hover:bg-[var(--surface-2)] -ml-2 pl-2 pr-2 ${ring}`

export default function Timeline({ project: p, marks, onLook }: { project: Project; marks: Marks; onLook: (id: string) => void }) {
  const h = useH(), r = useR(), j = useJ(), o = useO(), tx = useTx(), lang = wsLocale(), said: Said = { h, r, lang }, log = useLog(p.id), gates = useGateLog(), head = useId()
  const chains = chainsOf(p), asked = chains.find((s) => isKept(`score.${s}`)), [wanted, setOnly] = useState(asked ?? ''), only = chains.includes(wanted) ? wanted : chains[0] ?? ''
  const [n, setN] = useState(SHOW), [open, setOpen] = useState<string | null>(null), [two, setTwo] = useState<string[] | null>(null), [chart, setChart] = useState(asked !== undefined), box = useRef<HTMLElement>(null)
  const versions = inStream(p, only), stops = useMemo(() => stopsOf(p, only, log === 'loading' ? [] : log.lines), [p, only, log])
  // So many versions, with everything that happened among them.
  const nth = [...versions].reverse()[n - 1], cut = nth ? stops.findIndex((s) => s.key === nth.id) + 1 : stops.length, seen = (versions.length > n ? stops.slice(0, cut) : stops).filter((s) => !two || s.kind === 'version')
  const brought = useBrought(p, seen.flatMap((s) => (s.kind === 'version' || s.kind === 'option' ? [s.d] : []))), out = publishedIn(gates, p, only)?.d.id
  const quit = (): void => { setTwo(null); requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('[data-choose] button')?.focus()) }
  const start = (id: string): void => { setTwo([id]); setOpen(null); requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('input[type="checkbox"]:not(:checked)')?.focus()) }
  const label = (id: string): string => versions.find((d) => d.id === id)?.label ?? '', chosen = two && two.length > 1 ? [...two].sort((a, b) => versions.findIndex((d) => d.id === a) - versions.findIndex((d) => d.id === b)) : null

  /** What a version has under it when it is open, one of an option too. */
  const inside = (d: Delivery, option = false): ReactNode => {
    const b = brought.get(d.id), before = previous(p, d.id)
    return <>
      <div data-cover-card data-plays className="max-w-[440px] mb-3"><Seen p={p} d={d} painted={!!before} size="md" /></div>
      {!option && b?.is === 'compared' && <p data-testid="brought" className="mb-2 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{broughtText(said, b, before?.label ?? '', d.label)}</p>}
      {option && b && <p className="mb-1 text-[13px] [overflow-wrap:anywhere]">{before ? `${r('compared with {{before}}', { before: before.label })}: ` : ''}{broughtText(said, b, before?.label ?? '', d.label)}</p>}
      <p className="text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]"><What of={{ kind: 'version', project: p, delivery: d }}>{d.fileName}</What></p>
      {d.note && <p className="mt-1 text-[13px] [overflow-wrap:anywhere]">{d.note}</p>}
      <p className="mt-1 text-[13px] text-[var(--text-dim)]">{many(h('{{n}} problem in all/{{n}} problems in all'), problemsIn(d), lang)}{Object.entries(d.byRule ?? {}).some(([k, n]) => n > 0 && (NOT_WRITTEN.has(k) || k === 'RULE_DUPLICATE_NAME')) && ` (${h('also missing information and repeated names')})`}{' · '}{versions.length > 1 && !option ? <button type="button" onClick={() => setChart(true)} className={`min-h-[44px] sm:min-h-0 underline decoration-[var(--border-strong)] underline-offset-[3px] hover:text-[var(--text)] rounded-[6px] ${ring}`}>{h('Score {{n}}', { n: d.score })}</button> : h('Score {{n}}', { n: d.score })}</p>
      <div className="mt-2 flex flex-wrap gap-2 [&_button]:min-h-[44px] sm:[&_button]:min-h-[32px]">
        <RoundAction project={p} d={d} compare={null}>
          <CompareVersion project={p} d={d} />
          <Quiet onClick={() => onLook(d.id)}>{j('Details')}</Quiet>
        </RoundAction>
      </div>
      {b?.is === 'gap' && b.why === 'no-file' && before && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{r('Without it, we cannot see what changed in the model.')}</p>}
    </>
  }
  const version = ({ d }: StopOf<'version'>): ReactNode => {
    const b = brought.get(d.id), before = previous(p, d.id), is = open === d.id, on = !!two?.includes(d.id), was = lineParts(wasOption(p, d))
    // Its three marks are pressed one by one, and everywhere else the line opens.
    const seen = !two && b?.is === 'compared' && ((b.marks && b.marks.added + b.marks.changed + b.marks.removed > 0) || (b.step && b.new + b.fixed + b.gone > 0)) ? b : null, whole = seen && [seen.turn ? h('All of it turned {{deg}}', { deg: `${seen.turn.toLocaleString(lang, { maximumFractionDigits: 1 })}°` }) : '', seen.moved ? h('All of it moved {{d}} m', { d: seen.moved.toLocaleString(lang, { maximumFractionDigits: 2 }) }) : '', seen.built === 0 && seen.changed > 0 ? many(h('{{n}} with other data/{{n}} with other data'), seen.changed, lang) : ''].filter(Boolean).join(' · ')
    const says = <><Seen p={p} d={d} painted={!!before} size="sm" className="mt-0.5" /><span className="flex-1 min-w-0">
      <span className="flex flex-wrap items-baseline gap-x-2.5"><span className="text-[15px] font-semibold">{d.label}</span><span className="text-[13px] text-[var(--text-dim)]">{shortDay(d.at)}</span>{out === d.id && <span className="text-[12px] text-[var(--ok)]">{j('Published')}</span>}{was && <span className="text-[13px] text-[var(--text-dim)]" data-testid="was-option">{o('it was {{option}}', { option: letterText(r, was) })}</span>}</span>
      {!seen && <span className="block mt-0.5 min-h-[1.45em] text-[13px] leading-[1.45] text-[var(--text-dim)] [overflow-wrap:anywhere]" data-testid="brought" aria-busy={!b || undefined}>{b ? broughtText(said, b, before?.label ?? '', d.label) : ''}</span>}
    </span></>
    if (two) return <label data-cover-card className={`${line} cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus-ring)] ${on ? 'bg-[var(--chosen,var(--surface-2))]' : ''}`}><input type="checkbox" checked={on} onChange={() => setTwo(pick(two, d.id))} className="mt-1 w-[18px] h-[18px] accent-[var(--accent)]" />{says}</label>
    return <>
      <div data-cover-card className="relative">
        <button type="button" aria-expanded={is} onClick={() => setOpen(is ? null : d.id)} className={`${line} ${seen ? '!pb-0 !min-h-0 !bg-transparent after:absolute after:inset-0 after:-left-2 after:rounded-[6px] after:content-[""] hover:after:bg-[var(--point)]' : ''}`}>{says}<ChevronDown aria-hidden size={16} className={`mt-1 shrink-0 text-[var(--text-faint)] motion-safe:transition-transform ${is ? 'rotate-180' : ''}`} /></button>
        {seen && <Changed marks={seen.marks} step={seen.step} note={whole || undefined} full={is} onGo={(to) => openWorkspace(changedPath(p.id, d.id, to))} className="-mt-[22px] ml-[84px] pb-1.5" />}
      </div>
      {marks.get(d.id) === 'other' && <OtherMark project={p} deliveryId={d.id} label={d.label} />}
      {is && <div className="pb-3 pt-1" data-testid="history-open">{inside(d)}</div>}
    </>
  }
  const drawn = (s: Stop): ReactNode => {
    const is = open === s.key, onOpen = (): void => setOpen(is ? null : s.key)
    return s.kind === 'version' ? version(s) : s.kind === 'decisions' ? decisions(s) : s.kind === 'aside' ? <AsideLine project={p} streams={s.streams} open={is} onOpen={onOpen} />
      : <OptionLine project={p} stream={s.stream} d={s.d} nth={s.nth} open={is} onOpen={onOpen}>{inside(s.d, true)}</OptionLine>
  }
  const decisions = (s: StopOf<'decisions'>): ReactNode => {
    const is = open === s.key, who = whoOf(s.lines)
    return <>
      <button type="button" aria-expanded={is} onClick={() => setOpen(is ? null : s.key)} className={`${line} text-[13px]`}>
        <span className="flex-1 min-w-0 [overflow-wrap:anywhere] pt-0.5"><span>{s.of !== undefined && `${s.label}: `}{toldText(said, s.lines, s.back, s.over)}</span><span className="text-[var(--text-dim)]">{who && ` · ${who}`}{s.gone && ` · ${h('{{label}}, a version that was taken away', { label: s.label })}`}</span></span>
        <ChevronDown aria-hidden size={16} className={`mt-0.5 shrink-0 text-[var(--text-faint)] motion-safe:transition-transform ${is ? 'rotate-180' : ''}`} />
      </button>
      {is && <ul className="pb-3 space-y-2.5 text-[13px]" data-testid="history-open">
        {[...s.lines].reverse().slice(0, 12).map((d) => <li key={d.id} className="[overflow-wrap:anywhere]"><span className="font-medium">{whatText(h, d)}</span>{d.why && <> «{d.why}»</>}<span className="block text-[var(--text-dim)]">{[s.over.has(d.id) && h('Another decision took its place'), aboutText(lang, d.prints), d.by, shortDay(d.at)].filter(Boolean).join(' · ')}</span></li>)}
        {s.lines.length > 12 && <li className="text-[var(--text-dim)]">{h('and {{n}} more', { n: fmtInt(s.lines.length - 12) })}</li>}
      </ul>}
    </>
  }

  return (
    <section ref={box} aria-labelledby={head} className="mt-10" data-testid="history">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-2">
        <h2 id={head} className="basis-full sm:basis-0 sm:flex-1 min-w-0 text-[15px] font-semibold">{two ? h('Choose from two to four versions') : r('Versions')} {!two && <span className="font-normal text-[var(--text-dim)] tabular-nums">{fmtInt(versions.length)}</span>}</h2>
        {chains.length > 1 && !two && <select aria-label={r('Which discipline')} className={`${inputClass} !w-auto max-w-full !h-[44px] sm:!h-[34px]`} value={only} onChange={(e) => { setOnly(e.target.value); setN(SHOW); setOpen(null) }}>
          {chains.map((s) => <option key={s} value={s}>{chainText(r, p, { stream: s }) || r('No discipline')}</option>)}
        </select>}
        {versions.length > 2 && !two && <span data-choose><Hint id="compare" project={p} side="left"><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => start(versions[versions.length - 1].id)}>{h('Compare versions')}</Quiet></Hint></span>}
        {chains.length > 1 && p.deliveries.length > chains.length && !two && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(severalPath(p.id))}>{h('Several models, by days')}</Quiet>}
      </div>
      {log !== 'loading' && !log.ok && <p className="mb-2 text-[13px] text-[var(--text-dim)]">{h('What was decided could not be read in this browser.')}</p>}
      <ol onKeyDown={two ? (e) => { if (e.key === 'Escape') quit() } : undefined}>
        {seen.map((s, i) => <Mark key={s.key} last={i === seen.length - 1} beside={s.kind === 'option' || s.kind === 'aside' || (s.kind === 'decisions' && s.of !== undefined)} mark={s.kind === 'decisions' || s.kind === 'aside' ? 'small' : s.kind === 'version' && brought.get(s.d.id)?.is === 'gap' ? 'gap' : 'full'}>{drawn(s)}</Mark>)}
      </ol>
      {versions.length > n && <Quiet className="mt-3 !h-[44px] sm:!h-[34px]" onClick={() => setN(n + MORE)}>{r('Show more ({{n}})', { n: fmtInt(versions.length - n) })}</Quiet>}
      {two && <div className="sticky bottom-0 z-10 -mx-1 px-1 py-3 flex flex-wrap items-center gap-2 bg-[var(--bg)] border-t border-[var(--border)]" data-testid="history-choose">
        <Primary className="!h-[44px] sm:!h-[38px]" disabled={!chosen} onClick={() => chosen && openWorkspace(chosen.length > 2 ? severalPath(p.id, { about: [only], of: chosen }) : comparePath(p.id, chosen[0], chosen[1]))}>{chosen && chosen.length > 2 ? h('Compare the {{n}} at once', { n: chosen.length }) : chosen ? h('Compare {{a}} with {{b}}', { a: label(chosen[0]), b: label(chosen[1]) }) : two.length ? h('Choose one more') : h('Choose from two to four versions')}</Primary>
        <Quiet className="!h-[44px] sm:!h-[38px]" onClick={quit}>{tx('Cancel')}</Quiet>
      </div>}
      {chart && <Dialog size="lg" title={r('The score, version by version')} onClose={() => { letGo(); setChart(false) }}><ScoreHistory bare project={{ ...p, deliveries: versions }} onOpen={(id) => { setChart(false); onLook(id) }} nameOf={(s) => chainText(r, p, { stream: s })} /></Dialog>}
    </section>
  )
}
