// One file of a folder check goes to a project as its next delivery. The result
// is reused when the project asks for the same; otherwise it is checked again.

import { useEffect, useRef, useState } from 'react'
import { Dialog, Field, Primary, Quiet, inputClass } from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import { getRuleLabel } from '../../../../types'
import { ME } from '../team/sample'
import { checkKey, createProject, type ProjectCheck } from '../../../../lib/workspace/projects/model'
import { changeProjects, useProjects } from '../../../../lib/workspace/projects/store'
import type { CheckResult } from '../../../../lib/workspace/projects/check'
import { useJ } from '../projects/strings'
import { useP } from './pro-i18n'

const NEW = '+'

export interface AddProps {
  name: string
  open: () => Promise<File>
  result: CheckResult | null
  /** What the folder was checked against: a project made here starts with it. */
  check: ProjectCheck
  min: number | null
  onClose: () => void
  onDone: (where: string) => void
}

export default function AddToProject({ name, open, result, check, min, onClose, onDone }: AddProps) {
  const tx = useTx(), j = useJ(), p = useP()
  const projects = useProjects().filter((x) => !x.archived)
  const [target, setTarget] = useState(projects[0]?.id ?? NEW)
  const [fresh, setFresh] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const ctl = useRef<AbortController | null>(null)
  useEffect(() => () => ctl.current?.abort(), [])
  const picked = projects.find((x) => x.id === target)
  const again = picked && (!result || checkKey(picked.check) !== result.file.checkKey)

  async function add(): Promise<void> {
    const c = new AbortController()
    ctl.current = c
    setError(null); setBusy(j('Reading {{name}}…', { name }))
    const full = j('Not saved: this browser has no storage left. Delete an old project or free some space.')
    try {
      let id = target, title = picked?.name ?? ''
      if (id === NEW) {
        const made: { id?: string; name?: string } = {}
        const ok = changeProjects((l) => { const [next, x] = createProject(l, { name: fresh, check, minScore: min }); made.id = x?.id; made.name = x?.name; return next })
        if (!ok || !made.id) { setError(full); return }
        // From here it exists: a second try adds to it instead of making another.
        id = made.id; title = made.name ?? fresh; setTarget(id)
      }
      const { deliver } = await import('../../../../lib/workspace/projects/deliver')
      const r = await deliver(id, await open(), ME, { signal: c.signal, result: result ?? undefined, ruleTitle: (x) => getRuleLabel(x, wsLocale()), onPhase: (phase) => setBusy(phase === 'ids' ? j('Checking the IDS of {{name}}…', { name }) : j('Checking the rules of {{name}}…', { name })) })
      if (c.signal.aborted) return
      if (r.ok) onDone(`${title} · ${r.delivery.label}`)
      else setError(r.why === 'twin' ? j('This is the same file as {{label}}, already checked. Nothing was added.', { label: r.label }) : full)
    } catch {
      if (!c.signal.aborted) setError(j('{{name}} could not be checked. Nothing was added. Try again, or open it in the viewer to see what is wrong.', { name }))
    } finally { if (!c.signal.aborted) setBusy(null) }
  }

  return (
    <Dialog title={p('Add {{name}} to a project', { name })} onClose={onClose}
      footer={<><Quiet onClick={onClose}>{p('Cancel')}</Quiet><Primary disabled={busy !== null || (target === NEW && fresh.trim().length < 2)} onClick={() => void add()}>{p('Add')}</Primary></>}>
      <Field label={tx('Project')}>
        <select className={inputClass} value={target} disabled={busy !== null} onChange={(e) => { setTarget(e.target.value); setError(null) }}>
          {projects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          <option value={NEW}>{tx('New project')}…</option>
        </select>
      </Field>
      {target === NEW && <Field label={tx('Name')} className="mt-3"><input className={inputClass} value={fresh} maxLength={120} disabled={busy !== null} onChange={(e) => setFresh(e.target.value)} /></Field>}
      <p className="mt-3 text-[12.5px] text-[var(--text-dim)]">{again ? p('This project is checked against something else, so the file is checked again.') : p('It is saved as the next delivery, with the result you see here.')}</p>
      {busy && <p role="status" className="mt-2 text-[12.5px]">{busy}</p>}
      {error && <p role="alert" className="mt-2 text-[12.5px] text-[var(--danger)]">{error}</p>}
    </Dialog>
  )
}
