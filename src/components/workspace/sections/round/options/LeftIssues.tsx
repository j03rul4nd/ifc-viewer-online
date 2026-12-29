// The open issues of the options that were put away: one line for each, with two
// answers. Nothing waits for it, and what was answered can be taken back there.

import { useState } from 'react'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import { lineOf } from '../../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { closeLeft, leaveLeft, leftOpen, openLeft, type Closed } from '../../../../../lib/workspace/round/left-issues'
import { longDay } from '../../../dates'
import { wsLocale } from '../../../i18n'
import { openWorkspace } from '../../MyChecklist'
import { many, useR } from '../strings'
import { useO } from './strings'
import { nameText } from './words'

const link = 'inline-flex items-center min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
type Did = { is: 'closed'; done: Closed } | { is: 'left' }

function One({ project: p, stream }: { project: Project; stream: string }) {
  const o = useO(), r = useR(), lang = wsLocale(), open = leftOpen(p, stream, useIssues() ?? []), [did, setDid] = useState<Did | null>(null), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false)
  if (!open.length && !did) return null
  const option = nameText(r, p, stream), end = lineOf(p, stream)?.end, why = [o('{{option}} was put away on {{date}}.', { option, date: end ? longDay(end.at) : '' }), end?.why && `«${end.why}»`].filter(Boolean).join(' ')
  const go = async (f: () => Promise<Did | null | undefined> | Did | null | undefined): Promise<void> => { setBusy(true); setFailed(false); const x = await Promise.resolve(f()).catch(() => undefined); setBusy(false); if (x === undefined) setFailed(true); else setDid(x) }
  return (
    <div data-testid="left-issues" role="status" className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[14px]">
      {did ? <><span className="[overflow-wrap:anywhere]">{did.is === 'closed' ? many(o('{{n}} issue of {{option}} was closed./{{n}} issues of {{option}} were closed.'), did.done.length, lang, { option }) : o('The issues of {{option}} stay open.', { option })}</span>
        <button type="button" disabled={busy} className={link} onClick={() => void go(async () => ((did.is === 'closed' ? await openLeft(did.done) : leaveLeft(p.id, stream, false)) ? null : undefined))}>{o('Undo')}</button></>
        : <><button type="button" className={`${link} text-left`} onClick={() => openWorkspace(open.length === 1 ? `issues/${open[0].guid}` : `issues?project=${encodeURIComponent(p.id)}`)}>{many(o('{{option}} left {{n}} open issue./{{option}} left {{n}} open issues.'), open.length, lang, { option })}</button>
          <button type="button" disabled={busy} className={link} onClick={() => void go(async () => { const done = await closeLeft(p, stream, { by: loadPerson(), why }); return done ? { is: 'closed', done } : undefined })}>{many(o('Close it/Close them'), open.length, lang)}</button>
          <button type="button" disabled={busy} className={link} onClick={() => void go(() => (leaveLeft(p.id, stream, true) ? { is: 'left' } : undefined))}>{many(o('Leave it/Leave them'), open.length, lang)}</button></>}
      {failed && <span role="alert" className="text-[var(--danger)]">{o('It could not be saved. Nothing changed.')}</span>}
    </div>
  )
}
/** `at`: only the ones that were put away in that moment. */
export default function LeftIssues({ project, stream, at }: { project: Project; /** The chain they are options of. */ stream: string; at?: string }) {
  const all = (project.lines ?? []).filter((l) => l.end?.what === 'kept' && (!at || l.end.at === at) && l.id.startsWith(`${stream}~o`))
  return all.length && !project.archived ? <div className="my-2 space-y-1 empty:hidden">{all.map((l) => <One key={`${l.id}|${l.end!.at}`} project={project} stream={l.id} />)}</div> : null
}
