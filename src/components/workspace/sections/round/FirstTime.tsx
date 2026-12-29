// The first day: there is nothing to say yet, so the screen says how it starts,
// and offers a whole project to try. It is the same with a real one: the example
// is taken in, compared and reviewed by the same code.

import { useRef, useState } from 'react'
import { Primary, Quiet } from '../../ui'
import { useTx } from '../../i18n'
import type { Project } from '../../../../lib/workspace/projects/model'
import { openWorkspace } from '../MyChecklist'
import { grab, hasFiles } from './grab'
import { ACCEPT } from '../../attach/heap/bring'
import { bringLoose } from '../../attach/heap/loose'
import { leaveExample, startExample, stopExample, takingFiles, useExampleRun } from './example-run'
import { session, useLines } from './session'
import ExampleHere from '../../first/ExampleHere'
import { useR } from './strings'
import { giveStrays, siteFiles } from '../site/intake'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { FunctionPicture } from '../../../covers/WhatItDoes'
import type { FunctionId } from '../../../covers/functions'
import { useW } from '../../clean/strings'
import HelpButton from '../../help/HelpButton'

/** What it is for, in three pictures. The rest is in Tools. */
const DOES: Array<[FunctionId, string]> = [['compare', /* w */ 'What changed from one version to the next'], ['rules', /* w */ 'What does not meet your rules'], ['clashes', /* w */ 'Where a column stands in front of a door']]

export default function FirstTime({ short }: { /** Only the way in: what it is for is said in Today. */ short?: boolean }) {
  const r = useR(), w = useW(), run = useExampleRun(), input = useRef<HTMLInputElement>(null), photos = useRef<HTMLInputElement>(null), [over, setOver] = useState(false)
  useLines()
  // Photos and plans have a question of their own.
  const take = (files: File[]): void => { giveStrays(files); const its = siteFiles(files), rest = files.filter((f) => !its.includes(f)); if (rest.length || !its.length) session.take(rest) }
  const working = run.state === 'working', busy = takingFiles(), pct = Math.round(run.pct)
  return (
    <section aria-label={r('Start with an IFC')} data-testid="first-time" className={isSiteOn() ? 'max-w-[920px]' : 'max-w-[720px]'}>
      <div onDragOver={(e) => { if (hasFiles(e.dataTransfer)) { e.preventDefault(); setOver(true) } }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { setOver(false); if (hasFiles(e.dataTransfer)) { e.preventDefault(); bringLoose(grab(e.dataTransfer), take) } }}
        className={`rounded-[14px] border border-dashed px-5 py-9 sm:px-10 sm:py-12 ${over ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border-strong,var(--border))]'}`}>
        <div className="flex items-center gap-1.5"><h2 className="text-[21px] sm:text-[25px] leading-[1.2] font-semibold tracking-[-0.015em]">{w('Drop your building here')}</h2><HelpButton id="ifc" name="IFC" /></div>
        <p className="mt-2 text-[15px] text-[var(--text-dim)] max-w-[52ch]">{w('An IFC file is the building in 3D. We show you what is wrong and what changes.')}</p>
        <Primary data-do="bring" className="mt-6 !h-[44px] !px-5 !text-[14px]" onClick={() => input.current?.click()}>{r('Choose the IFC')}</Primary>
        <input ref={input} type="file" accept={ACCEPT} multiple hidden data-testid="first-file" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) bringLoose({ plain: files, entries: [] }, take) }} />
        {isSiteOn() && <p className="mt-4 text-[14px] text-[var(--text-dim)]">{w('No model, only photos of the site?')} <button type="button" onClick={() => photos.current?.click()} className="min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{w('Choose photos')}</button><input ref={photos} type="file" accept="image/*,.heic,.heif" multiple hidden data-testid="first-photos" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; giveStrays(files) }} /></p>}
      </div>
      {isSiteOn() ? <ExampleHere place={short ? 'projects' : 'today'} /> : <><div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-x-8 gap-y-3" data-testid="example-offer">
        <div className="flex-1 min-w-0">
          <h3 className="text-[15px] font-medium">{w('No file at hand?')}</h3>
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
      {!short && <ul className="mt-11 grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-4" data-testid="first-functions">{DOES.map(([id, says]) => <li key={id} data-cover-card className="flex sm:block items-center gap-3.5"><span aria-hidden className="contents"><FunctionPicture id={id} small className="w-[112px] sm:w-full shrink-0 rounded-[10px] border border-[var(--border-subtle)]" /></span><p className="sm:mt-2.5 text-[14px] leading-[1.45]">{w(says)}</p></li>)}</ul>}</>}
    </section>
  )
}

/** Wherever the example is: that it is one, and the way out. */
export function ExampleBar({ project, small }: { project: Project; /** At the foot of the person's own things. */ small?: boolean }) {
  const r = useR(), tx = useTx(), run = useExampleRun(), [failed, setFailed] = useState(false), [sure, setSure] = useState(false), leaving = run.state === 'leaving'
  const out = (): void => { void leaveExample().then((ok) => { if (ok) { if (location.pathname.includes(project.id)) openWorkspace('projects') } else setFailed(true) }) }
  return (
    <div data-testid="example-bar" className={small ? 'mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[var(--text-dim)]' : 'mb-6 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 rounded-[10px] bg-[var(--surface-2)] px-4 py-3'}>
      {small
        ? <p>{r('The example is still here.')}</p>
        : <p className="flex-1 min-w-0 text-[13.5px]"><span className="font-medium">{r('This is an example.')}</span> <span className="text-[var(--text-dim)]">{project.check.kind === 'ids' ? r('A building made by us, with its photos and its dates. Nothing here is yours: change what you want.') : r('A small house made by us, in two versions. Nothing here is yours: change what you want.')}</span></p>}
      {small && <button type="button" onClick={() => openWorkspace(`projects/${project.id}`)} className="min-h-[44px] sm:min-h-[28px] underline underline-offset-4 decoration-[var(--border-strong)] hover:text-[var(--text)] rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{tx('Open')}</button>}
      {small
        ? <button type="button" disabled={leaving} onClick={() => setSure(true)} className="min-h-[44px] sm:min-h-[28px] underline underline-offset-4 decoration-[var(--border-strong)] hover:text-[var(--text)] rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{leaving ? r('Removing it…') : r('Remove the example')}</button>
        : <Quiet className="self-start sm:self-auto shrink-0 !h-[44px] sm:!h-[34px]" disabled={leaving} onClick={() => setSure(true)}>{leaving ? r('Removing it…') : r('Remove the example')}</Quiet>}
      {sure && !leaving && !failed && <div data-testid="example-sure" className="basis-full flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px]"><p>{r('What you did in it goes too. The tasks you wrote stay in Work.')}</p><Quiet className="!h-[44px] sm:!h-[34px]" onClick={out}>{r('Yes, remove it')}</Quiet><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setSure(false)}>{r('Leave it')}</Quiet></div>}
      {failed && <p role="alert" className="text-[13px] text-[var(--danger)]">{r('It could not be removed. Try again.')}</p>}
    </div>
  )
}
