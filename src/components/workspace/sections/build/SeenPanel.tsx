// "What is seen": the models, each one seen or not and going with the days or not,
// and the rest that is on the 3D and on the bar. What has nothing in it is not here.

import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import type { FitSay } from '../../../../lib/evidence/fit'
import { AboutList } from '../../groups/About'
import { Tick } from '../../kit/Bits'
import { inputClass, Toggle } from '../../ui'
import type { UseJob, ModelRow } from './useJob'
import { useB } from './strings'
import { canMove } from './useJob'
import { wayText } from './ways-text'

export interface What { id: string; name: string; on: boolean; set: (on: boolean) => void; why?: ReactNode }
interface Props { projectId: string; /** May only look. */ looks: boolean; j: UseJob; odd: ReadonlyMap<string, FitSay>; /** What a file could not do in the 3D. */ trouble: Readonly<Record<string, 'missing' | 'failed'>>; what: readonly What[]; onClose: () => void }

export default function Seen({ projectId, looks, j, odd, trouble, what, onClose }: Props) {
  const w = useB(), { t, many } = w, by = new Map(j.rows.map((r) => [r.stream, r])), moving = j.ones.filter((x) => x.seen && x.moves && canMove(x))
  /** Only an order, and others have days: it cannot go with them. */
  const orderOnly = (r: ModelRow): boolean => !!r.shown && r.shown !== 'ask' && !!r.shown.names && moving.length > 0
  const why = (stream: string): ReactNode => {
    const r = by.get(stream); if (!r) return null
    const s = r.shown, l: ReactNode[] = []
    if (r.step === 'reading') l.push(r.share > 0 ? t('Reading its days… {{n}} %', { n: Math.round(r.share * 100) }) : t('Reading its days…'))
    if (r.step === 'gone' || trouble[r.d.id] === 'missing') l.push(t('Its file is no longer in Files.')); else if (r.step === 'broken') l.push(t('This file could not be read.')); else if (trouble[r.d.id] === 'failed') l.push(t('The 3D could not be opened.'))
    if (s === null) l.push(t('It does not say its days: it stands still.'))
    else if (s && s !== 'ask') l.push(orderOnly(r) ? t('It only says an order, without days: it stands still.') : s.from === 'table' ? t('Days of the table {{name}}', { name: s.label }) : s.from === 'property' ? t('By its property {{name}}', { name: s.label }) : s.real ? t('What really happened, by its tasks') : t('Days of its tasks'))
    if (s && s !== 'ask' && s.away > 0) l.push(many('{{n}} of its pieces is not in this version./{{n}} of its pieces are not in this version.', s.away))
    if (odd.has(stream)) l.push(<span key="odd" className="text-[var(--text)]">{t('It does not sit in its place with the others.')}</span>)
    return l.length ? l.map((x, i) => <span key={i} className="block">{x}</span>) : null
  }
  const beside = (stream: string): ReactNode => {
    const r = by.get(stream), can = !!r?.shown && r.shown !== 'ask' && !orderOnly(r) && j.seen.has(stream), on = can && !j.still.has(stream)
    return <span className="shrink-0 flex items-center h-[44px] sm:h-[28px]"><Toggle checked={on} disabled={!can} onChange={(v) => j.stand(stream, !v)} label={t('{{name}} goes with the days', { name: r?.name ?? '' })} /></span>
  }
  return (
    <aside data-testid="build-seen" aria-label={t('What is seen')} className="flex flex-col bg-[var(--surface)] border-[var(--border)] max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-[60] max-sm:max-h-[70vh] max-sm:rounded-t-[12px] max-sm:border-t max-sm:shadow-[0_-8px_30px_rgba(0,0,0,.18)] max-sm:pb-[env(safe-area-inset-bottom)] sm:w-[290px] sm:shrink-0 sm:border-r">{/* theme-allow-color: a shadow, as in the side */}
      <header className="flex items-center pl-4 pr-1.5 pt-1.5"><h2 className="flex-1 text-[15px] font-semibold">{t('What is seen')}</h2><button type="button" aria-label={t('Close')} title={t('Close')} onClick={onClose} className="grid place-items-center w-11 h-11 sm:w-8 sm:h-8 rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><X aria-hidden size={16} /></button></header>
      <div className="min-h-0 flex-1 overflow-y-auto pb-3">
        <p className="flex justify-between gap-3 px-4 pb-1 text-[12px] text-[var(--text-dim)]"><span>{t('Models')}</span><span>{t('Goes with the days')}</span></p>
        <AboutList projectId={projectId} models={j.rows} value={j.seen} onChange={j.see} why={why} beside={beside} readOnly={looks} />
        {/* The last one stays: a page of days with nothing to see is not of use. */}
        {j.rows.filter((r) => r.got && j.seen.has(r.stream) && r.ways.length > 1 && (r.shown === 'ask' || (r.shown && r.shown.from === 'file'))).map((r) => <label key={r.stream} className="block px-4 pt-2 text-[12px] text-[var(--text-dim)]">{r.shown === 'ask' ? t('Which schedule of {{name}} is the good one?', { name: r.name }) : t('Days of {{name}}', { name: r.name })}
          <select value={r.shown && r.shown !== 'ask' ? r.shown.way : ''} onChange={(e) => j.look(r.stream, e.target.value)} className={`${inputClass} mt-0.5`}>{r.shown === 'ask' && <option value="">{t('Choose one')}</option>}{r.ways.map((x) => <option key={x.key} value={x.key}>{wayText(w, x, r.ways)}</option>)}</select></label>)}
        {what.length > 0 && <div className="mt-2 mx-4 pt-2 border-t border-[var(--hair,var(--border))]">{what.map((x) => <Tick key={x.id} checked={x.on} onChange={x.set} why={x.why}>{x.name}</Tick>)}</div>}
      </div>
    </aside>
  )
}
