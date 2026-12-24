// "What did they say, and what comes next?" of one issue, over the screen where
// somebody was: reply, or give it to somebody else, and from there straight to
// the message that has to be copied.

import { useMemo, useState } from 'react'
import { Dialog, Field, Quiet, Skeleton, inputClass } from '../../../ui'
import { usePerson } from '../../issues/shared'
import { addComment, isOpen, patchIssue, type Issue } from '../../../../../lib/workspace/issues/model'
import { changeIssue, useIssues } from '../../../../../lib/workspace/issues/store'
import { loadProjects } from '../../../../../lib/workspace/projects/store'
import Failed from '../Failed'
import { answerIssue } from './paste'
import Talk from './Talk'
import { useS } from './strings'

export default function AnswerIssue({ guid, onClose }: { guid: string; onClose: () => void }) {
  const { s } = useS(), issues = useIssues(), [me, setMe] = usePerson(), [asked] = useState(!me), [wrong, setWrong] = useState(false)
  const i = issues?.find((x) => x.guid === guid), at = i?.projectId, project = useMemo(() => loadProjects().find((p) => p.id === at), [at])
  const save = (f: (x: Issue) => Issue): Promise<boolean> => changeIssue(guid, f).then((ok) => { setWrong(!ok); return ok })
  return (
    <Dialog title={i ? `#${i.n} · ${i.title}` : s('Reply')} size="lg" onClose={onClose} footer={<Quiet className="!h-[44px] sm:!h-[34px]" onClick={onClose}>{s('Close')}</Quiet>}>
      {!issues ? <Skeleton rows={2} /> : !i || !isOpen(i) ? <p className="text-[14px]">{i ? s('This issue is already closed here.') : s('This issue is not here any more.')}</p> : (
        <div className="flex flex-col gap-4" data-testid="answer-issue">
          {wrong && <Failed className="text-[13.5px]">{s('It could not be saved. Nothing changed.')}</Failed>}
          {asked && <Field label={s('Your name')}><input className={`${inputClass} !h-[44px] sm:!h-[34px]`} value={me} maxLength={120} autoComplete="name" onChange={(e) => setMe(e.target.value)} /></Field>}
          <Talk issue={i} issues={issues} project={project} me={me} onReply={(t, re) => save((x) => addComment(x, t, me, undefined, undefined, re))} onGive={(who) => void save((x) => patchIssue(x, { assignee: who }, me))} onOther={(x) => answerIssue(x.guid)} onLeave={onClose} />
        </div>
      )}
    </Dialog>
  )
}
