// What a project is and what its deliveries are checked against. Shared by
// "New project" and the project's settings.

import TooHigh from './TooHigh'
import { Field, inputClass } from '../../ui'
import { useTx } from '../../i18n'
import { VALIDATION_PROFILES } from '../../../../types'
import { rulesUsed, type Delivery, type Project, type ProjectCheck } from '../../../../lib/workspace/projects/model'
import { isRoundOn } from '../../../../lib/workspace/round/flag'
import { NO_CLUES } from '../../../../lib/requirements/suggest/clues'
import { Suggestions } from '../../Suggestions'
import CheckField from './CheckField'
import { useJ, type Jt } from './strings'

export interface FormState { name: string; client: string; discipline: string; check: ProjectCheck; min: string; /** The project it starts like, and what of it is not wanted (./Like). */ like?: string; off?: string[] }
export const blankForm = (): FormState => ({ name: '', client: '', discipline: '', check: { kind: 'profile', id: 'quality' }, min: '' })
export const minOf = (s: string): number | null => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) ? n : null }

export function checkName(c: ProjectCheck, j: Jt): string {
  return c.kind === 'ids' ? c.name : j(VALIDATION_PROFILES.find((p) => p.id === c.id)?.name ?? 'Basic delivery')
}

/** The rules a version was checked with, by their name; '' when it was not kept. */
export function rulesName(p: Pick<Project, 'check'>, d: Pick<Delivery, 'checkKey' | 'rules'>, j: Jt): string {
  const u = rulesUsed(p, d)
  return !u ? '' : 'name' in u ? u.name : checkName({ kind: 'profile', id: u.profile } as ProjectCheck, j)
}

const DISCIPLINES = ['ARQ', 'EST', 'MEP', 'ARQ + MEP']

export default function ProjectForm({ value: f, onChange, hint, brief }: { value: FormState; onChange: (f: FormState) => void; hint?: string; /** To make one, a name is enough: the rest waits folded, and says what it will do. */ brief?: boolean }) {
  const tx = useTx(), j = useJ(), round = isRoundOn(), rules = checkName(f.check, j)
  const discipline = (
    <Field label={tx('Discipline')}>
      <input className={inputClass} list="project-disciplines" value={f.discipline} maxLength={60} placeholder={j('Optional')} onChange={(e) => onChange({ ...f, discipline: e.target.value })} />
      <datalist id="project-disciplines">{DISCIPLINES.map((d) => <option key={d} value={d} />)}</datalist>
    </Field>
  )
  const check = <CheckField label={round ? j('Rules for its files') : tx('Checked against')} hint={hint} value={f.check} onChange={(c) => onChange({ ...f, check: c })} />
  const min = (
    <Field help="min-score" label={j('Lowest score accepted')} hint={<>{j('0 to 100. Leave it empty for no minimum.')}<TooHigh value={f.min} /></>}>
      <input className={`${inputClass} tabular-nums`} inputMode="numeric" value={f.min} maxLength={3} onChange={(e) => onChange({ ...f, min: e.target.value.replace(/\D/g, '') })} />
    </Field>
  )
  const folded = !!brief && round
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={tx('Name')} className="sm:col-span-2"><input className={inputClass} value={f.name} maxLength={120} placeholder="Hospital Comarcal — Ampliación" onChange={(e) => onChange({ ...f, name: e.target.value })} /></Field>
      <Field label={tx('Client')} className={folded ? 'sm:col-span-2' : undefined}><input className={inputClass} value={f.client} maxLength={120} placeholder={j('Optional')} onChange={(e) => onChange({ ...f, client: e.target.value })} /></Field>
      {!folded && <>{discipline}{check}</>}
      {round && <div className="sm:col-span-2 -mb-4 empty:hidden"><Suggestions place={false} project={{ id: '', client: f.client, check: f.check }} clues={NO_CLUES} onUse={(c) => onChange({ ...f, check: c })} /></div>}
      {!folded ? min : (
        <details className="sm:col-span-2">
          <summary className="min-h-[44px] sm:min-h-[36px] flex flex-wrap items-center gap-x-2 cursor-pointer text-[13px] text-[var(--text-dim)] rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><span className="underline underline-offset-2">{j('More options')}</span><span className="[overflow-wrap:anywhere]">{j('Its files will be checked with “{{rules}}”.', { rules })}</span></summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">{check}{discipline}{min}</div>
        </details>
      )}
    </div>
  )
}
