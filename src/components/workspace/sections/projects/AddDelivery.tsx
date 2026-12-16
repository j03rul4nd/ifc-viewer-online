// Drop an IFC on a project: it is checked here, in the browser, compared with
// the delivery before it and saved. One file at a time (two engines at once is
// how a phone tab dies); leaving the page stops the check and adds nothing.

import { useEffect, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { Quiet } from '../../ui'
import { ME } from '../team/sample'
import { addDelivery, diffIssues, latest, sameFile, type Delivery, type IssueDiff, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, getIssues, keepFile, loadProjects, putIssues } from '../../../../lib/workspace/projects/store'
import { NotIfcError, type Phase } from '../../../../lib/workspace/projects/check'
import { useJ } from './strings'

export type AddState = { phase: Phase; pct: number; name: string } | null

export default function AddDelivery({ project, onAdded }: { project: Project; onAdded: (d: Delivery) => void }) {
  const j = useJ()
  const [state, setState] = useState<AddState>(null)
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const ctl = useRef<AbortController | null>(null)
  useEffect(() => () => ctl.current?.abort(), [])

  async function add(file: File): Promise<void> {
    if (ctl.current) return
    const c = new AbortController()
    ctl.current = c
    setMsg(null); setState({ phase: 'read', pct: 0, name: file.name })
    try {
      const { hashFile, checkFile } = await import('../../../../lib/workspace/projects/check')
      const { bytes, sha256 } = await hashFile(file)
      const now = loadProjects().find((p) => p.id === project.id)
      if (!now || c.signal.aborted) return
      const twin = sameFile(now, sha256)
      if (twin) { setMsg({ text: j('This is the same file as {{label}}, already checked. Nothing was added.', { label: twin.label }) }); return }
      const res = await checkFile({ name: file.name, bytes, sha256 }, now.check, { signal: c.signal, onPhase: (phase, pct) => setState({ phase, pct, name: file.name }) })
      if (c.signal.aborted) return
      const fileId = await keepFile(now, file, ME)

      // Compared with whatever the last delivery is at this moment.
      const prev = latest(loadProjects().find((p) => p.id === project.id) ?? now)
      const before = prev ? await getIssues(prev.id) : null
      // Counts per rule are the fallback when the elements are gone.
      const byRule = (): IssueDiff => diffIssues(expand(prev!), expand(res.file))
      const diff = !prev ? null : before ? diffIssues(before, res.issues) : byRule()

      let added: Delivery | null = null
      const ok = changeProjects((l) => { const [next, d] = addDelivery(l, project.id, { ...res.file, fileId }, diff); added = d; return next })
      const d = added as Delivery | null
      if (!ok || !d) { setMsg({ bad: true, text: j('Not saved: this browser has no storage left. Delete an old project or free some space.') }); return }
      await putIssues(d.id, res.issues)
      setMsg({ text: `${j('{{label}} added: score {{score}}.', { label: d.label, score: d.score })}${fileId ? '' : ` ${j('The check is saved, but this device had no room to keep the file itself.')}`}` })
      onAdded(d)
    } catch (err) {
      if (c.signal.aborted) return
      setMsg({ bad: true, text: err instanceof NotIfcError ? j('{{name}} is not an IFC file.', { name: file.name }) : j('{{name}} could not be checked. Nothing was added. Try again, or open it in the viewer to see what is wrong.', { name: file.name }) })
    } finally {
      if (ctl.current === c) { ctl.current = null; setState(null) }
      if (input.current) input.current.value = ''
    }
  }

  const doing = state && { read: j('Reading {{name}}…', state), rules: j('Checking the rules of {{name}}…', state), ids: j('Checking the IDS of {{name}}…', state) }[state.phase]
  return (
    <div className="mb-5" data-tour="add-delivery">
      {state ? (
        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4" aria-live="polite">
          <div className="flex items-center gap-3">
            <p className="flex-1 min-w-0 text-[13px] [overflow-wrap:anywhere]">{doing}</p>
            <Quiet onClick={() => { ctl.current?.abort(); ctl.current = null; setState(null) }}>{j('Stop')}</Quiet>
          </div>
          <div className="mt-3 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden" role="progressbar" aria-label={doing ?? ''} aria-valuenow={Math.round(state.pct)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-[var(--accent)] transition-[width]" style={{ width: `${Math.max(3, state.pct)}%` }} />
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) void add(f) }}
          className={`w-full flex items-center gap-3 text-left rounded-[10px] border border-dashed p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${over ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border-strong)] hover:bg-[var(--surface)]'}`}>
          <Upload size={18} aria-hidden className="shrink-0 text-[var(--text-dim)]" />
          <span className="min-w-0"><span className="block text-[13.5px] font-medium">{j('Drop the IFC here or choose it')}</span>
            <span className="block text-[12px] text-[var(--text-dim)]">{j('It is checked in your browser and compared with the delivery before it.')}</span></span>
        </button>
      )}
      <input ref={input} id="project-ifc" type="file" accept=".ifc" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void add(f) }} />
      {msg && <p role="status" className="mt-2 text-[12.5px]" style={{ color: msg.bad ? 'var(--danger)' : 'var(--text-dim)' }}>{msg.text}</p>}
    </div>
  )
}

/** A delivery's counts as anonymous issues: enough to tell how many are new or fixed per rule. */
function expand(d: { byRule: Record<string, number> }) {
  return Object.entries(d.byRule).flatMap(([r, n]) => Array.from({ length: n }, () => ({ r, s: 'info' as const, g: null, c: '', n: '', m: '' })))
}

