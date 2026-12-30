// Two days said by hand. With them the wrong way round it is said, and nothing
// is asked.

import { useState } from 'react'
import { isDay } from '../../../lib/workspace/hours/period'
import { DayField } from '../kit/Fields'
import { Quiet } from '../ui'
import { useFig } from './strings'

export default function Between({ days, today, onDays }: { days: { from: string; to: string }; today: string; onDays: (d: { from: string; to: string }) => void }) {
  const { t } = useFig(), [from, setFrom] = useState(days.from), [to, setTo] = useState(days.to > today ? today : days.to), ok = isDay(from) && isDay(to) && from <= to
  return (
    <div className="mt-1.5 border-t border-[var(--hair)] px-3 pt-3 pb-2">
      <p className="mb-2 text-[12px] text-[var(--text-dim)]">{t('Between two days')}</p>
      <div className="grid grid-cols-2 gap-2"><DayField label={t('From')} value={from} onChange={setFrom} /><DayField label={t('To')} value={to} onChange={setTo} from={from} /></div>
      <Quiet className="mt-3 w-full !h-[44px] sm:!h-[34px]" disabled={!ok} onClick={() => onDays({ from, to })}>{t('See those days')}</Quiet>
    </div>
  )
}
