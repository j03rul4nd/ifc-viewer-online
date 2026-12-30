// The fields of the company in the sheet of a thing: a line for each, written
// where it is read. Empty ones are there, so that they are filled.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ownText, ownValue, SEEN, typed, type Field, type OwnSaid, type OwnValue } from '../../../lib/workspace/theirs/fields'
import { Fold, inputClass } from '../ui'
import { useTh } from './strings'

export default function OwnFields({ fields, said, people, onSay, line }: { fields: readonly Field[]; said: OwnSaid | undefined; /** Names to choose from, for the fields of a person. */ people: readonly string[]; /** `null` empties it. */ onSay: (set: OwnSaid, name: string, says: string) => void; /** How a line is drawn there: the ones of the sheet are of the sheet. */ line: (label: string, value: ReactNode, id: string) => ReactNode }) {
  const { t, lang } = useTh(), owned = new Map([['x', said ?? {}]])
  if (!fields.length) return null
  const one = (f: Field): ReactNode => { const v = ownValue(owned, f, 'x'); return line(f.name, <One key={f.id} f={f} value={v} people={people} onSay={(x) => onSay({ [f.id]: x }, f.name, ownText(f, x, lang, [t('Yes'), t('No')]))} />, f.id) }
  return <>
    {fields.slice(0, SEEN).map(one)}
    {fields.length > SEEN && <div className="col-span-2"><Fold label={t('More')} open={fields.slice(SEEN).some((f) => ownValue(owned, f, 'x') !== null)}><div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3">{fields.slice(SEEN).map(one)}</div></Fold></div>}
  </>
}

/** Read as text until it is touched, as the rest of the sheet. */
const plain = `${inputClass} !border-transparent !bg-transparent hover:!bg-[var(--surface-2)] focus:!bg-[var(--surface-2)]`
function One({ f, value, people, onSay }: { f: Field; value: OwnValue | null; people: readonly string[]; onSay: (v: OwnValue | null) => void }) {
  const { t, lang } = useTh(), shown = (v: OwnValue | null): string => (v === null ? '' : f.kind === 'number' ? (v as number).toLocaleString(lang, { useGrouping: false, maximumFractionDigits: 6 }) : f.kind === 'yes' ? (v ? 'yes' : 'no') : String(v)), [s, setS] = useState(shown(value)), [wrong, setWrong] = useState(false), was = useRef(value), list = useId()
  // Somebody else, or another tab, said another thing.
  useEffect(() => { if (was.current !== value) { was.current = value; setS(shown(value)); setWrong(false) } }) // eslint-disable-line react-hooks/exhaustive-deps
  const say = (text: string): void => { const v = typed(f, text, lang); if (v === undefined) { setWrong(true); return } setWrong(false); if (v !== value) { was.current = v; onSay(v); setS(shown(v)) } }
  if (f.kind === 'yes' || f.kind === 'list') return (
    <select aria-label={f.name} value={s} onChange={(e) => { setS(e.target.value); say(e.target.value) }} className={plain}><option value="">{t('Not said')}</option>
      {f.kind === 'yes' ? <><option value="yes">{t('Yes')}</option><option value="no">{t('No')}</option></> : f.options?.filter((o) => !o.off || o.id === s).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>)
  const named = f.kind === 'person' || f.kind === 'company'
  return (
    <span className="block">
      <span className="flex items-center gap-2">
        <input type={f.kind === 'day' ? 'date' : 'text'} inputMode={f.kind === 'number' ? 'decimal' : undefined} aria-label={f.unit ? `${f.name} (${f.unit})` : f.name} aria-invalid={wrong || undefined} list={named && people.length ? list : undefined} maxLength={200} value={s} placeholder={t('Not said')}
          onChange={(e) => { setS(e.target.value); if (f.kind === 'day') say(e.target.value) }} onBlur={() => { if (f.kind !== 'day') say(s) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); say(s) } }} className={`${plain} ${f.kind === 'number' ? 'tabular-nums' : ''} ${f.unit ? '!w-auto min-w-0' : ''}`} size={f.unit ? Math.min(20, Math.max(5, (s || t('Not said')).length)) : undefined} />
        {f.unit && <span className="shrink-0 text-[13px] text-[var(--text-dim)]">{f.unit}</span>}
      </span>
      {named && people.length > 0 && <datalist id={list}>{people.map((p) => <option key={p} value={p} />)}</datalist>}
      {wrong && <span role="alert" className="block mt-1 text-[12px] text-[var(--danger)]">{t('This one takes a number.')}</span>}
    </span>
  )
}
