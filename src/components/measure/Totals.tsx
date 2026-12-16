// What the list adds up to, worked out as it grows. Nothing until it says
// something: one distance is its own total.

import { useTranslation } from 'react-i18next'
import type { MeasureItem, MeasureSettings } from '../../lib/measure/measure-types'
import { formatArea, formatLength, formatVolume } from '../../lib/measure/measure-math'
import { summarize, worthShowing } from '../../lib/measure/summary'

export function Totals({ items, settings: s, touch }: { items: readonly MeasureItem[]; settings: MeasureSettings; touch?: boolean }) {
  const { t } = useTranslation('measurement')
  const sum = summarize(items)
  if (!worthShowing(sum)) return null
  const checked = sum.checks.pass + sum.checks.fail
  const cells: { label: string; value: string; tone?: string }[] = []
  if (sum.length.count > 1) cells.push({ label: t('totals.length'), value: formatLength(sum.length.total, s) })
  if (sum.area.count > 1) cells.push({ label: t('totals.area'), value: formatArea(sum.area.total, s) })
  if (sum.volume.count > 0) cells.push({ label: t('totals.volume'), value: formatVolume(sum.volume.total, s) })
  if (checked > 0) cells.push({ label: t('totals.checks'), value: t('totals.checksValue', { pass: sum.checks.pass, count: checked }), tone: sum.checks.fail ? 'text-[var(--danger)]' : 'text-[var(--ok)]' })
  return (
    <dl className={['shrink-0 grid grid-cols-2 gap-x-3 border-[var(--border)]', touch ? 'border-b px-4 py-2.5 gap-y-2' : 'border-t px-3 py-1.5 gap-y-1'].join(' ')}>
      {cells.map((c) => (
        <div key={c.label} className="min-w-0">
          <dt className={['truncate text-[var(--text-faint)]', touch ? 'text-[11px]' : 'text-[10px]'].join(' ')}>{c.label}</dt>
          <dd className={['truncate tabular-nums font-semibold', touch ? 'text-[14.5px]' : 'text-[12px]', c.tone ?? 'text-[var(--text)]'].join(' ')}>{c.value}</dd>
        </div>
      ))}
    </dl>
  )
}
