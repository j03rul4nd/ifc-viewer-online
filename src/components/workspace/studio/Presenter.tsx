// Presenting: the model fills the screen and the view is captioned like a
// drawing sheet, with its title block (sheet, project, date) at the foot.

import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useTx } from '../i18n'
import { longDay } from '../dates'
import type { SceneView } from '../../../lib/workspace/scenes/views'

const btn = 'w-[44px] h-[44px] grid place-items-center rounded-[8px] text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

export function Presenter({ views, index, title, owner, date, onStep, onExit }: { views: SceneView[]; index: number; title: string; owner?: string; date?: string; onStep: (i: number) => void; onExit?: () => void }) {
  const tx = useTx()
  const v = views[index]
  return (
    <div className="absolute inset-x-0 bottom-0 z-10 sm:px-4 sm:pb-4 pointer-events-none" data-testid="presenter">
      <div className="pointer-events-auto mx-auto max-w-[1080px] flex flex-col sm:flex-row items-stretch border-t sm:border border-[var(--border)] bg-[var(--surface)] sm:rounded-[4px] sm:shadow-lg">
        <div className="flex-1 min-w-0 px-4 py-3" aria-live="polite">
          <p className="text-[17px] leading-snug font-semibold [overflow-wrap:anywhere]">{v?.name ?? title}</p>
          {v?.note && <p className="mt-1 max-w-[68ch] text-[13.5px] leading-relaxed text-[var(--text-dim)]">{v.note}</p>}
        </div>
        <dl className="hidden md:grid grid-cols-[auto] content-center border-l border-[var(--border)] text-[12px] divide-y divide-[var(--border)] min-w-[200px] max-w-[280px]">
          <div className="px-3 py-1.5 truncate"><dt className="sr-only">{tx('Scene')}</dt><dd className="truncate font-medium">{title}</dd></div>
          <div className="px-3 py-1.5 flex justify-between gap-4 text-[var(--text-dim)]"><dt className="sr-only">{tx('Date')}</dt><dd className="truncate">{owner}</dd><dd className="whitespace-nowrap tabular-nums">{date ? longDay(date) : ''}</dd></div>
        </dl>
        <div className="flex items-center justify-between sm:justify-center gap-1 px-2 py-1 sm:border-l border-t sm:border-t-0 border-[var(--border)]">
          <button type="button" className={btn} aria-label={tx('Previous view')} disabled={index <= 0} onClick={() => onStep(index - 1)}><ChevronLeft aria-hidden size={20} /></button>
          <span className="min-w-[52px] text-center text-[13px] tabular-nums text-[var(--text-dim)]">{views.length ? `${index + 1} / ${views.length}` : ''}</span>
          <button type="button" className={btn} aria-label={tx('Next view')} disabled={index >= views.length - 1} onClick={() => onStep(index + 1)}><ChevronRight aria-hidden size={20} /></button>
          {onExit && <button type="button" className={btn} aria-label={tx('Stop presenting')} title={tx('Stop presenting')} onClick={onExit}><X aria-hidden size={18} /></button>}
        </div>
      </div>
    </div>
  )
}
