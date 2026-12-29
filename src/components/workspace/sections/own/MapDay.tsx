// The day at which the maps that have days are looked at. It is not kept: no
// other plan changes. Each one says of which day is what is seen, as its server
// counts them, and one that begins later is not drawn as if it were of that day.

import type { Dated } from '../../../../lib/evidence/own/then'
import { dayAt, lastBy } from '../../../../lib/evidence/own/times'
import { DayField } from '../../kit/Fields'
import { Quiet } from '../../ui'
import { shortText } from '../site/words'
import { useO } from './strings'

export default function MapDay({ dated, day, onDay }: { dated: readonly Dated[]; day: string; onDay: (day: string) => void }) {
  const { t, lang } = useO(), said = (n: number): string => shortText(dayAt(n), lang)
  const line = ({ name, t: times }: Dated): string => {
    if (!day) return t('{{name}} has days, from {{a}} to {{b}}. Write one to see what there was.', { name, a: said(times.first), b: said(times.last) })
    const n = lastBy(times, day); if (n === null) return t('{{name}} begins on {{day}}. It is not drawn.', { name, day: said(times.first) })
    return n % 86_400_000 ? t('{{name}}: what its server has of {{day}} at {{time}} (UTC).', { name, day: said(n), time: new Date(n).toISOString().slice(11, 16) }) : t('{{name}}: what its server has of {{day}}.', { name, day: said(n) })
  }
  return (
    <div data-testid="own-map-day" className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-2">
      <DayField label={t('Day of the map')} value={day} onChange={onDay} />{day && <Quiet onClick={() => onDay('')}>{t('The one its server gives')}</Quiet>}
      <div role="status" className="basis-full grid gap-0.5 text-[13px] leading-snug text-[var(--text-dim)] [overflow-wrap:anywhere]">{dated.map((d) => <p key={d.id}>{line(d)}</p>)}</div>
    </div>
  )
}
