// Drop an IFC on a project: it is checked here, in the browser, compared with
// the delivery before it and saved. One file at a time (two engines at once is
// how a phone tab dies); leaving the page stops the check and adds nothing.

import { Suspense, useEffect, useRef, useState } from 'react'
import { page } from '../../page'
import { Upload } from 'lucide-react'
import { Quiet } from '../../ui'
import { wsLocale } from '../../i18n'
import { doneText } from './FollowUpSettings'
import { ME } from '../team/sample'
import { ruleName, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { NotIfcError, type Phase } from '../../../../lib/workspace/projects/check'
import { useJ } from './strings'
import { useRoundOn } from '../round/on'
import { session } from '../round/session'
import { ACCEPT, bring } from '../../attach/heap/bring'

const DropText = page(() => import('../round/DropText'))

export type AddState = { phase: Phase; pct: number; name: string } | null

export default function AddDelivery({ project, onAdded }: { project: Project; onAdded: (d: Delivery) => void }) {
  const j = useJ()
  const [state, setState] = useState<AddState>(null)
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const ctl = useRef<AbortController | null>(null)
  // With rounds it goes the way every version goes, to this project and with nothing to ask: all the files, and moving around does not stop it.
  const round = useRoundOn()
  useEffect(() => () => ctl.current?.abort(), [])

  const take = (files: FileList | null): void => { if (!files?.length) return; if (round) bring({ plain: [...files], entries: [] }, project.id, (l) => session.take(l, { into: project.id })); else void add(files[0]) }
  async function add(file: File): Promise<void> {
    if (ctl.current) return
    const c = new AbortController()
    ctl.current = c
    setMsg(null); setState({ phase: 'read', pct: 0, name: file.name })
    try {
      const { deliver } = await import('../../../../lib/workspace/projects/deliver')
      const r = await deliver(project.id, file, ME, { signal: c.signal, ruleTitle: (x) => ruleName(x, wsLocale()), onPhase: (phase, pct) => setState({ phase, pct, name: file.name }) })
      if (c.signal.aborted) return
      if (!r.ok) {
        if (r.why === 'twin') setMsg({ text: j('This is the same file as {{label}}, already checked. Nothing was added.', { label: r.label }) })
        if (r.why === 'no-room') setMsg({ bad: true, text: j('Not saved: this browser has no storage left. Delete an old project or free some space.') })
        return
      }
      const d = r.delivery
      setMsg({ text: `${j('{{label}} added: score {{score}}.', { label: d.label, score: d.score })}${r.kept ? '' : ` ${j('The check is saved, but this device had no room to keep the file itself.')}`}${r.issues ? ` ${doneText(j, r.issues)}` : ''}` })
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
          // With rounds, the page around it takes what is dropped: here too it went in twice.
          onDrop={(e) => { setOver(false); if (round) return; e.preventDefault(); take(e.dataTransfer.files) }}
          className={`w-full flex items-center gap-3 text-left rounded-[10px] border border-dashed p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${over ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border-strong)] hover:bg-[var(--surface)]'}`}>
          <Upload size={18} aria-hidden className="shrink-0 text-[var(--text-dim)]" />
          <span className="min-w-0">{round ? <Suspense fallback={null}><DropText first={!project.deliveries.length} /></Suspense> : <><span className="block text-[13.5px] font-medium">{j('Drop the IFC here or choose it')}</span>
            <span className="block text-[12px] text-[var(--text-dim)]">{j('It is checked in your browser and compared with the delivery before it.')}</span></>}</span>
        </button>
      )}
      <input ref={input} id="project-ifc" type="file" accept={round ? ACCEPT : '.ifc'} multiple={round || undefined} className="hidden" onChange={(e) => { take(e.target.files); if (round) e.target.value = '' }} />
      {msg && <p role="status" className="mt-2 text-[12.5px]" style={{ color: msg.bad ? 'var(--danger)' : 'var(--text-dim)' }}>{msg.text}</p>}
    </div>
  )
}
