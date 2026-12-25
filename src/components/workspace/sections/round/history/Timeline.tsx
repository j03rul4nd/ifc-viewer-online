// What a discipline has gone through: its versions and what was decided about
// them, one dated thing after another, the newest first. It answers "what did
// each version bring?", and two of them are chosen here to be compared. One line
// each; the rest of a thing is under it when it is pressed.

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Dialog, Primary, Quiet, fmtInt, inputClass } from '../../../ui'
import { shortDay } from '../../../dates'
import { useTx, wsLocale } from '../../../i18n'
import { useLog } from '../../../../../lib/workspace/decide/log'
import { publishedIn, useGateLog } from '../../../../../lib/workspace/projects/gate'
import { isOption } from '../../../../../lib/workspace/projects/lines'
import { inStream, previous, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import { neighbours } from '../../../../../lib/workspace/round/free'
import { getRound } from '../../../../../lib/workspace/round/store'
import { openWorkspace } from '../../MyChecklist'
import ScoreHistory from '../../projects/ScoreHistory'
import { useJ } from '../../projects/strings'
import { useAgainEnded } from '../again'
import RoundAction from '../RoundAction'
import { OtherMark, type Marks } from '../RoundMarks'
import { useLines } from '../session'
import { many, useR } from '../strings'
import { roundPath } from '../view'
import { chainText } from '../words'
import { comparePath } from './place'
import Stop from './Stop'
import { useH } from './strings'
import { broughtBy, chainsOf, pick, stopsOf, type Brought, type StopOf } from './timeline'
import { aboutText, broughtText, toldText, whatText, whoOf, type Said } from './words'

const SHOW = 5, MORE = 20
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

/** Address of the comparison of two versions: the round there is when one comes right after the other. */
export function pathOf(p: Project, a: string, b: string): string { const d = neighbours(p, a, b); return d ? roundPath(p.id, d.id) : comparePath(p.id, a, b) }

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

const line = `w-full text-left flex items-start gap-3 min-h-[44px] py-2.5 rounded-[6px] hover:bg-[var(--surface-2)] -ml-2 pl-2 pr-2 ${ring}`

export default function Timeline({ project: p, marks, onLook }: { project: Project; marks: Marks; onLook: (id: string) => void }) {
  const h = useH(), r = useR(), j = useJ(), tx = useTx(), lang = wsLocale(), said: Said = { h, r, lang }, log = useLog(p.id), gates = useGateLog(), head = useId()
  const chains = chainsOf(p), [wanted, setOnly] = useState(''), only = chains.includes(wanted) ? wanted : chains[0] ?? ''
  const [n, setN] = useState(SHOW), [open, setOpen] = useState<string | null>(null), [two, setTwo] = useState<string[] | null>(null), [chart, setChart] = useState(false), box = useRef<HTMLElement>(null)
  const versions = inStream(p, only), stops = useMemo(() => stopsOf(p, only, log === 'loading' ? [] : log.lines), [p, only, log])
  // So many versions, with everything that happened among them.
  const nth = [...versions].reverse()[n - 1], cut = nth ? stops.findIndex((s) => s.key === nth.id) + 1 : stops.length, seen = (versions.length > n ? stops.slice(0, cut) : stops).filter((s) => !two || s.kind === 'version')
  const brought = useBrought(p, seen.flatMap((s) => (s.kind === 'version' ? [s.d] : []))), out = publishedIn(gates, p, only)?.d.id
  const quit = (): void => { setTwo(null); requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('[data-choose] button')?.focus()) }
  const start = (id: string): void => { setTwo([id]); setOpen(null); requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('input[type="checkbox"]:not(:checked)')?.focus()) }
  const label = (id: string): string => versions.find((d) => d.id === id)?.label ?? '', chosen = two?.length === 2 ? [...two].sort((a, b) => versions.findIndex((d) => d.id === a) - versions.findIndex((d) => d.id === b)) : null

  const version = ({ d }: StopOf<'version'>): ReactNode => {
    const b = brought.get(d.id), before = previous(p, d.id), gap = b?.is === 'gap', is = open === d.id, on = !!two?.includes(d.id)
    const says = <span className="flex-1 min-w-0">
      <span className="flex flex-wrap items-baseline gap-x-2.5"><span className="text-[14.5px] font-semibold">{d.label}</span><span className="text-[12.5px] text-[var(--text-dim)]">{shortDay(d.at)}</span>{out === d.id && <span className="text-[12px] text-[var(--ok)]">{j('Published')}</span>}</span>
      <span className="block mt-0.5 min-h-[1.45em] text-[13.5px] leading-[1.45] text-[var(--text-dim)] [overflow-wrap:anywhere]" data-testid="brought" aria-busy={!b || undefined}>{b ? broughtText(said, b, before?.label ?? '', d.label) : ''}</span>
    </span>
    if (two) return <label className={`${line} cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus-ring)] ${on ? 'bg-[var(--surface-2)]' : ''}`}><input type="checkbox" checked={on} onChange={() => setTwo(pick(two, d.id))} className="mt-1 w-[18px] h-[18px] accent-[var(--accent)]" />{says}</label>
    return <>
      <button type="button" aria-expanded={is} onClick={() => setOpen(is ? null : d.id)} className={line}>{says}<ChevronDown aria-hidden size={16} className={`mt-1 shrink-0 text-[var(--text-faint)] motion-safe:transition-transform ${is ? 'rotate-180' : ''}`} /></button>
      {marks.get(d.id) === 'other' && <OtherMark project={p} deliveryId={d.id} label={d.label} />}
      {is && <div className="pb-3 pt-1" data-testid="history-open">
        <p className="text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{d.fileName}</p>
        {d.note && <p className="mt-1 text-[13px] [overflow-wrap:anywhere]">{d.note}</p>}
        <p className="mt-1 text-[13px] text-[var(--text-dim)]">{many(h('{{n}} problem in all/{{n}} problems in all'), d.total, lang)}{' · '}{versions.length > 1 && !isOption(only) ? <button type="button" onClick={() => setChart(true)} className={`min-h-[44px] sm:min-h-0 underline decoration-[var(--border-strong)] underline-offset-[3px] hover:text-[var(--text)] rounded-[4px] ${ring}`}>{h('Score {{n}}', { n: d.score })}</button> : h('Score {{n}}', { n: d.score })}</p>
        <div className="mt-2 flex flex-wrap gap-2 [&_button]:min-h-[44px] sm:[&_button]:min-h-[32px]">
          <RoundAction project={p} d={d} compare={null}>
            {versions.length > 1 && <Quiet onClick={() => start(d.id)}>{h('Compare {{a}} with another one', { a: d.label })}</Quiet>}
            <Quiet onClick={() => onLook(d.id)}>{j('Details')}</Quiet>
          </RoundAction>
        </div>
        {gap && b.why === 'no-file' && before && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{r('Without it, we cannot see what changed in the model.')}</p>}
      </div>}
    </>
  }
  const decisions = (s: StopOf<'decisions'>): ReactNode => {
    const is = open === s.key, who = whoOf(s.lines)
    return <>
      <button type="button" aria-expanded={is} onClick={() => setOpen(is ? null : s.key)} className={`${line} text-[13px]`}>
        <span className="flex-1 min-w-0 [overflow-wrap:anywhere] pt-0.5"><span>{toldText(said, s.lines, s.back, s.over)}</span><span className="text-[var(--text-dim)]">{who && ` · ${who}`}{s.gone && ` · ${h('{{label}}, a version that was taken away', { label: s.label })}`}</span></span>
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
        <h2 id={head} className="basis-full sm:basis-0 sm:flex-1 min-w-0 text-[16px] font-semibold">{two ? h('Choose two versions') : r('Versions')} {!two && <span className="font-normal text-[var(--text-dim)] tabular-nums">{fmtInt(versions.length)}</span>}</h2>
        {chains.length > 1 && !two && <select aria-label={r('Which discipline')} className={`${inputClass} !w-auto max-w-full !h-[44px] sm:!h-[34px]`} value={only} onChange={(e) => { setOnly(e.target.value); setN(SHOW); setOpen(null) }}>
          {chains.map((s) => <option key={s} value={s}>{chainText(r, p, { stream: s }) || r('No discipline')}</option>)}
        </select>}
        {versions.length > 2 && !two && <span data-choose><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => start(versions[versions.length - 1].id)}>{h('Compare two versions')}</Quiet></span>}
      </div>
      {log !== 'loading' && !log.ok && <p className="mb-2 text-[13px] text-[var(--text-dim)]">{h('What was decided could not be read in this browser.')}</p>}
      <ol onKeyDown={two ? (e) => { if (e.key === 'Escape') quit() } : undefined}>
        {seen.map((s, i) => <Stop key={s.key} last={i === seen.length - 1} mark={s.kind === 'decisions' ? 'small' : brought.get(s.d.id)?.is === 'gap' ? 'gap' : 'full'}>{s.kind === 'version' ? version(s) : decisions(s)}</Stop>)}
      </ol>
      {versions.length > n && <Quiet className="mt-3 !h-[44px] sm:!h-[34px]" onClick={() => setN(n + MORE)}>{r('Show more ({{n}})', { n: fmtInt(versions.length - n) })}</Quiet>}
      {two && <div className="sticky bottom-0 z-10 -mx-1 px-1 py-3 flex flex-wrap items-center gap-2 bg-[var(--bg)] border-t border-[var(--border)]" data-testid="history-choose">
        <Primary className="!h-[44px] sm:!h-[38px]" disabled={!chosen} onClick={() => chosen && openWorkspace(pathOf(p, chosen[0], chosen[1]))}>{chosen ? h('Compare {{a}} with {{b}}', { a: label(chosen[0]), b: label(chosen[1]) }) : two.length ? h('Choose one more') : h('Choose two versions')}</Primary>
        <Quiet className="!h-[44px] sm:!h-[38px]" onClick={quit}>{tx('Cancel')}</Quiet>
      </div>}
      {chart && <Dialog size="lg" title={r('The score, version by version')} onClose={() => setChart(false)}><ScoreHistory project={{ ...p, deliveries: versions }} onOpen={(id) => { setChart(false); onLook(id) }} nameOf={(s) => chainText(r, p, { stream: s })} /></Dialog>}
    </section>
  )
}
