// What a project is and what its deliveries are checked against. Shared by
// "New project" and the project's settings.

import { Field, inputClass } from '../../ui'
import { useTx } from '../../i18n'
import { VALIDATION_PROFILES } from '../../../../types'
import type { ProjectCheck } from '../../../../lib/workspace/projects/model'
import CheckField from './CheckField'
import { useJ, type Jt } from './strings'

export interface FormState { name: string; client: string; discipline: string; check: ProjectCheck; min: string }
export const blankForm = (): FormState => ({ name: '', client: '', discipline: '', check: { kind: 'profile', id: 'quality' }, min: '' })
export const minOf = (s: string): number | null => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) ? n : null }

export function checkName(c: ProjectCheck, j: Jt): string {
  return c.kind === 'ids' ? c.name : j(VALIDATION_PROFILES.find((p) => p.id === c.id)?.name ?? 'Basic delivery')
}

const DISCIPLINES = ['ARQ', 'EST', 'MEP', 'ARQ + MEP']

export default function ProjectForm({ value: f, onChange, hint }: { value: FormState; onChange: (f: FormState) => void; hint?: string }) {
  const tx = useTx(), j = useJ()
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={tx('Name')} className="sm:col-span-2"><input className={inputClass} value={f.name} maxLength={120} placeholder="Hospital Comarcal — Ampliación" onChange={(e) => onChange({ ...f, name: e.target.value })} /></Field>
      <Field label={tx('Client')}><input className={inputClass} value={f.client} maxLength={120} placeholder={j('Optional')} onChange={(e) => onChange({ ...f, client: e.target.value })} /></Field>
      <Field label={tx('Discipline')}>
        <input className={inputClass} list="project-disciplines" value={f.discipline} maxLength={60} placeholder={j('Optional')} onChange={(e) => onChange({ ...f, discipline: e.target.value })} />
        <datalist id="project-disciplines">{DISCIPLINES.map((d) => <option key={d} value={d} />)}</datalist>
      </Field>
      <CheckField label={tx('Checked against')} hint={hint} value={f.check} onChange={(check) => onChange({ ...f, check })} />
      <Field label={j('Lowest score accepted')} hint={j('0 to 100. Leave it empty for no minimum.')}>
        <input className={`${inputClass} tabular-nums`} inputMode="numeric" value={f.min} maxLength={3} onChange={(e) => onChange({ ...f, min: e.target.value.replace(/\D/g, '') })} />
      </Field>
    </div>
  )
}
