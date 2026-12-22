// What files are checked against: one of our profiles, the user's own approved
// rules, or an IDS file. Shared by a project's settings and the folder check.

import { useRef, useState } from 'react'
import { Field, inputClass } from '../../ui'
import { VALIDATION_PROFILES } from '../../../../types'
import type { ProjectCheck } from '../../../../lib/workspace/projects/model'
import { inForce, ruleSetCheck, useRuleSets } from '../../../../lib/workspace/rules/store'
import { useJ } from './strings'

export default function CheckField({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: ProjectCheck; onChange: (c: ProjectCheck) => void; disabled?: boolean }) {
  const j = useJ()
  const file = useRef<HTMLInputElement>(null)
  const [specs, setSpecs] = useState<number | null>(null)
  const [bad, setBad] = useState(false)
  const rules = useRuleSets().flatMap((s) => { const v = inForce(s); return v ? [{ s, v: v.version }] : [] })
  const used = value.kind === 'ids' ? value.set : undefined
  const current = used && rules.some((x) => x.s.id === used.id && x.v === used.version) ? `set:${used.id}` : 'ids'

  async function pick(v: string): Promise<void> {
    if (v === 'ids') { file.current?.click(); return }
    const own = rules.find((x) => v === `set:${x.s.id}`)
    const check: ProjectCheck | null = own ? await ruleSetCheck(own.s) : { kind: 'profile', id: v }
    if (check) { setBad(false); setSpecs(null); onChange(check) }
  }

  async function pickIds(x: File | undefined): Promise<void> {
    if (!x) return
    try {
      const { parseIds } = await import('../../../../lib/ids/ids-parser')
      const xml = await x.text(), doc = parseIds(xml)
      if (!doc.specifications.length) throw new Error('empty')
      setBad(false); setSpecs(doc.specifications.length)
      onChange({ kind: 'ids', name: x.name, xml })
    } catch { setBad(true) }
  }

  return (
    <div>
      <Field label={label} hint={hint}>
        <select className={inputClass} disabled={disabled} value={value.kind === 'ids' ? current : value.id} onChange={(e) => void pick(e.target.value)}>
          {VALIDATION_PROFILES.map((p) => <option key={p.id} value={p.id}>{j(p.name)}</option>)}
          {rules.length > 0 && <optgroup label={j('Your rules')}>{rules.map(({ s, v }) => <option key={s.id} value={`set:${s.id}`}>{s.name} · v{v}</option>)}</optgroup>}
          <option value="ids">{value.kind === 'ids' && current === 'ids' ? value.name : j('An IDS file from your client…')}</option>
        </select>
      </Field>
      <input ref={file} type="file" accept=".ids,.xml" className="hidden" aria-label={j('Choose the IDS file')} onChange={(e) => { void pickIds(e.target.files?.[0]); e.target.value = '' }} />
      {bad ? <p role="alert" className="mt-1 text-[12.5px] text-[var(--danger)]">{j('This is not an IDS file we can read.')}</p>
        : value.kind === 'ids' && specs !== null && <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{j('{{name}} · specifications: {{count}}', { name: value.name, count: specs })}</p>}
    </div>
  )
}
