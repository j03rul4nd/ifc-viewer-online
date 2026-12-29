// The fields of the company: what is written of each thing and has no place of
// ours. Putting one away hides it; what was written is there when it comes back.

import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, X } from 'lucide-react'
import { everyField, FIELD_KINDS, fieldsOf, isAway, MAX_FIELDS, ONS, putAway, sayField, SEEN, type Field, type FieldKind, type On } from '../../../../lib/workspace/theirs/fields'
import { cell, newId, type Changes } from '../../../../lib/workspace/theirs/store'
import { useTh, type Tht } from '../../theirs/strings'
import { useTheirs } from '../../theirs/use'
import { Tick } from '../../kit/Bits'
import { Dialog, Field as Labelled, Fold, inputClass, Primary, Quiet } from '../../ui'
import { small } from '../all-work/pick'
import { still } from './Order'
import type { Saved } from './save'

export const kindName = (t: Tht, k: FieldKind): string => (k === 'text' ? t('Text') : k === 'number' ? t('Number') : k === 'list' ? t('One of a list') : k === 'yes' ? t('Yes or no') : k === 'day' ? t('Day') : k === 'person' ? t('Person') : t('Company'))
export const onName = (t: Tht, o: On): string => (o === 'problem' ? t('Issues') : o === 'task' ? t('Tasks') : o === 'document' ? t('Documents') : t('Projects'))

export default function Fields({ saved, projectId, idle, filled }: { saved: Saved; projectId?: string; /** Nobody wrote in them for sixty days. */ idle: readonly string[]; /** Something is written in them: they do not change of kind. */ filled: ReadonlySet<string> }) {
  const { t, many } = useTh(), c = useTheirs(), mine = useMemo(() => fieldsOf(c, projectId), [c, projectId]), away = useMemo(() => everyField(c, projectId).filter((f) => isAway(c, f) || (projectId && !f.projectId && cell(c, `p/${projectId}/hide/${f.id}`))), [c, projectId]), [edit, setEdit] = useState<Field | null>(null)
  const own = mine.filter((f) => f.projectId === projectId), idler = mine.filter((f) => idle.includes(f.id))
  const move = (f: Field, by: -1 | 1): void => { const l = [...own], i = l.indexOf(f), j = i + by; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j]!, l[i]!]; saved.save(l.reduce((x, y, n): Changes => ({ ...x, ...sayField(c, y, n) }), {}), t('Kept.')) }
  const hide = (f: Field): void => { saved.save(projectId && !f.projectId ? { [`p/${projectId}/hide/${f.id}`]: true } : putAway(f), t('“{{name}}” is put away. What was written in it is kept.', { name: f.name })) }
  const show = (f: Field): void => { saved.save({ ...(isAway(c, f) ? putAway(f, false) : {}), ...(projectId && cell(c, `p/${projectId}/hide/${f.id}`) ? { [`p/${projectId}/hide/${f.id}`]: null } : {}) }, t('“{{name}}” is back, with what was written.', { name: f.name })) }
  return (
    <div data-testid="ours-fields">
      <p className="max-w-[62ch] text-[13px] text-[var(--text-dim)]">{t('What you write of each thing and has no place here yet: a cost, a cause, a number of yours. It is filled in its sheet, and it is filtered, searched and exported.')}</p>
      {mine.length > 0 && <ul className="k-rows mt-2">{mine.map((f) => { const i = own.indexOf(f); return (
        <li key={f.id} className="flex items-center gap-2 py-1">
          <button type="button" disabled={f.projectId !== projectId} onClick={() => setEdit(f)} className="flex-1 min-w-0 min-h-[44px] text-left rounded-[6px] enabled:hover:underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
            <span className="block text-[15px] [overflow-wrap:anywhere]">{f.name}{f.unit ? ` (${f.unit})` : ''}</span>
            <span className="block text-[12px] text-[var(--text-dim)]">{[kindName(t, f.kind), f.on.map((o) => onName(t, o)).join(', '), projectId && !f.projectId ? t('From the company') : ''].filter(Boolean).join(' · ')}</span></button>
          {i >= 0 && <span className="inline-flex max-[420px]:hidden"><button type="button" className={still} aria-disabled={!i} onClick={() => move(f, -1)} aria-label={t('“{{name}}”, before', { name: f.name })}><ArrowUp aria-hidden size={15} /></button><button type="button" className={still} aria-disabled={i === own.length - 1} onClick={() => move(f, 1)} aria-label={t('“{{name}}”, after', { name: f.name })}><ArrowDown aria-hidden size={15} /></button></span>}
          <button type="button" className={small} onClick={() => hide(f)} aria-label={t('Put away “{{name}}”', { name: f.name })}><X aria-hidden size={15} /></button>
        </li>) })}</ul>}
      {ONS.some((o) => mine.filter((f) => f.on.includes(o)).length > SEEN) && <p className="mt-2 text-[12px] text-[var(--text-dim)]">{t('The first {{n}} are seen at once in the sheet. The rest are under “More”.', { n: SEEN })}</p>}
      {idler.length > 0 && <p className="mt-2 text-[13px]" data-testid="ours-idle">{many('{{n}} field that nobody has filled in 60 days: {{list}}./{{n}} fields that nobody has filled in 60 days: {{list}}.', idler.length, { list: idler.map((f) => f.name).join(', ') })}</p>}
      {own.length < MAX_FIELDS && <Quiet className="mt-3" onClick={() => setEdit({ id: '', name: '', kind: 'text', on: ['problem'], ...(projectId ? { projectId } : {}) })}>{projectId ? t('A field only of this project') : t('Another field')}</Quiet>}
      {away.length > 0 && <div className="mt-3"><Fold label={t('Put away ({{n}})', { n: away.length })}><ul className="k-plain">{away.map((f) => <li key={f.id} className="flex items-center gap-3 min-h-[44px] sm:min-h-[34px] text-[13px]"><span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{f.name}</span><Quiet onClick={() => show(f)}>{t('Bring it back')}</Quiet></li>)}</ul></Fold></div>}
      {edit && <Edit field={edit} fixed={filled.has(edit.id)} names={mine.filter((f) => f.id !== edit.id).map((f) => f.name.toLowerCase())} onClose={() => setEdit(null)} onSay={(f) => { const made = !f.id, x = made ? { ...f, id: newId() } : f; if (saved.save(sayField(c, x, made ? own.length : undefined), made ? t('“{{name}}” is in the sheet of each one now.', { name: f.name }) : t('Kept.'))) setEdit(null) }} />}
    </div>
  )
}

function Edit({ field, fixed, names, onSay, onClose }: { field: Field; fixed: boolean; names: readonly string[]; onSay: (f: Field) => void; onClose: () => void }) {
  const { t } = useTh(), [f, setF] = useState(field), [list, setList] = useState(() => (field.options ?? []).filter((o) => !o.off).map((o) => o.name).join('\n')), lines = [...new Set(list.split('\n').map((s) => s.trim()).filter(Boolean))], ok = !!f.name.trim() && f.on.length > 0 && (f.kind !== 'list' || lines.length > 0)
  // A value that is written again with the same name is the same one.
  const say = (): void => { if (ok) onSay({ ...f, name: f.name.trim(), ...(f.kind === 'list' ? { options: lines.map((name) => ({ id: field.options?.find((o) => o.name === name)?.id ?? newId(), name })) } : {}) }) }
  return (
    <Dialog title={field.id ? t('Change the field') : t('A field of yours')} onClose={onClose} footer={<><Quiet onClick={onClose}>{t('Leave it')}</Quiet><Primary disabled={!ok} onClick={say}>{t('Keep')}</Primary></>}>
      <div className="space-y-4">
        <Labelled label={t('How you call it')}><input data-autofocus value={f.name} maxLength={40} onChange={(e) => setF({ ...f, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); say() } }} className={inputClass} /></Labelled>
        {names.includes(f.name.trim().toLowerCase()) && <p role="status" className="!mt-1 text-[12px] text-[var(--warn)]">{t('There is another one called the same.')}</p>}
        <Labelled label={t('What is written in it')} hint={fixed ? t('Something is written in it already, so it stays as it is.') : undefined}><select value={f.kind} disabled={fixed} onChange={(e) => setF({ ...f, kind: e.target.value as FieldKind })} className={inputClass}>{FIELD_KINDS.map((k) => <option key={k} value={k}>{kindName(t, k)}</option>)}</select></Labelled>
        {f.kind === 'number' && <Labelled label={t('In what: €, m, days…')}><input value={f.unit ?? ''} maxLength={12} onChange={(e) => setF({ ...f, unit: e.target.value })} className={`${inputClass} !w-[120px]`} /></Labelled>}
        {f.kind === 'list' && <Labelled label={t('One in each line')}><textarea value={list} rows={5} onChange={(e) => setList(e.target.value)} className={`${inputClass} !h-auto py-2`} /></Labelled>}
        <fieldset><legend className="mb-1 text-[12px] text-[var(--text-dim)]">{t('Of what')}</legend>{ONS.map((o) => <Tick key={o} checked={f.on.includes(o)} onChange={(on) => setF({ ...f, on: ONS.filter((x) => (x === o ? on : f.on.includes(x))) })}>{onName(t, o)}</Tick>)}</fieldset>
      </div>
    </Dialog>
  )
}
