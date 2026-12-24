// The sheets laid on a floor: what is drawn of them, and their list. The last
// one of the list that was laid is the one on top.

import { useEffect, useMemo, useState } from 'react'
import { ChevronUp, FileUp, Trash2 } from 'lucide-react'
import { paperOf, type Paper } from '../../../../lib/evidence/paper'
import { layPairs } from '../../../../lib/evidence/place'
import { straightOf, type StraightPicture } from '../../../../lib/evidence/straight'
import type { Over } from '../../../../lib/evidence/types'
import type { Sheet } from './PlanView'
import { useS } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'
const icon = `w-10 h-10 sm:w-8 sm:h-8 grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-30 ${ring}`

/** `gone`: the ones whose file cannot be drawn here. */
export function useSheets(over: readonly Over[]): { sheets: Sheet[]; gone: ReadonlySet<string> } {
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
    gone: new Set(shown.flatMap((o) => (papers.get(`${o.proof}|${o.page}`) === null ? [o.id] : []))),
  }), [shown, papers, straight])
}

export default function SheetList({ over, gone, onChange, onUp, onAgain, onDrop, onNew }: { over: readonly Over[]; gone: ReadonlySet<string>; onChange: (id: string, what: Partial<Over>) => void; onUp: (id: string) => void; onAgain: (o: Over) => void; onDrop: (o: Over) => void; onNew: () => void }) {
  const { t } = useS(), [fade, setFade] = useState<{ id: string; n: number } | null>(null), list = [...over].reverse(), end = (): void => { if (fade) { onChange(fade.id, { opacity: fade.n }); setFade(null) } }
  return (
    <div data-testid="site-sheets-list">
      <p className="text-[13px] font-medium text-[var(--text-dim)]">{t('On this floor')}</p>
      <ul>{list.map((o, i) => (
        <li key={o.id} className="py-1">
          <div className="flex items-center gap-1"><label className="flex-1 min-w-0 flex items-center gap-2.5 min-h-[40px] sm:min-h-[32px] text-[14px] cursor-pointer"><input type="checkbox" checked={o.on} onChange={() => onChange(o.id, { on: !o.on })} className="accent-[var(--accent)] w-4 h-4 shrink-0" /><span className="truncate" title={o.name}>{o.name}{o.page > 1 ? ` · ${o.page}` : ''}</span></label>
            {list.length > 1 && <button type="button" disabled={!i} onClick={() => onUp(o.id)} aria-label={t('Bring {{name}} up', { name: o.name })} title={t('Bring {{name}} up', { name: o.name })} className={icon}><ChevronUp size={15} aria-hidden /></button>}
            <button type="button" onClick={() => onDrop(o)} aria-label={t('Take {{name}} away', { name: o.name })} title={t('Take {{name}} away', { name: o.name })} className={icon}><Trash2 size={14} aria-hidden /></button></div>
          {o.tilt && <p className="pl-[26px] text-[12.5px] text-[var(--text-dim)]">{t('Straightened from a photo')}</p>}
          {gone.has(o.id) ? <p className="text-[12.5px] text-[var(--danger)]">{t('Its file is not in this browser.')}</p> : o.on && <div className="flex items-center gap-3 pl-[26px]"><input type="range" min={10} max={100} step={5} aria-label={t('Strength of {{name}}', { name: o.name })} value={Math.round((fade?.id === o.id ? fade.n : o.opacity) * 100)} onChange={(e) => setFade({ id: o.id, n: Number(e.target.value) / 100 })} onPointerUp={end} onKeyUp={end} onBlur={end} className="flex-1 min-w-0 accent-[var(--accent)]" /><button type="button" onClick={() => onAgain(o)} className={`min-h-[40px] sm:min-h-[28px] text-[13px] text-[var(--accent)] hover:underline rounded-[4px] ${ring}`}>{t('Move it')}</button></div>}
        </li>))}</ul>
      <button type="button" onClick={onNew} data-testid="site-lay-new" className={`mt-1 w-full inline-flex items-center gap-2 min-h-[40px] sm:min-h-[34px] text-[14px] text-[var(--accent)] hover:underline rounded-[6px] ${ring}`}><FileUp size={15} aria-hidden />{t('Lay a plan')}</button>
    </div>
  )
}
