// "What did they say, and what comes next?" of one issue, over the screen where
// somebody was: reply, or give it to somebody else, and from there straight to
// the message that has to be copied.

import { useEffect, useMemo, useState } from 'react'
import { tagOf } from '../../../../../lib/workspace/share/number'
import { Dialog, Field, Quiet, Skeleton, fmtInt, inputClass } from '../../../ui'
import { CheckLine, goToIssue, usePerson, useChecks } from '../../issues/shared'
import { addComment, isOpen, patchIssue, type Issue } from '../../../../../lib/workspace/issues/model'
import { picturesToSee } from '../../../../../lib/workspace/issues/given'
import { changeIssue, useIssues } from '../../../../../lib/workspace/issues/store'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { loadProjects } from '../../../../../lib/workspace/projects/store'
import Failed from '../Failed'
import { bareName } from '../../../../../lib/workspace/round/element-name'
import { answerIssue } from './paste'
import Talk from './Talk'
import What from '../../../what/What'
import { thingOfIssue } from '../../../../../lib/workspace/what/of-issue'
import { useS } from './strings'

const NONE: readonly Project[] = []

/** What it is about: nobody can answer a question about a title alone. */
function About({ issue: i, project, onLeave }: { issue: Issue; project?: Project; onLeave: () => void }) {
  const { s } = useS(), one = useMemo(() => [i], [i]), check = useChecks(one, project ? [project] : NONE).get(i.guid), view = i.viewpoints[0]?.guid ?? '', [picture, setPicture] = useState('')
  useEffect(() => { let live = true; setPicture(''); if (view) void picturesToSee([i], true).then((x) => { if (live) setPicture(x[view] ?? '') }); return () => { live = false } }, [view])
  const named = i.elements.filter((e) => e.n || e.c), shown = named.slice(0, 4)
  return (
    <div data-testid="answer-about" className="text-[13.5px] leading-[1.5] [overflow-wrap:anywhere]">
      {picture && <img src={picture} alt="" className="mb-3 w-full max-h-[260px] object-contain rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)]" />}
      {i.description && <p className="whitespace-pre-line line-clamp-6">{i.description}</p>}
      {shown.length > 0 && <ul className="mt-1.5 text-[13px] text-[var(--text-dim)]">{shown.map((e) => <li key={e.g}><What of={thingOfIssue(project, i, e)}>{e.n ? bareName(e.n) : e.c}</What></li>)}{i.elements.length > shown.length && <li>{s('and {{n}} more', { n: fmtInt(i.elements.length - shown.length) })}</li>}</ul>}
      {check && check.state !== 'other-check' && check.state !== 'unknown' && <p className="mt-1.5"><CheckLine c={check} /></p>}
      <button type="button" onClick={() => { onLeave(); goToIssue(i.guid) }} className="mt-1 min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{s('See the whole issue')}</button>
    </div>
  )
}

export default function AnswerIssue({ guid, onClose }: { guid: string; onClose: () => void }) {
  const { s } = useS(), issues = useIssues(), [me, setMe] = usePerson(), [asked] = useState(!me), [wrong, setWrong] = useState(false)
  const i = issues?.find((x) => x.guid === guid), at = i?.projectId, project = useMemo(() => loadProjects().find((p) => p.id === at), [at])
  const save = (f: (x: Issue) => Issue): Promise<boolean> => changeIssue(guid, f).then((ok) => { setWrong(!ok); return ok })
  return (
    <Dialog title={i ? `${tagOf(i, ' · ')}${i.title}` : s('Reply')} size="lg" onClose={onClose} footer={<Quiet className="!h-[44px] sm:!h-[34px]" onClick={onClose}>{s('Close')}</Quiet>}>
      {!issues ? <Skeleton rows={2} /> : !i || !isOpen(i) ? <p className="text-[14px]">{i ? s('This issue is already closed here.') : s('This issue is not here any more.')}</p> : (
        <div className="flex flex-col gap-4" data-testid="answer-issue">
          {wrong && <Failed className="text-[13.5px]">{s('It could not be saved. Nothing changed.')}</Failed>}
          {asked && <Field label={s('Your name')}><input className={`${inputClass} !h-[44px] sm:!h-[34px]`} value={me} maxLength={120} autoComplete="name" onChange={(e) => setMe(e.target.value)} /></Field>}
          <About issue={i} project={project} onLeave={onClose} />
          <Talk issue={i} issues={issues} project={project} me={me} onReply={(t, re) => save((x) => addComment(x, t, me, undefined, undefined, re))} onGive={(who) => void save((x) => patchIssue(x, { assignee: who }, me))} onOther={(x) => answerIssue(x.guid)} onLeave={onClose} />
        </div>
      )}
    </Dialog>
  )
}
