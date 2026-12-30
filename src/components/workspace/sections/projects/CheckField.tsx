// What files are checked against: one of our profiles, the user's own approved
// rules, or an IDS file. Shared by a project's settings and the folder check.

import { useRef, useState } from 'react'
import { Field, inputClass } from '../../ui'
import { VALIDATION_PROFILES } from '../../../../types'
import type { ProjectCheck } from '../../../../lib/workspace/projects/model'
import { inForce, ruleSetCheck, usable } from '../../../../lib/workspace/rules/store'
import { useAllRules, useCompanyRules } from '../../../../lib/workspace/rules/company'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import type { IdsWrong } from '../../../../lib/ids/ids-open'
import { idsWrongText } from './ids-words'
import { useJ } from './strings'

export default function CheckField({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: ProjectCheck; onChange: (c: ProjectCheck) => void; disabled?: boolean }) {
  const j = useJ()
  const file = useRef<HTMLInputElement>(null)
  const [specs, setSpecs] = useState<number | null>(null)
  const [bad, setBad] = useState<IdsWrong | null>(null), [unread, setUnread] = useState<string[]>([])
  const live = usePaidLive(), theirs = useCompanyRules(live)
  const rules = useAllRules(live).flatMap((s) => { const v = !s.withdrawn && usable(s, theirs?.find((x) => x.id === s.id) ?? null, live) && inForce(s); return v ? [{ s, v: v.version }] : [] })
  const used = value.kind === 'ids' ? value.set : undefined
  const current = used && rules.some((x) => x.s.id === used.id && x.v === used.version) ? `set:${used.id}` : 'ids'

  async function pick(v: string): Promise<void> {
    if (v === 'ids') { file.current?.click(); return }
    const own = rules.find((x) => v === `set:${x.s.id}`)
    const check: ProjectCheck | null = own ? await ruleSetCheck(own.s) : { kind: 'profile', id: v }
    if (check) { setBad(null); setSpecs(null); setUnread([]); onChange(check) }
  }

  async function pickIds(x: File | undefined): Promise<void> {
    if (!x) return
    try {
      const { openIds } = await import('../../../../lib/ids/ids-open'), read = openIds(new Uint8Array(await x.arrayBuffer()))
      if (!read.ok) { setBad(read); return }
      setBad(null); setSpecs(read.doc.specifications.length); setUnread(read.unread)
      onChange({ kind: 'ids', name: x.name, xml: read.xml })
    } catch { setBad({ why: 'unknown' }) }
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
      {bad ? <p role="alert" className="mt-1 text-[12.5px] text-[var(--danger)]">{idsWrongText(j, bad)}</p>
        : value.kind === 'ids' && specs !== null && <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{j('{{name}} · specifications: {{count}}', { name: value.name, count: specs })}</p>}
      {!bad && value.kind === 'ids' && unread.length > 0 && <p className="mt-1 text-[12.5px] text-[var(--text)] [overflow-wrap:anywhere]">{j('Part of it asks in a way that this program does not understand, and it is never said to be met: {{names}}.', { names: unread.slice(0, 5).join(', ') + (unread.length > 5 ? '…' : '') })}</p>}
    </div>
  )
}
