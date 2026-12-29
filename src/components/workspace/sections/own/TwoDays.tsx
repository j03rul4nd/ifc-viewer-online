// Two days of the ground, one on each side of an edge that is dragged. The one
// before is always on the left: which one is which is not to be thought about.

import { inputClass, Quiet } from '../../ui'
import { useS } from '../site/strings'
import { shortText } from '../site/words'
import { useO } from './strings'

export interface Two { a: string; b: string; at: number }
export default function TwoDays({ days, two, lang, onChange }: { /** The first one first; two or more. */ days: readonly string[]; two: Two; lang: string; onChange: (t: Two | null) => void }) {
  const { t } = useO(), { t: r } = useS()
  const pick = (which: 'a' | 'b', l: readonly string[], cls: string): React.ReactNode => (l.length < 2 ? <span className={`font-medium ${cls}`}>{shortText(two[which], lang)}</span>
    : <select data-testid={`own-day-${which}`} aria-label={`${t('Day of the ground')}: ${which === 'a' ? t('Left') : t('Right')}`} value={two[which]} onChange={(e) => onChange({ ...two, [which]: e.target.value })} className={`${inputClass} !w-auto max-w-full ${cls}`}>{l.map((d) => <option key={d} value={d}>{shortText(d, lang)}</option>)}</select>)
  return (
    <div data-testid="own-two" className="w-full flex flex-wrap items-center gap-x-3 gap-y-1">
      {pick('a', days.filter((d) => d < two.b), 'order-1')}
      <input type="range" min={0} max={100} value={Math.round(two.at * 100)} onChange={(e) => onChange({ ...two, at: Number(e.target.value) / 100 })} aria-label={r('How much is seen of each one')} className="order-3 sm:order-2 basis-full sm:basis-0 flex-1 min-w-0 min-h-[44px] sm:min-h-[34px] accent-[var(--accent)]" />
      {pick('b', days.filter((d) => d > two.a), 'order-2 max-sm:ml-auto sm:order-3')}
      <Quiet className="order-4" onClick={() => onChange(null)}>{r('Stop comparing')}</Quiet>
    </div>
  )
}
