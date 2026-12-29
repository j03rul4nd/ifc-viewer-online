// The sheets laid on a floor: what is drawn of them, and their list. The last
// one of the list that was laid is the one on top.

import { useEffect, useMemo, useState } from 'react'
import { ChevronUp, FileUp, Trash2 } from 'lucide-react'
import { paperOf, type Paper } from '../../../../lib/evidence/paper'
import { layPairs } from '../../../../lib/evidence/place'
import { straightOf, type StraightPicture } from '../../../../lib/evidence/straight'
import type { Over } from '../../../../lib/evidence/types'
import { localDate } from '../../../../lib/site/local-date'
import { docOf, sinceOf, type Valid } from '../../../../lib/evidence/revisions'
import { isScanFile } from '../../../../lib/evidence/scan'
import { wsLocale } from '../../i18n'
import { inputClass } from '../../ui'
import type { Sheet } from './PlanView'
import { useS } from './strings'
import { metres } from './words'
import CopyLink from '../../links/CopyLink'
import { tiltOf } from '../../../../lib/evidence/tilt'

type SiteT = ReturnType<typeof useS>['t']

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'
const icon = `w-10 h-10 sm:w-8 sm:h-8 grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-30 ${ring}`

/** `gone`: the ones whose file cannot be drawn here. `coming`: the name of one that is still being read. */
export function useSheets(over: readonly Over[]): { sheets: Sheet[]; gone: ReadonlySet<string>; coming: string | null } {
  const [papers, set] = useState<ReadonlyMap<string, Paper | null>>(new Map()), shown = useMemo(() => over.filter((o) => o.on), [over]), key = shown.map((o) => `${o.proof}|${o.page}`).join()
  useEffect(() => {
    let on = true
    for (const o of shown) void paperOf(o.proof, o.name, o.page).then((p) => { if (on) set((m) => new Map(m).set(`${o.proof}|${o.page}`, typeof p === 'string' ? null : p)) })
    return () => { on = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const [straight, setStraight] = useState<ReadonlyMap<string, StraightPicture | null>>(new Map()), leaning = shown.filter((o) => o.tilt), leans = JSON.stringify(leaning.map((o) => [o.proof, o.page, o.pairs, !!papers.get(`${o.proof}|${o.page}`)])), nameOf = (o: Over): string => `${o.proof}|${JSON.stringify(o.pairs)}`
  useEffect(() => {
    let on = true
    for (const o of leaning) { const p = papers.get(`${o.proof}|${o.page}`); if (p?.url) void straightOf(o.proof, p.url, p.tall, o.pairs).then((s) => { if (on) setStraight((m) => new Map(m).set(nameOf(o), s)) }) }
    return () => { on = false }
  }, [leans]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => ({
    sheets: shown.flatMap((o) => { const p = papers.get(`${o.proof}|${o.page}`); if (o.tilt) { const s = straight.get(nameOf(o)); return p && s ? [{ id: o.id, url: s.url, ink: false, tall: s.tall, lines: new Float32Array(0), placement: s.placement, opacity: o.opacity }] : [] } const l = p && layPairs(o.pairs); return p && l ? [{ id: o.id, url: p.url, ink: p.ink, tall: p.tall, lines: p.lines, placement: l.placement, opacity: o.opacity }] : [] }),
    coming: shown.find((o) => { const p = papers.get(`${o.proof}|${o.page}`); return p === undefined || (!!p && !!o.tilt && straight.get(nameOf(o)) === undefined) })?.name ?? null,
    gone: new Set(shown.flatMap((o) => (papers.get(`${o.proof}|${o.page}`) === null ? [o.id] : []))),
  }), [shown, papers, straight])
}

/** A sheet with its versions, and the one that counts on the day that is looked at. */
export interface Chain { all: Over[]; now: Over; doubt: Valid['doubt']; who: Over }

/** Since when it counts, or only the day it was brought. */
export const sinceText = (o: Over, t: SiteT, day: (d: string) => string): string => (o.since ? t('It counts since {{day}}', { day: day(o.since) }) : t('Brought on {{day}}, and its day is not said', { day: day(sinceOf(o)) }))
/** How far off it was laid, when it is enough to put a photo in the wrong place. With two points nothing says it. */
export function offText(o: Over, many: ReturnType<typeof useS>['many'], t: SiteT, lang: string): string {
  if (o.loose || o.pairs.length < 2) return ''
  if (o.fit) return t('A scan. When it was laid, {{n}} % of what stands in it fell on the plan.', { n: Math.floor(o.fit * 100) })
  const off = o.tilt ? tiltOf(o.pairs)?.off : layPairs(o.pairs)?.off
  // Nobody pressed anything: it was kept with the metres it came with.
  if (!off && isScanFile(o) && o.pairs[0].from.x === 0 && o.pairs[0].from.y === 0 && o.pairs[1].from.x === 1) return t('A scan, with the metres it came with.')
  if (!off) return t('Nobody knows how far off it is: one more point says it.')
  const most = Math.max(...off); return most < 0.1 ? '' : many('It is {{m}} off at worst, with {{n}} point/It is {{m}} off at worst, with {{n}} points', o.pairs.length, { m: metres(most, lang) })
}
/** What is not known of the plan of a day. */
export const doubtText = (v: Valid, t: SiteT): string => (v.doubt === 'undated' ? t('Nobody has said since when {{name}} counts: it is written in its versions.', { name: v.who.name }) : t('{{name}} is from after that day: nobody knows with which one they worked.', { name: v.o.name }))

export default function SheetList({ chains, gone, onChange, onSince, onUp, onAgain, onDrop, onNew, onCompare, projectId }: {
  chains: readonly Chain[]; gone: ReadonlySet<string>; /** To all the versions of a sheet. */ onChange: (doc: string, what: Partial<Over>) => void; onSince: (o: Over, day: string) => void
  onUp: (doc: string) => void; onAgain: (o: Over) => void; onDrop: (o: Over) => void; onNew: () => void; onCompare: (a: Over, b: Over) => void; projectId?: string
}) {
  const { t, many } = useS(), lang = wsLocale(), [fade, setFade] = useState<{ id: string; n: number } | null>(null), list = [...chains].reverse(), end = (): void => { if (fade) { onChange(fade.id, { opacity: fade.n }); setFade(null) } }
  const day = (d: string): string => new Date(`${d}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }), text = 'text-[var(--accent)] hover:underline min-h-[36px] sm:min-h-[28px]'
  return (
    <div data-testid="site-sheets-list">
      <p className="text-[13px] font-medium text-[var(--text-dim)]">{t('On this floor')}</p>
      <ul>{list.map(({ all, now: o }, i) => { const doc = docOf(o), at = all.indexOf(o), before = all[at - 1]; return (
        <li key={doc} className="py-1">
          <div className="flex items-center gap-1"><label className="flex-1 min-w-0 flex items-center gap-2.5 min-h-[40px] sm:min-h-[32px] text-[14px] cursor-pointer"><input type="checkbox" checked={o.on} onChange={() => onChange(doc, { on: !o.on })} className="accent-[var(--accent)] w-4 h-4 shrink-0" /><span className="truncate" title={o.name}>{o.name}{o.page > 1 ? ` · ${o.page}` : ''}</span></label>
            {list.length > 1 && <button type="button" disabled={!i} onClick={() => onUp(doc)} aria-label={t('Bring {{name}} up', { name: o.name })} title={t('Bring {{name}} up', { name: o.name })} className={icon}><ChevronUp size={15} aria-hidden /></button>}
            {projectId && <CopyLink row of={{ kind: 'plan', project: projectId, id: o.id }} name={o.name} facts={[o.storey]} />}
            <button type="button" onClick={() => onDrop(o)} aria-label={t('Take {{name}} away', { name: o.name })} title={t('Take {{name}} away', { name: o.name })} className={icon}><Trash2 size={14} aria-hidden /></button></div>
          {o.tilt && <p className="pl-[26px] text-[12.5px] text-[var(--text-dim)]">{t('Straightened from a photo')}</p>}
          {offText(o, many, t, lang) && <p data-testid="site-sheet-off" className="pl-[26px] text-[12.5px] text-[var(--text-dim)]">{offText(o, many, t, lang)}</p>}
          {gone.has(o.id) ? <p className="pl-[26px] text-[12.5px] text-[var(--danger)]">{t('Its file is not in this browser.')}</p> : o.on && <div className="flex items-center gap-3 pl-[26px]"><input type="range" min={10} max={100} step={5} aria-label={t('Strength of {{name}}', { name: o.name })} value={Math.round((fade?.id === doc ? fade.n : o.opacity) * 100)} onChange={(e) => setFade({ id: doc, n: Number(e.target.value) / 100 })} onPointerUp={end} onKeyUp={end} onBlur={end} className="flex-1 min-w-0 accent-[var(--accent)]" /><button type="button" onClick={() => onAgain(o)} className={`shrink-0 text-[13px] ${text}`}>{t('Move it')}</button></div>}
          {all.length < 2 && isScanFile(o) && <label className="flex flex-wrap items-center gap-x-2 pl-[26px] text-[12.5px] text-[var(--text-dim)]">{t('Scanned on')}<input type="date" data-testid="site-scan-day" value={o.since ?? ''} max={localDate()} onChange={(e) => { if (e.target.value && e.target.value <= localDate()) onSince(o, e.target.value) }} className={`${inputClass} !w-auto !h-[36px] sm:!h-[28px] !px-1.5 !text-[12.5px]`} /></label>}
          {all.length > 1 && <details data-testid="site-versions" className="pl-[26px] text-[13px]">
            <summary className="cursor-pointer min-h-[36px] sm:min-h-[28px] py-1 text-[var(--text-dim)]">{many('{{n}} version/{{n}} versions', all.length)} · {sinceText(o, t, day)}</summary>
            <ul>{[...all].reverse().map((v) => <li key={v.id} className="py-1.5 border-t border-[var(--border)]">
              <div className="flex items-center gap-1"><span className={`flex-1 min-w-0 truncate ${v === o ? 'font-medium' : ''}`} title={v.name}>{v.name}</span>{v !== o && <button type="button" onClick={() => onDrop(v)} aria-label={t('Take {{name}} away', { name: v.name })} title={t('Take {{name}} away', { name: v.name })} className={icon}><Trash2 size={13} aria-hidden /></button>}</div>
              <label className="flex items-center gap-2 text-[12.5px] text-[var(--text-dim)]">{t('It counts since')}<input type="date" required value={v.since ?? ''} max="2099-12-31" onChange={(e) => { if (e.target.value) onSince(v, e.target.value) }} aria-label={t('Day from which {{name}} counts', { name: v.name })} className={`${inputClass} !w-auto !h-[36px] sm:!h-[28px] !px-1.5 !text-[12.5px]`} /></label>
            </li>)}</ul>
          </details>}
          {before && <button type="button" data-testid="site-compare-open" onClick={() => onCompare(before, o)} className={`pl-[26px] text-[13px] ${text}`}>{t('Compare with the one before')}</button>}
        </li>) })}</ul>
      <button type="button" onClick={onNew} data-testid="site-lay-new" className={`mt-1 w-full inline-flex items-center gap-2 min-h-[40px] sm:min-h-[34px] text-[14px] text-[var(--accent)] hover:underline rounded-[6px] ${ring}`}><FileUp size={15} aria-hidden />{t('Lay a plan')}</button>
    </div>
  )
}
