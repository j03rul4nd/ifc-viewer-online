// People: initials in a row, and the picker that assigns them. The picker puts
// first whoever fits (their discipline, who already worked on this, who has
// room) and says which of the three it was.

import { useMemo, useRef, useState } from 'react'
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
      style={{ width: size, height: size, fontSize: `max(${Math.round(size * 0.4)}px, var(--least, 0px))` }}>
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
  /** In one list of work (sections/all-work): what each one has in all of it, and why somebody goes first. In place of what is worked out from `items`. */
  note?: (id: string) => { open: number; why?: string }
  /** Of a thing that is there already: a name is who has it from now on, alone. With somebody more is another button. */
  hand?: boolean
  /** Enter once more on who was just chosen. */
  onDone?: () => void
}

/** The list itself, for a dialog or a popover. */
export function PeopleList({ value, onChange, items, people, me, about, exclude = [], note, hand, onDone }: PeopleProps) {
  const tx = useTx(), j = useJ()
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0), just = useRef('')
  // Somebody just typed is not in any task yet, and has to show as chosen.
  const pool = [...people, ...value.filter((v) => !people.some((p) => p.id === v)).map((id) => personOf(id))].filter((p) => !exclude.includes(p.id))
  const reasons = useMemo(() => new Map(suggestAssignees(items, pool, about ?? {}).map((s) => [s.id, s.reason])), [items, about?.text, about?.labels?.join(), about?.fileIds?.join(), exclude.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => {
    const order = [...reasons.keys()]
    const rank = (p: Person) => (note ? (note(p.id).why ? 0 : 1) : order.includes(p.id) ? order.indexOf(p.id) : p.guest ? 99 : 50)
    // Whose name begins like that goes first: "Mar" is Marta, and not Omar.
    const want = fold(q.trim()), near = (p: Person): number => (!want ? 0 : fold(p.name).startsWith(want) ? 0 : fold(p.name).split(/[\s.-]+/).some((x) => x.startsWith(want)) ? 1 : 2)
    return pool.filter((p) => !want || fold(`${p.name} ${p.title ?? ''}`).includes(want)).sort((a, b) => near(a) - near(b) || rank(a) - rank(b))
  }, [q, reasons, people, value, exclude.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
  const give = (id: string): void => { onDone?.(); if (value.length !== 1 || value[0] !== id) onChange([id]) }, press = hand ? give : toggle
  // With work of your own a new person is the name you type. Nobody in particular is ever made up.
  const typed = q.trim().replace(/\s+/g, ' ').slice(0, 120)
  const fresh = ownPeople() && typed.length > 1 && ![...people, ...pool].some((p) => fold(p.name) === fold(typed)) ? typed : null
  const add = (): void => { if (fresh && hand) give(fresh); else if (fresh) { onChange([...value, fresh]); setQ(''); setAt(0); just.current = fresh } }
  return (
    <div>
      <div className="p-2 border-b border-[var(--border)]">
        <input data-autofocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0) }} placeholder={ownPeople() ? j('Name or email') : tx('Find a person')} aria-label={ownPeople() ? j('Name or email') : tx('Find a person')}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(rows.length - 1, i + 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, i - 1)) }
            // The Enter after the one that chose somebody ends: it does not take them out again.
            // The same after a new name: the field is empty again, and the first of the list was not asked for.
            else if (e.key === 'Enter' && !typed && at === 0 && just.current && !people.some((p) => p.id === just.current) && value.includes(just.current)) { e.preventDefault(); just.current = ''; onDone?.() }
            else if (e.key === 'Enter' && rows[at]) { e.preventDefault(); const { id } = rows[at]; if (hand) { give(id); return } if (just.current === id && value.includes(id)) { just.current = ''; onDone?.(); return } just.current = value.includes(id) ? '' : id; toggle(id) }
            else if (e.key === 'Enter' && fresh) { e.preventDefault(); add() }
          }}
          className="w-full h-[40px] sm:h-[32px] rounded-[8px] bg-[var(--surface-2)] border border-[var(--border-control)] px-2.5 text-[13px] focus:outline focus:outline-2 focus:outline-[var(--accent)]" />
      </div>
      <ul className="py-1" {...(hand ? {} : { role: 'listbox', 'aria-multiselectable': true })} aria-label={tx('People')}>
        {rows.map((p, i) => {
          const on = value.includes(p.id), said = note?.(p.id), n = said ? said.open : openLoad(items, p.id)
          return (
            <li key={p.id} {...(hand ? { className: 'flex items-stretch' } : { role: 'option', 'aria-selected': on })}>
              <button type="button" aria-current={hand && on ? true : undefined} onClick={() => press(p.id)} onMouseMove={() => setAt(i)}
                className={`w-full min-h-[48px] sm:min-h-[42px] px-3 py-1.5 flex items-center gap-2.5 text-left outline-none ${i === at ? 'bg-[var(--chosen,var(--surface-2))]' : ''}`}>
                <Avatar id={p.id} size={26} />
                <span className="flex-1 min-w-0">
                  <span className="block truncate text-[13px]">{p.id === me && p.name !== tx('Me') ? tx('{{name}} (you)', { name: p.name }) : p.name}</span>
                  <span className="block truncate text-[12px] text-[var(--text-dim)]">{said ? said.why : reasons.has(p.id) && !q && pool.length > 1 ? reasonText(tx, reasons.get(p.id)!) : p.title}</span>
                </span>
                <span className="shrink-0 text-[12px] tabular-nums text-[var(--text-dim)]">{p.guest ? tx('Guest') : tx('{{count}} open', { count: n })}</span>
                {!hand && <Check aria-hidden size={15} className={`shrink-0 text-[var(--accent-text)] ${on ? '' : 'invisible'}`} />}
              </button>
              {hand && value.length > 0 && <button type="button" onClick={() => { onDone?.(); toggle(p.id) }} aria-label={on ? j('Take {{name}} off', { name: p.name }) : j('{{name}} too', { name: p.name })} title={on ? j('Take {{name}} off', { name: p.name }) : j('{{name}} too', { name: p.name })}
                className={`w-[44px] shrink-0 grid place-items-center hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${on ? 'text-[var(--accent-text)]' : 'text-[var(--text-dim)]'}`}>{on ? <Check aria-hidden size={16} /> : <UserPlus aria-hidden size={15} />}</button>}
            </li>
          )
        })}
        {fresh && (
          <li {...(hand ? {} : { role: 'option', 'aria-selected': false })}>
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
