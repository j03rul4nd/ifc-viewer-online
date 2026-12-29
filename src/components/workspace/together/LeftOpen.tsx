// What somebody who is not in the company any more still has in their name: how
// much it is, and who takes it, with one press. Before taking them out and after.

import { Fragment, useMemo, useState } from 'react'
import { memberOf, useTogether } from '../../../lib/workspace/live/together'
import type { ApiColleague } from '../../../lib/cloud/together-api'
import { counts, isBare, isOpen, ME, type Entry } from '../../../lib/workspace/work/work-all'
import { inputClass, Quiet } from '../ui'
import { useAll, type All } from '../sections/all-work/data'
import { useA } from '../sections/all-work/strings'
import { LeavesWith } from './Moved'
import { useG } from './strings'

/** Open, also in what is only on this computer, or the page of the team would say another number; and of this person and nobody else with a name like it. */
export const openOf = (l: readonly Entry[], who: ApiColleague, people: readonly ApiColleague[]): Entry[] => l.filter((e) => isOpen(e) && counts(e) && !isBare(e) && e.who.some((w) => w !== ME && memberOf(w, [...people.filter((p) => p.id !== who.id), who])?.id === who.id))
const FEW = 5
export default function LeftOpen({ list, before }: { list: readonly ApiColleague[]; /** They are still in: it says what will happen. */ before?: boolean }) { const all = useAll(); return <>{list.map((p) => <Fragment key={p.id}><One who={p} before={before} all={all} /><LeavesWith name={p.name ?? ''} /></Fragment>)}</> }
function One({ who, before, all }: { who: ApiColleague; before?: boolean; all: All }) {
  const g = useG(), a = useA(), { people, me } = useTogether(), l = useMemo(() => openOf(all.entries, who, people), [all.entries, who, people]), others = people.filter((p) => p.id !== who.id && p.name?.trim()), [to, setTo] = useState(''), [gave, setGave] = useState(''), [busy, setBusy] = useState(false), [bad, setBad] = useState(false), name = who.name?.trim() ?? ''
  const one = others.find((p) => p.id === (to || me)) ?? others[0]
  if (gave) return <p role="status" data-testid="left-given" className="mt-3 text-[15px]">{gave}</p>
  if (!l.length || !one) return null
  const give = async (): Promise<void> => {
    setBusy(true); setBad(false)
    const now = one.id === me ? ME : one.name!.trim(), n = l.length, ok = await all.act(l.map((e) => [e, { who: [...new Set(e.who.map((w) => (w !== ME && memberOf(w, [...people.filter((p) => p.id !== who.id), who])?.id === who.id ? now : w)))] }]))
    setBusy(false); setBad(!ok); if (ok) setGave(g('{{who}} has them now: {{n}}.', { who: one.name!.trim(), n }))
  }
  return (
    <div data-testid="left-open" className="mt-4 rounded-[8px] border border-[var(--border)] px-3 py-3 text-[15px]">
      <p className="font-medium">{before ? g('Open in the name of {{who}}: {{n}}', { who: name, n: l.length }) : g('Still in the name of {{who}}, who is not in the company any more: {{n}}', { who: name, n: l.length })}</p>
      <ul className="mt-1 text-[13px] text-[var(--text-dim)]">{l.slice(0, FEW).map((e) => <li key={e.key} className="truncate">{e.title}</li>)}{l.length > FEW && <li>+{l.length - FEW}</li>}</ul>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <select aria-label={g('Who takes them')} value={one.id} onChange={(x) => setTo(x.target.value)} className={`${inputClass} !w-auto max-w-full`}>{others.map((p) => <option key={p.id} value={p.id}>{p.name}{p.id === me ? ` · ${a('Me')}` : ''}</option>)}</select>
        <Quiet disabled={busy} onClick={() => void give()} className="!h-[44px] sm:!h-[34px]">{g('Give them to {{who}}', { who: one.name!.trim().split(/\s+/)[0] })}</Quiet>
      </div>
      <p className="mt-2 text-[13px] text-[var(--text-dim)]">{g('Or leave them as they are: they can be given later, here.')}</p>
      {bad && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">{g('It was not saved: this browser has no room left.')}</p>}
    </div>
  )
}
