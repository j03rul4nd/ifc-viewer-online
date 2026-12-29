// What the last version already says of the issues: some that are open are gone
// from the model, and some that were called done are still in it. One tap, and
// each keeps the reason written.

import { useMemo } from 'react'
import { addComment } from '../../../../lib/workspace/issues/model'
import { changeIssues } from '../../../../lib/workspace/issues/store'
import { isOpen, issueIn, type Col, type Entry } from '../../../../lib/workspace/work/work-all'
import { wsLocale } from '../../i18n'
import { Quiet } from '../../ui'
import { useChecks } from '../issues/shared'
import { useJ } from '../projects/strings'
import { many } from '../round/strings'
import type { All } from './data'
import { useA } from './strings'

export default function Settled({ list, all, onOpen }: { list: readonly Entry[]; all: All; onOpen: (key: string) => void }) {
  const a = useA(), j = useJ(), issues = useMemo(() => list.flatMap((e) => issueIn(e) ?? []), [list]), checks = useChecks(issues, all.projects)
  const of = (e: Entry) => checks.get(issueIn(e)?.guid ?? '')
  const fixed = list.filter((e) => isOpen(e) && of(e)?.state === 'fixed'), back = list.filter((e) => !isOpen(e) && of(e)?.state === 'still')
  const settle = async (l: readonly Entry[], col: Col, said: string): Promise<void> => {
    if (!(await all.act(l.map((e) => [e, { col }] as const), said))) return
    const why = new Map(l.map((e) => { const c = of(e)!; return [issueIn(e)!.guid, c.state === 'still' ? j('Still failing in {{label}}: {{left}} of {{of}}', { label: c.label, left: c.left, of: c.of }) : j('Checked in {{label}}: none of its elements fails this rule any more.', { label: c.label })] as const }))
    await changeIssues((x) => ({ issues: x.map((i) => { const w = why.get(i.guid); return w ? addComment(i, w, all.me) : i }) }))
  }
  const line = (l: readonly Entry[], text: string, button: string, col: Col, said: string) => l.length > 0 && (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 border-b border-[var(--border)] last:border-b-0 text-[13px]">
      <p className="flex-1 min-w-[220px]">{many(text, l.length, wsLocale())} <span className="text-[var(--text-dim)]">{l.slice(0, 3).map((e, k) => <span key={e.key}>{k > 0 && ', '}<button type="button" onClick={() => onOpen(e.key)} className="underline underline-offset-2 hover:text-[var(--text)] text-left">{e.title}</button></span>)}{l.length > 3 && '…'}</span></p>
      <Quiet onClick={() => void settle(l, col, many(said, l.length, wsLocale()))}>{button}</Quiet>
    </div>)
  if (!fixed.length && !back.length) return null
  return (
    <div data-testid="settled" className="mb-4 rounded-[10px] border border-[var(--border)] px-3">
      {line(fixed, a('The last version already fixes {{n}} open issue:/The last version already fixes {{n}} open issues:'), a('Mark as done'), 'done', a('{{n}} is done./{{n}} are done.'))}
      {line(back, a('{{n}} issue marked as done is still in the last version:/{{n}} issues marked as done are still in the last version:'), a('Open again'), 'todo', a('{{n}} is open again./{{n}} are open again.'))}
    </div>
  )
}
