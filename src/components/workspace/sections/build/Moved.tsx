// Against something else: what comes later, what comes earlier, what is only in one.

import type { Open } from './Side'
import { Ink } from './swatch'
import { useB } from './strings'
import Track, { part } from '../../kit/Track'
import { fmtInt } from '../../ui'
import type { Versus } from './versus'

export default function Moved({ v, open, onOpen, onClose, beside, onBeside }: { v: Versus; open: Open | null; onOpen: (o: Open) => void; onClose: () => void; beside: boolean; /** Not said: of another file there is only one 3D. */ onBeside?: (on: boolean) => void }) {
  const { t, many } = useB(), { a } = v, on = (w: string): boolean => open?.kind === 'moved' && open.which === w
  const one = (which: Extract<Open, { kind: 'moved' }>['which'], text: string, n: number, look?: React.CSSProperties): React.ReactNode => n > 0 && <button key={which} type="button" aria-pressed={on(which)} onClick={() => onOpen({ kind: 'moved', which })} className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[28px] rounded-[6px] text-[13px] hover:underline underline-offset-4 aria-pressed:font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{look && <Ink look={look} />}{text} <span className="tabular-nums font-medium">{fmtInt(n)}</span></button>
  return (
    <div data-testid="build-versus" className="px-3 sm:px-4 py-1.5 border-b border-[var(--border)]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--text-dim)]">
        <p className="[overflow-wrap:anywhere]"><span aria-hidden className="inline-block align-middle mr-2 w-[14px] h-[2px] bg-[var(--text)]" />{t('Against {{name}}', { name: v.name })}{a.most > 0 && <> · {many('at most {{n}} day/at most {{n}} days', a.most)}</>}</p>
        {onBeside && <Track role="group" aria-label={t('How it is compared')}>{[false, true].map((x) => <button key={String(x)} type="button" data-on={beside === x} aria-pressed={beside === x} onClick={() => onBeside(x)} className={part(beside === x)}>{x ? t('One beside the other') : t('What changes')}</button>)}</Track>}
        <button type="button" onClick={onClose} className="min-h-[44px] sm:min-h-[28px] underline underline-offset-4 rounded-[6px] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{t('Stop comparing')}</button>
      </div>
      <div className="flex flex-wrap gap-x-5">
        {one('later', t('Later'), a.later.length, { background: 'repeating-linear-gradient(135deg, var(--build-later) 0 3px, color-mix(in srgb, var(--build-later) 60%, #000) 3px 5px)' /* theme-allow-color: stripes as in the 3D */ })}
        {one('earlier', t('Earlier'), a.earlier.length, { background: 'var(--build-earlier)' })}
        {one('same', t('On the same day'), a.same.length)}{one('here', t('Only here'), a.onlyHere.length)}{one('there', v.older ? t('Not here any more') : t('Only in {{name}}', { name: v.name }), a.onlyThere.length)}
        {!a.later.length && !a.earlier.length && !a.onlyHere.length && !a.onlyThere.length && <span className="py-1 text-[13px]">{t('Nothing has moved.')}</span>}
      </div>
    </div>
  )
}
