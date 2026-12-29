// Saving a set: its name, already written, and its day. What there was that
// day is seen at once, so that nobody saves another thing by mistake.

import { useEffect, useMemo, useState } from 'react'
import { positionsOf, signOf } from '../../../../lib/evidence/positions'
import { placesOf } from '../../../../lib/evidence/rows'
import { seatsNow, type Seated } from '../../../../lib/evidence/seats'
import { cleanName, freeze, isDay, setAt, type FrozenSet } from '../../../../lib/evidence/sets'
import { localDate } from '../../../../lib/site/local-date'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { shortDay } from '../../dates'
import { useTx, wsLocale } from '../../i18n'
import { Dialog, Field, inputClass, Primary, Quiet } from '../../ui'
import { listText } from '../round/clash/strings'
import { useR } from '../round/strings'
import { sideName } from './set-words'
import { useS } from './strings'

/** Where each one goes with what is said today. When nobody moved anything, which is nearly always, nothing is read. Null: it cannot be read. */
async function whereThey(project: Project, versions: readonly Delivery[]): Promise<Pick<Seated, 'seats' | 'moves'> | null> {
  const p = await placesOf(project.id); if (!p.ok) return null
  return positionsOf(p.rows).size ? seatsNow(project, versions) : { seats: [], moves: new Map() }
}

const field = `${inputClass} !h-[44px] sm:!h-[36px]`

export default function SaveSet({ project, onSave, onClose }: { project: Project; onSave: (s: FrozenSet) => Promise<boolean>; onClose: () => void }) {
  const { t, many } = useS(), tx = useTx(), r = useR(), lang = wsLocale(), [today] = useState(() => localDate()), [day, setDay] = useState(today), [mine, setMine] = useState<string | null>(null), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [loose, setLoose] = useState<string[]>([])
  const early = isDay(day) && day > today, sides = useMemo(() => (isDay(day) && !early ? setAt(project, day) : []), [project, day, early]), here = useMemo(() => sides.flatMap((x) => x.d ?? []), [sides])
  const long = isDay(day) ? new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) }).format(new Date(`${day}T00:00:00`)) : ''
  // It goes with the day until somebody writes another one.
  const name = mine ?? t('Delivery of {{day}}', { day: long }), good = here.length > 0 && !!cleanName(name) && !busy
  // A correction said of another version may not be good for the one of that day: it is not used, and it is told.
  useEffect(() => { let on = true; setLoose([]); if (here.length) void whereThey(project, here).then((w) => { if (on && w) setLoose(w.seats.filter((s) => s.standing === 'ask' && signOf(s.position)).map((s) => streamOf(s.d))) }).catch(() => undefined); return () => { on = false } }, [project, here])
  const save = async (): Promise<void> => {
    if (!good) return
    setBusy(true); setFailed(false)
    const w = await whereThey(project, here).catch(() => null), ok = !!w && (await onSave(freeze(project, day, name, w.moves)))
    if (!ok) { setBusy(false); setFailed(true) }
  }
  return (
    <Dialog title={t('Save a set')} onClose={onClose} footer={<><Quiet className="!h-[44px] sm:!h-[36px]" onClick={onClose}>{tx('Cancel')}</Quiet><Primary className="!h-[44px] sm:!h-[36px]" disabled={!good} onClick={() => void save()}>{t('Save')}</Primary></>}>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
        <Field label={t('Name')}><input className={field} value={name} maxLength={120} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setMine(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void save() }} /></Field>
        <Field label={t('Day')}><input type="date" className={field} value={day} max={today} onChange={(e) => setDay(e.target.value)} /></Field>
      </div>
      <div aria-live="polite">
        {early ? <p className="mt-4 text-[13.5px]">{t('That day has not come yet.')}</p> : sides.length > 0 && <ul data-testid="set-of-day" className="mt-4 divide-y divide-[var(--border)] border-y border-[var(--border)]">{sides.map(({ stream, d }) => <li key={stream} className="py-2 flex items-baseline gap-3 text-[13.5px]"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{sideName(r, project, stream)}</span><span className={`shrink-0 tabular-nums ${d ? '' : 'text-[var(--text-dim)]'}`}>{d ? `${d.label} · ${shortDay(d.at)}` : t('Nothing yet that day')}</span></li>)}</ul>}
        {loose.length > 0 && <p className="mt-3 text-[13.5px]">{many('{{list}}: it is not known if its place is good for this version, so it goes as in its file./{{list}}: it is not known if their places are good for these versions, so they go as in their files.', loose.length, { list: listText(lang, loose.map((s) => sideName(r, project, s))) })}</p>}
      </div>
      {failed && <p role="alert" className="mt-3 text-[13.5px] text-[var(--danger)]">{t('It could not be saved, and nothing changed. Try again.')}</p>}
    </Dialog>
  )
}
