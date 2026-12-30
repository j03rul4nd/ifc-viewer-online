// Whose week it is: this person, somebody of the list, or one more. Whoever leads
// can write the hours of a subcontractor, and it is kept who wrote them.

import { useState } from 'react'
import { personKey } from '../../../lib/workspace/round-send/person'
import { ME } from '../../../lib/workspace/work/work-all'
import type { All } from '../sections/all-work/data'
import { Dialog, Field, inputClass, Primary, Quiet } from '../ui'
import type { Hours } from './data'
import { useTx } from '../i18n'
import { useH } from './strings'

const NEW = '+'
/** Everybody with work or hours, each one once, by name. */
export function namesOf(all: Pick<All, 'people' | 'me'>, hours: Pick<Hours, 'bookings' | 'firms'>, also = ''): string[] {
  const out = new Map<string, string>(), put = (n: string): void => { const k = personKey(n); if (k && k !== personKey(all.me) && !out.has(k)) out.set(k, n.trim()) }
  for (const p of all.people) if (p.id !== ME) put(p.name)
  for (const b of hours.bookings) put(b.who)
  for (const f of hours.firms.values()) put(f.who)
  put(also)
  return [...out.values()].sort((a, b) => a.localeCompare(b))
}

export default function Who({ all, hours, who, onWho }: { all: All; hours: Hours; /** '' is who looks. */ who: string; onWho: (who: string, firm?: string) => void }) {
  const h = useH(), tx = useTx(), [adding, setAdding] = useState(false), [name, setName] = useState(''), [firm, setFirm] = useState(''), names = namesOf(all, hours, who), taken = [all.me, ...names].some((n) => n && personKey(n) === personKey(name))
  const add = (): void => { if (!name.trim() || taken) return; onWho(name.trim(), firm.trim()); setAdding(false); setName(''); setFirm('') }
  return <>
    <Field label={h('Person')} className="w-full sm:w-[220px]"><select className={inputClass} value={names.find((n) => personKey(n) === personKey(who)) ?? ''} onChange={(e) => { if (e.target.value === NEW) setAdding(true); else onWho(e.target.value) }}>
      <option value="">{all.me || h('Me')}</option>{names.map((n) => <option key={n} value={n}>{n}</option>)}<option value={NEW}>{h('Another person…')}</option>
    </select></Field>
    {adding && <Dialog title={h('Another person')} onClose={() => setAdding(false)} footer={<><Quiet onClick={() => setAdding(false)}>{tx('Cancel')}</Quiet><Primary disabled={!name.trim() || taken} onClick={add}>{h('Add')}</Primary></>}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); add() }}>
        <Field label={h('Name and surname')}><input autoFocus className={inputClass} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></Field>
        {taken && <p role="alert" className="text-[13px] text-[var(--danger)]">{h('That name is already in the list. If it is somebody else, write the surname too.')}</p>}
        <Field label={h('Company')} help="hours-company"><input list="hours-companies" className={inputClass} value={firm} maxLength={120} placeholder={h('Your team')} onChange={(e) => setFirm(e.target.value)} /></Field>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Dialog>}
  </>
}
