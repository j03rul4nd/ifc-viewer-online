// What a project is and what its deliveries are checked against. Shared by
// "New project" and the project's settings.

import { useRef, useState } from 'react'
import { Field, inputClass } from '../../ui'
import { useTx } from '../../i18n'
import { VALIDATION_PROFILES } from '../../../../types'
import type { ProjectCheck } from '../../../../lib/workspace/projects/model'
import { inForce, ruleSetCheck, useRuleSets } from '../../../../lib/workspace/rules/store'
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
  const file = useRef<HTMLInputElement>(null)
  const [specs, setSpecs] = useState<number | null>(null)
  const [bad, setBad] = useState(false)
  const rules = useRuleSets().flatMap((s) => { const v = inForce(s); return v ? [{ s, v: v.version }] : [] })
  const used = f.check.kind === 'ids' ? f.check.set : undefined
  const current = used && rules.some((x) => x.s.id === used.id && x.v === used.version) ? `set:${used.id}` : 'ids'

  async function pick(v: string): Promise<void> {
    if (v === 'ids') { file.current?.click(); return }
    const own = rules.find((x) => v === `set:${x.s.id}`)
    const check: ProjectCheck | null = own ? await ruleSetCheck(own.s) : { kind: 'profile', id: v }
    if (check) { setBad(false); setSpecs(null); onChange({ ...f, check }) }
  }

  async function pickIds(x: File | undefined): Promise<void> {
    if (!x) return
    try {
      const { parseIds } = await import('../../../../lib/ids/ids-parser')
      const xml = await x.text(), doc = parseIds(xml)
      if (!doc.specifications.length) throw new Error('empty')
      setBad(false); setSpecs(doc.specifications.length)
      onChange({ ...f, check: { kind: 'ids', name: x.name, xml } })
    } catch { setBad(true) }
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={tx('Name')} className="sm:col-span-2"><input className={inputClass} value={f.name} maxLength={120} placeholder="Hospital Comarcal — Ampliación" onChange={(e) => onChange({ ...f, name: e.target.value })} /></Field>
      <Field label={tx('Client')}><input className={inputClass} value={f.client} maxLength={120} placeholder={j('Optional')} onChange={(e) => onChange({ ...f, client: e.target.value })} /></Field>
      <Field label={tx('Discipline')}>
        <input className={inputClass} list="project-disciplines" value={f.discipline} maxLength={60} placeholder={j('Optional')} onChange={(e) => onChange({ ...f, discipline: e.target.value })} />
        <datalist id="project-disciplines">{DISCIPLINES.map((d) => <option key={d} value={d} />)}</datalist>
      </Field>
      <Field label={tx('Checked against')} hint={hint}>
        <select className={inputClass} value={f.check.kind === 'ids' ? current : f.check.id} onChange={(e) => void pick(e.target.value)}>
          {VALIDATION_PROFILES.map((p) => <option key={p.id} value={p.id}>{j(p.name)}</option>)}
          {rules.length > 0 && <optgroup label={j('Your rules')}>{rules.map(({ s, v }) => <option key={s.id} value={`set:${s.id}`}>{s.name} · v{v}</option>)}</optgroup>}
          <option value="ids">{f.check.kind === 'ids' && current === 'ids' ? f.check.name : j('An IDS file from your client…')}</option>
        </select>
      </Field>
      <Field label={j('Lowest score accepted')} hint={j('0 to 100. Leave it empty for no minimum.')}>
        <input className={`${inputClass} tabular-nums`} inputMode="numeric" value={f.min} maxLength={3} onChange={(e) => onChange({ ...f, min: e.target.value.replace(/\D/g, '') })} />
      </Field>
      <input ref={file} type="file" accept=".ids,.xml" className="hidden" aria-label={j('Choose the IDS file')} onChange={(e) => { void pickIds(e.target.files?.[0]); e.target.value = '' }} />
      {bad ? <p role="alert" className="sm:col-span-2 text-[12.5px] text-[var(--danger)]">{j('This is not an IDS file we can read.')}</p>
        : f.check.kind === 'ids' && specs !== null && <p className="sm:col-span-2 text-[12.5px] text-[var(--text-dim)]">{j('{{name}} · specifications: {{count}}', { name: f.check.name, count: specs })}</p>}
    </div>
  )
}
