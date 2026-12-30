// The hours, a quiet page under Team: the week, where they are written, and the
// totals, where they are looked at (docs/WORK_FAST.md, "Hours").

import { useEffect, type ReactNode } from 'react'
import { useJ } from '../sections/projects/strings'
import { Undo } from '../sections/all-work/AllWork'
import { useAll } from '../sections/all-work/data'
import { useTx } from '../i18n'
import { Banner, Head, Quiet, Skeleton } from '../ui'
import { setOwnPeople } from '../work/roster'
import { useHours, useHoursPlace } from './data'
import { useH } from './strings'
import Totals from './Totals'
import Week from './Week'

/** `tabs`: the ones of Team, that are the same in both pages. */
export default function HoursPage({ tabs }: { tabs?: ReactNode }) {
  const j = useJ(), tx = useTx()
  // Here nobody of the sample studio is anybody, as in Team.
  setOwnPeople(tx('Me'), j('The user'))
  const h = useH(), all = useAll(), hours = useHours(all), [at, go] = useHoursPlace(), ready = all.ready && hours.ready, now = all.now
  // Ctrl+Z takes back the last hours, also from their cell; while something is half typed, it is of the browser.
  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return
      const box = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('input, textarea, select, [role=dialog]')
      if (box && (!box.dataset.cell || box.dataset.typing)) return
      if (now.current?.undo()) e.preventDefault()
    }
    addEventListener('keydown', on); return () => removeEventListener('keydown', on)
  }, [now])
  return (
    <div data-testid="hours-page">
      <Head title={h('Hours')} help="hours" action={ready && !hours.failed && (at.totals || hours.bookings.length > 0) ? <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => go({ totals: !at.totals }, true)}>{at.totals ? h('Back to the week') : h('See the totals')}</Quiet> : undefined} />
      {tabs}
      {!ready ? <Skeleton rows={4} /> : hours.failed ? <Banner tone="danger" title={h('The hours could not be read')}>{h('Nothing is lost. Load the page again.')}</Banner> : at.totals ? <Totals all={all} hours={hours} at={at} go={go} /> : <Week all={all} hours={hours} at={at} go={go} />}
      <p className="mt-10 max-w-[68ch] text-[12.5px] text-[var(--text-dim)]">{h('This is not the legal record of the working day.')} {h('Whoever shares a project with you sees the hours booked in it.')}</p>
      <Undo all={all} beside={false} />
    </div>
  )
}
