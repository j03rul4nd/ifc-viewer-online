// Pieces of the task system other screens use: the one-line add, asking for a
// review, voting on it, and how a state or a due date reads.

import { useState } from 'react'
import { Check, Circle, CircleDot, Eye, GitPullRequestArrow, Plus, X } from 'lucide-react'
import Sign from '../signs/Sign'
import { useRoundOn } from '../sections/round/on'
import { useTx, wsLocale, type Tx } from '../i18n'
import { inputClass, Primary, Quiet } from '../ui'
import { dayText } from '../dates'
import { createWork, decision, isLate, isOpen, parseQuick, publishWork, requestAgain, setReviewers, vote, type WorkItem, type WorkLink, type WorkState } from '../../../lib/workspace/work/model'
import { reviewToFiles } from '../../../lib/workspace/work/store'
import { Avatar, PeoplePicker } from './People'
import { personOf, updateFiles, type Work } from './useWork'

export const stateText = (tx: Tx, s: WorkState): string =>
  s === 'open' ? tx('To do') : s === 'doing' ? tx('In progress') : s === 'review' ? tx('In review') : tx('Done')

const TONE = { open: 'text-[var(--text-faint)]', doing: 'text-[var(--warn)]', review: 'text-[var(--info)]', done: 'text-[var(--ok)]' } as const
export function StateIcon({ item, size = 16, whose }: { item: Pick<WorkItem, 'state' | 'kind'>; size?: number; /** signs/Sign: the same one, wherever its line goes. */ whose?: string }) {
  // Each state its own form, besides its colour (docs/ICONS.md).
  if (useRoundOn()) return <Sign state={item.state} whose={whose} size={size > 18 ? 20 : 16} className={TONE[item.state]} />
  if (item.state === 'done') return <Check aria-hidden size={size} className="shrink-0 text-[var(--ok)]" />
  if (item.kind === 'review') return <GitPullRequestArrow aria-hidden size={size} className="shrink-0 text-[var(--info)]" />
  if (item.state === 'review') return <Eye aria-hidden size={size} className="shrink-0 text-[var(--info)]" />
  if (item.state === 'doing') return <CircleDot aria-hidden size={size} className="shrink-0 text-[var(--warn)]" />
  return <Circle aria-hidden size={size} className="shrink-0 text-[var(--text-faint)]" />
}

export function Due({ item, today, className = '' }: { item: WorkItem; today: string; className?: string }) {
  if (!item.due || !isOpen(item)) return null
  return <span className={`whitespace-nowrap tabular-nums ${isLate(item, today) ? 'text-[var(--danger)] font-medium' : 'text-[var(--text-dim)]'} ${className}`}>{dayText(item.due)}</span>
}

/** "1 of 2 approved", in words, so the state never rests on a colour alone. */
export function reviewText(tx: Tx, i: WorkItem): string {
  const ok = i.reviewers.filter((r) => r.state === 'approved').length
  if (i.state === 'done') return tx('Published')
  const d = decision(i)
  return d === 'none' ? tx('No reviewers yet') : d === 'changes' ? tx('Changes requested') : d === 'approved' ? tx('Approved') : tx('{{n}} of {{total}} approved', { n: ok, total: i.reviewers.length })
}

/** One line becomes a task. What was understood shows under the field before Enter. */
export function QuickAdd({ work, links = [], projectId, placeholder, onAdded, inputRef }: { work: Work; links?: WorkLink[]; projectId?: string; placeholder?: string; onAdded?: (i: WorkItem) => void; inputRef?: React.RefObject<HTMLInputElement> }) {
  const tx = useTx()
  const [line, setLine] = useState('')
  const q = parseQuick(line, work.people, wsLocale())
  const add = () => {
    if (!q.title) return
    let made: WorkItem | undefined
    work.commit((items) => { const [next, item] = createWork(items, { ...q, author: work.me, links, projectId }); made = item; return next })
    setLine('')
    if (made) onAdded?.(made)
  }
  const said = q.assignees.length > 0 || q.labels.length > 0 || !!q.due || q.priority === 'high'
  return (
    <form onSubmit={(e) => { e.preventDefault(); add() }}>
      <div className="flex gap-2">
        <input ref={inputRef} value={line} onChange={(e) => setLine(e.target.value)} aria-label={tx('New task')} placeholder={placeholder ?? tx('New task')} className={`${inputClass} flex-1 min-w-0`} data-testid="quick-add" />
        <button type="submit" disabled={!q.title} aria-label={tx('Add task')} title={tx('Add task')}
          className="shrink-0 w-[var(--tap,38px)] h-[var(--tap,38px)] sm:w-[34px] sm:h-[34px] grid place-items-center rounded-[8px] border border-[var(--border-control)] text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><Plus aria-hidden size={17} /></button>
      </div>
      <div className="mt-1.5 min-h-[18px] flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--text-dim)]" aria-live="polite">
        {said ? <>
          {q.assignees.map((id) => <span key={id} className="inline-flex items-center gap-1.5"><Avatar id={id} size={18} />{personOf(id).name}</span>)}
          {q.due && <span>{dayText(q.due)}</span>}
          {q.labels.map((l) => <span key={l}>#{l}</span>)}
          {q.priority === 'high' && <span>{tx('High priority')}</span>}
        </> : <span>{tx('Add @name, #label and a day: “Check the ducts @pau #mep tomorrow”')}</span>}
      </div>
    </form>
  )
}

/** Who has to approve, by when, and what to look at. */
export function AskReview({ work, title, links, projectId, onDone }: { work: Work; title: string; links: WorkLink[]; projectId?: string; onDone: (i?: WorkItem) => void }) {
  const tx = useTx()
  const [who, setWho] = useState<string[]>([])
  const [body, setBody] = useState('')
  const [due, setDue] = useState('')
  const send = () => {
    let made: WorkItem | undefined
    work.commit((items) => { const [next, item] = createWork(items, { kind: 'review', title, body, author: work.me, reviewers: who.map((w) => ({ who: w, state: 'pending' })), links, projectId, due: due || undefined }); made = item; return next })
    // Asking for a review is what "shared" means in Files.
    if (made && links.some((l) => l.type === 'file')) { const item = made; void updateFiles((c) => reviewToFiles(c, item, 'shared')) }
    onDone(made)
  }
  return (
    <div className="p-3 space-y-3" data-testid="ask-review">
      <div>
        <p className="mb-1 text-[12px] text-[var(--text-dim)]">{tx('Who has to approve it')}</p>
        <PeoplePicker label={tx('Who has to approve it')} empty={tx('Choose people')} value={who} onChange={setWho} items={work.items} people={work.people} me={work.me} exclude={[work.me]}
          about={{ text: title, fileIds: links.filter((l) => l.type === 'file').map((l) => l.id) }} />
      </div>
      <label className="block text-[12px] text-[var(--text-dim)]">{tx('What to look at (optional)')}
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} className={`${inputClass} !h-auto py-2 mt-1`} /></label>
      <label className="block text-[12px] text-[var(--text-dim)]">{tx('Due date (optional)')}
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={`${inputClass} mt-1`} /></label>
      <div className="flex justify-end gap-2">
        <Quiet onClick={() => onDone()}>{tx('Cancel')}</Quiet>
        <Primary onClick={send} disabled={!who.length}>{tx('Ask for review')}</Primary>
      </div>
    </div>
  )
}

/** The reviewers and, for whoever must decide now, the buttons to do it. */
export function ReviewBox({ item, work }: { item: WorkItem; work: Work }) {
  const tx = useTx()
  const [note, setNote] = useState('')
  const [asking, setAsking] = useState(false)
  const mine = item.reviewers.find((r) => r.who === work.me)
  const d = decision(item)
  const cast = (v: 'approved' | 'changes') => { work.commit((x) => vote(x, item.n, work.me, v, note)); setNote(''); setAsking(false) }
  const publish = () => {
    work.commit((x) => publishWork(x, item.n, work.me))
    void updateFiles((c) => reviewToFiles(c, item, 'published'))
  }
  return (
    <section className="rounded-[10px] border border-[var(--border)]" data-testid="review-box">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--border)]">
        <p className="flex-1 text-[13px] font-medium">{reviewText(tx, item)}</p>
        {isOpen(item) && item.author === work.me && (
          <PeoplePicker compact label={tx('Reviewers')} value={item.reviewers.map((r) => r.who)} onChange={(ids) => work.commit((x) => setReviewers(x, item.n, ids, work.me))} items={work.items} people={work.people} me={work.me} exclude={[item.author]} about={{ text: item.title, labels: item.labels }} />
        )}
      </div>
      <ul className="py-1">
        {item.reviewers.map((r) => (
          <li key={r.who} className="flex items-center gap-2.5 px-3 py-1.5 text-[13px]">
            <Avatar id={r.who} size={22} />
            <span className="flex-1 min-w-0 truncate">{personOf(r.who).name}</span>
            <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-dim)] whitespace-nowrap">
              {r.state === 'approved' ? <><Check aria-hidden size={13} className="text-[var(--ok)]" />{tx('Approved')}</> : r.state === 'changes' ? <><X aria-hidden size={13} className="text-[var(--danger)]" />{tx('Asked for changes')}</> : tx('Waiting')}
            </span>
          </li>
        ))}
      </ul>
      {isOpen(item) && mine && mine.state !== 'approved' && (
        <div className="px-3 pb-3 pt-1 space-y-2">
          {asking && <textarea autoFocus value={note} onChange={(e) => setNote(e.target.value)} rows={2} aria-label={tx('What has to change')} placeholder={tx('What has to change')} className={`${inputClass} !h-auto py-2`} />}
          <div className="flex flex-wrap gap-2">
            {asking
              ? <><Primary onClick={() => cast('changes')} disabled={!note.trim()}>{tx('Send')}</Primary><Quiet onClick={() => setAsking(false)}>{tx('Cancel')}</Quiet></>
              : <><Primary onClick={() => cast('approved')}>{tx('Approve')}</Primary><Quiet onClick={() => setAsking(true)}>{tx('Ask for changes')}</Quiet></>}
          </div>
        </div>
      )}
      {isOpen(item) && item.author === work.me && (d === 'approved' || d === 'changes') && (
        <div className="px-3 pb-3 pt-1">
          {d === 'approved' ? <Primary onClick={publish}>{tx(item.links.some((l) => l.type === 'file') ? 'Publish' : 'Done')}</Primary> : <Quiet onClick={() => work.commit((x) => requestAgain(x, item.n, work.me))}>{tx('Ask them again')}</Quiet>}
        </div>
      )}
    </section>
  )
}
