// The first day: there is nothing to say yet, so the screen says how it starts,
// and offers a whole project to try. It is the same with a real one: the example
// is taken in, compared and reviewed by the same code.

import { useRef, useState } from 'react'
import { Primary, Quiet } from '../../ui'
import { useTx } from '../../i18n'
import type { Project } from '../../../../lib/workspace/projects/model'
import { openWorkspace } from '../MyChecklist'
import { filesFrom, hasFiles } from './drop'
import { leaveExample, startExample, stopExample, takingFiles, useExampleRun } from './example-run'
import { session, useLines } from './session'
import { useR } from './strings'

export default function FirstTime() {
  const r = useR(), run = useExampleRun(), input = useRef<HTMLInputElement>(null), [over, setOver] = useState(false)
  useLines()
  const working = run.state === 'working', busy = takingFiles(), pct = Math.round(run.pct)
  return (
    <section aria-label={r('Start with an IFC')} data-testid="first-time" className="max-w-[720px]">
      <div onDragOver={(e) => { if (hasFiles(e.dataTransfer)) { e.preventDefault(); setOver(true) } }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { setOver(false); if (hasFiles(e.dataTransfer)) { e.preventDefault(); void filesFrom(e.dataTransfer).then((f) => session.take(f)) } }}
        className={`rounded-[14px] border border-dashed px-5 py-9 sm:px-10 sm:py-12 ${over ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border-strong,var(--border))]'}`}>
        <h2 className="text-[21px] sm:text-[25px] leading-[1.2] font-semibold tracking-[-0.015em]">{r('Drop an IFC here')}</h2>
        <p className="mt-2 text-[15px] text-[var(--text-dim)] max-w-[52ch]">{r('It is checked here, in your browser. When the next version comes, drop it too: you will see what was fixed, what is new and what fails again.')}</p>
        <Primary className="mt-6 !h-[44px] !px-5 !text-[14px]" onClick={() => input.current?.click()}>{r('Choose the IFC')}</Primary>
        <input ref={input} type="file" accept=".ifc" multiple hidden data-testid="first-file" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) session.take(files) }} />
      </div>
      <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-x-8 gap-y-3" data-testid="example-offer">
        <div className="flex-1 min-w-0">
          <h3 className="text-[15px] font-medium">{r('No IFC at hand?')}</h3>
          <p className="mt-0.5 text-[13.5px] text-[var(--text-dim)]">{r('Try it with an example made by us: a small house in two versions. It goes away with one click.')}</p>
          {run.state === 'failed' && <p role="alert" className="mt-1 text-[13px] text-[var(--danger)]">{r('The example could not be made. Nothing was saved.')}</p>}
        </div>
        {working
          ? <Quiet className="!h-[44px] sm:!h-[38px] self-start sm:self-auto" onClick={stopExample}>{r('Stop')}</Quiet>
          : <Quiet className="!h-[44px] sm:!h-[38px] self-start sm:self-auto !text-[var(--text)]" disabled={busy} onClick={() => void startExample(r)}>{r('See the example')}</Quiet>}
      </div>
      {working && <div className="mt-4" aria-live="polite">
        <p className="text-[13px] text-[var(--text-dim)]">{r('Checking and comparing the two versions of the example…')}</p>
        <div role="progressbar" aria-label={r('See the example')} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-1 rounded-full bg-[var(--surface-2)] overflow-hidden"><div className="h-full bg-[var(--accent)] motion-safe:transition-[width]" style={{ width: `${Math.max(3, pct)}%` }} /></div>
      </div>}
    </section>
  )
}

/** Wherever the example is: that it is one, and the way out. */
export function ExampleBar({ project, small }: { project: Project; /** At the foot of the person's own things. */ small?: boolean }) {
  const r = useR(), tx = useTx(), run = useExampleRun(), [failed, setFailed] = useState(false), leaving = run.state === 'leaving'
  const out = (): void => { void leaveExample().then((ok) => { if (ok) { if (location.pathname.includes(project.id)) openWorkspace('projects') } else setFailed(true) }) }
  return (
    <div data-testid="example-bar" className={small ? 'mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[var(--text-dim)]' : 'mb-6 flex flex-col sm:flex-row sm:items-center gap-3 rounded-[10px] bg-[var(--surface-2)] px-4 py-3'}>
      {small
        ? <p>{r('The example is still here.')}</p>
        : <p className="flex-1 min-w-0 text-[13.5px]"><span className="font-medium">{r('This is an example.')}</span> <span className="text-[var(--text-dim)]">{r('A small house made by us, in two versions. Nothing here is yours: change what you want.')}</span></p>}
      {small && <button type="button" onClick={() => openWorkspace(`projects/${project.id}`)} className="min-h-[44px] sm:min-h-[28px] underline underline-offset-4 decoration-[var(--border-strong)] hover:text-[var(--text)] rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{tx('Open')}</button>}
      {small
        ? <button type="button" disabled={leaving} onClick={out} className="min-h-[44px] sm:min-h-[28px] underline underline-offset-4 decoration-[var(--border-strong)] hover:text-[var(--text)] rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{leaving ? r('Removing it…') : r('Remove the example')}</button>
        : <Quiet className="self-start sm:self-auto shrink-0 !h-[44px] sm:!h-[34px]" disabled={leaving} onClick={out}>{leaving ? r('Removing it…') : r('Remove the example')}</Quiet>}
      {failed && <p role="alert" className="text-[13px] text-[var(--danger)]">{r('It could not be removed. Try again.')}</p>}
    </div>
  )
}
