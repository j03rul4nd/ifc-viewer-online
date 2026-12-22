// People: initials in a row, and the picker that assigns them. The picker puts
// first whoever fits (their discipline, who already worked on this, who has
// room) and says which of the three it was.

import { useMemo, useState } from 'react'
import { Check, UserPlus } from 'lucide-react'
import { useTx, type Tx } from '../i18n'
import { Pop } from '../Pop'
import { useJ } from '../sections/projects/strings'
import { openLoad, suggestAssignees, type Person, type SuggestReason, type Vote, type WorkItem } from '../../../lib/workspace/work/model'
import { ownPeople, personOf } from './roster'

export function Avatar({ id, size = 24, vote, title }: { id: string; size?: number; vote?: Vote; title?: string }) {
  const p = personOf(id)
  return (
    <span className="relative inline-grid shrink-0 place-items-center rounded-full bg-[var(--surface-2)] border border-[var(--border)] font-semibold text-[var(--text-dim)]" title={title ?? p.name}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}>
      <span aria-hidden>{p.initials}</span><span className="sr-only">{title ?? p.name}</span>
      {vote && vote !== 'pending' && (
        <span aria-hidden className="absolute -right-0.5 -bottom-0.5 w-2 h-2 rounded-full ring-2 ring-[var(--surface)]" style={{ background: vote === 'approved' ? 'var(--ok)' : 'var(--danger)' }} />
      )}
    </span>
  )
}

export function Avatars({ ids, size = 24, max = 4 }: { ids: string[]; size?: number; max?: number }) {
  return (
    <span className="inline-flex items-center -space-x-1">
      {ids.slice(0, max).map((id) => <Avatar key={id} id={id} size={size} />)}
      {ids.length > max && <span className="pl-2.5 text-[12px] tabular-nums text-[var(--text-dim)]">+{ids.length - max}</span>}
    </span>
  )
}

const reasonText = (tx: Tx, r: SuggestReason): string =>
  r === 'discipline' ? tx('Their discipline') : r === 'history' ? tx('Worked on this before') : tx('Has the most room')

const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()

export interface PeopleProps {
  value: string[]
  onChange: (ids: string[]) => void
  items: WorkItem[]
  people: Person[]
  me: string
  about?: { text?: string; labels?: string[]; fileIds?: string[] }
  exclude?: string[]
}

/** The list itself, for a dialog or a popover. */
export function PeopleList({ value, onChange, items, people, me, about, exclude = [] }: PeopleProps) {
  const tx = useTx(), j = useJ()
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  // Somebody just typed is not in any task yet, and has to show as chosen.
  const pool = [...people, ...value.filter((v) => !people.some((p) => p.id === v)).map(personOf)].filter((p) => !exclude.includes(p.id))
  const reasons = useMemo(() => new Map(suggestAssignees(items, pool, about ?? {}).map((s) => [s.id, s.reason])), [items, about?.text, about?.labels?.join(), about?.fileIds?.join(), exclude.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => {
    const order = [...reasons.keys()]
    const rank = (p: Person) => (order.includes(p.id) ? order.indexOf(p.id) : p.guest ? 99 : 50)
    return pool.filter((p) => !q.trim() || fold(`${p.name} ${p.title ?? ''}`).includes(fold(q.trim()))).sort((a, b) => rank(a) - rank(b))
  }, [q, reasons, people, value, exclude.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
  // With work of your own a new person is the name you type. Nobody in particular is ever made up.
  const typed = q.trim().replace(/\s+/g, ' ').slice(0, 120)
  const fresh = ownPeople() && typed.length > 1 && ![...people, ...pool].some((p) => fold(p.name) === fold(typed)) ? typed : null
  const add = (): void => { if (fresh) { onChange([...value, fresh]); setQ(''); setAt(0) } }
  return (
    <div>
      <div className="p-2 border-b border-[var(--border)]">
        <input data-autofocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0) }} placeholder={ownPeople() ? j('Name or email') : tx('Find a person')} aria-label={ownPeople() ? j('Name or email') : tx('Find a person')}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(rows.length - 1, i + 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, i - 1)) }
            else if (e.key === 'Enter' && rows[at]) { e.preventDefault(); toggle(rows[at].id) }
            else if (e.key === 'Enter' && fresh) { e.preventDefault(); add() }
          }}
          className="w-full h-[40px] sm:h-[32px] rounded-[8px] bg-[var(--surface-2)] border border-[var(--border-control)] px-2.5 text-[13px] focus:outline focus:outline-2 focus:outline-[var(--accent)]" />
      </div>
      <ul className="py-1" role="listbox" aria-multiselectable="true" aria-label={tx('People')}>
        {rows.map((p, i) => {
          const on = value.includes(p.id), n = openLoad(items, p.id)
          return (
            <li key={p.id} role="option" aria-selected={on}>
              <button type="button" onClick={() => toggle(p.id)} onMouseMove={() => setAt(i)}
                className={`w-full min-h-[48px] sm:min-h-[42px] px-3 py-1.5 flex items-center gap-2.5 text-left outline-none ${i === at ? 'bg-[var(--surface-2)]' : ''}`}>
                <Avatar id={p.id} size={26} />
                <span className="flex-1 min-w-0">
                  <span className="block truncate text-[13px]">{p.id === me && p.name !== tx('Me') ? tx('{{name}} (you)', { name: p.name }) : p.name}</span>
                  <span className="block truncate text-[12px] text-[var(--text-dim)]">{reasons.has(p.id) && !q && pool.length > 1 ? reasonText(tx, reasons.get(p.id)!) : p.title}</span>
                </span>
                <span className="shrink-0 text-[12px] tabular-nums text-[var(--text-dim)]">{p.guest ? tx('Guest') : tx('{{count}} open', { count: n })}</span>
                <Check aria-hidden size={15} className={`shrink-0 text-[var(--accent-text)] ${on ? '' : 'invisible'}`} />
              </button>
            </li>
          )
        })}
        {fresh && (
          <li role="option" aria-selected={false}>
            <button type="button" onClick={add} className="w-full min-h-[48px] sm:min-h-[42px] px-3 py-1.5 flex items-center gap-2.5 text-left text-[13px] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
              <span className="w-[26px] h-[26px] grid place-items-center shrink-0"><UserPlus aria-hidden size={16} className="text-[var(--accent-text)]" /></span><span className="min-w-0 [overflow-wrap:anywhere]">{j('Assign to “{{name}}”', { name: fresh })}</span>
            </button>
          </li>
        )}
        {!rows.length && !fresh && <li className="px-3 py-3 text-[12.5px] text-[var(--text-dim)]">{tx('Nobody with that name.')}</li>}
      </ul>
    </div>
  )
}

/** A button showing who is on it; opens the picker. */
export function PeoplePicker({ label, empty, compact, ...p }: PeopleProps & { label: string; empty?: string; compact?: boolean }) {
  return (
    <Pop label={label} width={300} align={compact ? 'end' : 'start'}
      button={({ toggle, ref, open }) => (
        <button ref={ref} type="button" onClick={(e) => { e.stopPropagation(); toggle() }} aria-expanded={open} aria-label={`${label}: ${p.value.map((id) => personOf(id).name).join(', ') || (empty ?? '—')}`}
          className={compact
            ? 'min-w-[40px] h-[40px] sm:min-w-[32px] sm:h-[32px] px-1 inline-flex items-center justify-center rounded-[8px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
            : 'w-full min-h-[40px] sm:min-h-[34px] px-2.5 inline-flex items-center gap-2 rounded-[8px] border border-[var(--border-control)] text-[13px] text-left hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'}>
          {p.value.length ? <Avatars ids={p.value} size={compact ? 24 : 22} max={compact ? 3 : 5} /> : <UserPlus aria-hidden size={16} className="text-[var(--text-dim)]" />}
          {!compact && <span className="flex-1 min-w-0 truncate">{p.value.length === 1 ? personOf(p.value[0]).name : p.value.length ? '' : empty}</span>}
        </button>
      )}>
      {() => <PeopleList {...p} />}
    </Pop>
  )
}
