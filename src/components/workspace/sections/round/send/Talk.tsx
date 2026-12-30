// Inside an issue, with the round on: the last thing its person said, and what
// comes next. A reply is a comment that says what it answers; it travels in their
// next message, that somebody still has to copy, and that is said every time.

import { tagOf } from '../../../../../lib/workspace/share/number'
import { Suspense, useId, useState } from 'react'
import { Primary, Quiet, SectionLabel, inputClass } from '../../../ui'
import { goToIssue, momentText } from '../../issues/shared'
import type { Said } from '../../../../../lib/workspace/decide/types'
import { isOpen, type Comment, type Issue } from '../../../../../lib/workspace/issues/model'
import { everybody } from '../../all-work/names'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { lastTaken, useCopies } from '../../../../../lib/workspace/round-send/copied'
import { personKey } from '../../../../../lib/workspace/round-send/person'
import { isAnswered, isTheirs, passedAt, passedWith, repliesTo, saidNow } from '../../../../../lib/workspace/round-send/talk'
import { spoken } from '../../../../../lib/workspace/threads/model'
import { versionName } from '../../../../../lib/workspace/round-send/name'
import { openWorkspace } from '../../MyChecklist'
import { messagePath } from './message-path'
import { saidText, whatText } from './said'
import { draft, keepDraft, moveDraft } from '../../../../../lib/workspace/keep/draft'
import { keepWritten, writtenOf } from './written'
import { useS } from './strings'
import { page } from '../../../page'

const ChangedBy = page(() => import('../../issues/ChangedBy'))

// The dialog opens on what somebody asked; on a phone the keyboard would cover it.
const mouse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches
const tap = '!h-[44px] sm:!h-[34px]', link = 'min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
/** What was being written, by answer: neither closing the issue nor a reload loses it. */
const keyOf = (said: Said): string => `re|${said.id}`

export default function Talk({ issue: i, issues, project, me, onReply, onGive, onOther, onLeave }: { issue: Issue; issues: readonly Issue[]; project?: Project; me: string; /** False when it was not saved. */ onReply: (text: string, re: string) => Promise<boolean>; onGive: (who: string) => void; /** The next one of the same person; without it, the page of the issues opens it. */ onOther?: (i: Issue) => void; /** Before going to the message. */ onLeave?: () => void }) {
  const said = saidNow(i)
  return said && isOpen(i) ? <Last key={said.id} {...{ i, said, issues, project, me, onReply, onGive, onOther, onLeave }} /> : null
}

function Last({ i, said, issues, project, me, onReply, onGive, onOther = (x) => goToIssue(x.guid), onLeave }: { i: Issue; said: Said; issues: readonly Issue[]; project?: Project; me: string; onReply: (text: string, re: string) => Promise<boolean>; onGive: (who: string) => void; /** The next one of the same person; without it, the page of the issues opens it. */ onOther?: (i: Issue) => void; /** Before going to the message. */ onLeave?: () => void }) {
  const { s, tr } = useS(), sent = project?.deliveries.find((d) => d.id === said.deliveryId), of = project && sent ? versionName(tr, project, sent) : said.label, id = useId(), who = said.by.trim() || s('Somebody'), theirs = isTheirs(i, said) && !!said.by.trim(), replies = repliesTo(i, said), waits = !isAnswered(i, said)
  const [doing, setDoing] = useState<'reply' | 'give' | null>(!waits ? null : said.what === 'not-mine' ? 'give' : theirs && said.what === 'question' ? 'reply' : null), [text, setText] = useState(() => writtenOf(keyOf(said))?.text ?? ''), [to, setTo] = useState(''), [busy, setBusy] = useState(false)
  useCopies()
  const copied = project && theirs ? lastTaken(project.deliveries.map((d) => d.id), said.by) : '', at = replies[replies.length - 1]?.at ?? '', path = messagePath(i, project)
  // Given to somebody who has not seen it: nobody told them until their message is copied after that.
  const given = theirs ? '' : passedAt(i), told = project && given ? lastTaken(project.deliveries.map((d) => d.id), i.assignee) : '', reason = given ? passedWith(i, i.assignee) : null
  const go = (): void => { onLeave?.(); if (path) openWorkspace(path) }
  // The others of the same person: one is answered after another without going back to look for them.
  const more = said.by.trim() && !waits ? issues.filter((x) => x.guid !== i.guid && x.projectId === i.projectId).filter((x) => { const y = saidNow(x); return !!y && y.what !== 'done' && personKey(y.by) === personKey(said.by) && !isAnswered(x, y) }) : []
  const also = s('{{who}} also waits for a reply in {{list}}', { who, list: '\n' }).split('\n')
  const write = (t: string): void => { setText(t); keepWritten(keyOf(said), t ? { text: t } : null) }
  const reply = async (): Promise<void> => {
    if (!text.trim() || !me.trim() || busy) return
    setBusy(true)
    if (await onReply(text, said.id)) { write(''); setDoing(null) }
    setBusy(false)
  }
  const give = (): void => { if (to.trim()) { onGive(to.trim()); setDoing(null) } }
  const Give = said.what === 'not-mine' && waits ? Primary : Quiet
  return (
    <section aria-label={whatText(s, said)} data-testid="issue-said" className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3.5 text-[14px]">
      <p className="text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[who, of, momentText(said.at)].filter(Boolean).join(' · ')}</p>
      <p className="mt-0.5 font-medium">{whatText(s, said)}</p>
      {said.note && <p className="mt-0.5 whitespace-pre-line [overflow-wrap:anywhere]">“{said.note}”</p>}
      {!theirs && (
        <div className="mt-3 pt-3 border-t border-[var(--border)]">
          <p role="status">{!i.assignee ? s('It is in nobody’s name now.') : given && told <= given ? <><span className="font-medium">{s('It is in the name of {{who}} now, who does not know yet.', { who: i.assignee })}</span>{reason && <span className="block mt-0.5 text-[13px] text-[var(--text-dim)]">{s('Their message carries what {{who}} said.', { who })}</span>}</> : <>{s('It is in the name of {{who}} now.', { who: i.assignee })}{told > given && <span className="block mt-0.5 text-[13px] text-[var(--text-dim)]">{s('You copied it with the message: {{when}}. Here nobody knows whether it arrived.', { when: momentText(told) })}</span>}</>}</p>
          {given && told <= given && path && <Primary className={`mt-2.5 ${tap}`} onClick={go}>{s('Go to the message for {{who}}', { who: i.assignee })}</Primary>}
        </div>
      )}
      {theirs && replies.length > 0 && (
        <div className="mt-3 pt-3 border-t border-[var(--border)]">
          <p className="text-[12.5px] text-[var(--text-dim)]">{s('Your reply')}</p>
          {replies.map((c) => <p key={c.guid} className="mt-0.5 whitespace-pre-line [overflow-wrap:anywhere]">{c.text}</p>)}
          <p role="status" className="mt-1.5 text-[13px] text-[var(--text-dim)]">{copied > at ? s('You copied it with the message: {{when}}. Here nobody knows whether it arrived.', { when: momentText(copied) }) : s('Not copied yet: it goes in the next message to {{who}}.', { who })}</p>
          {doing !== 'reply' && <div className="mt-2.5 flex flex-wrap gap-2">{path && copied <= at && <Primary className={tap} onClick={go}>{s('Go to the message for {{who}}', { who })}</Primary>}<Quiet className={tap} onClick={() => setDoing('reply')}>{s('Add something')}</Quiet></div>}
        </div>
      )}
      {more.length > 0 && <p className="mt-2 text-[13px]">{also[0]}{more.map((x, k) => <span key={x.guid}>{k > 0 && ', '}<button type="button" onClick={() => onOther(x)} className={link}>{tagOf(x, '') || x.title}</button></span>)}{also[1]}</p>}
      {doing === 'reply' && (
        <form className="mt-3" onSubmit={(e) => { e.preventDefault(); void reply() }}>
          <textarea autoFocus={mouse()} aria-label={s('Your reply to {{who}}', { who })} placeholder={s('Your reply to {{who}}', { who })} aria-describedby={`${id}n`} rows={2} maxLength={1000} value={text} onChange={(e) => write(e.target.value)} className={`${inputClass} !h-auto py-2 !text-[14px]`} />
          <p id={`${id}n`} className="mt-1 text-[12.5px] text-[var(--text-dim)]">{s('It goes in the next message to {{who}}, that you copy and send.', { who })}</p>
          {!me.trim() && !!text.trim() && <p role="status" className="mt-1.5 text-[13px]">{s('Write your name above to save it.')}</p>}
          <div className="mt-2.5 flex flex-wrap gap-2"><Primary type="submit" className={tap} disabled={!text.trim() || !me.trim() || busy}>{s('Reply')}</Primary>{waits && <Quiet className={tap} onClick={() => setDoing('give')}>{s('Give it to somebody else')}</Quiet>}</div>
        </form>
      )}
      {doing === 'give' && (
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); give() }}>
          <input autoFocus list={`${id}p`} aria-label={s('Give it to somebody else')} placeholder={s('Who takes it')} value={to} maxLength={120} onChange={(e) => setTo(e.target.value)} className={`${inputClass} flex-1 min-w-[180px] !h-[44px] sm:!h-[34px]`} />
          <datalist id={`${id}p`}>{everybody(issues, me).filter((n) => personKey(n) !== personKey(said.by)).map((n) => <option key={n} value={n} />)}</datalist>
          <Primary type="submit" className={tap} disabled={!to.trim() || personKey(to) === personKey(i.assignee)}>{s('Give it to them')}</Primary>
          {theirs && <Quiet className={tap} onClick={() => setDoing('reply')}>{s('Reply')}</Quiet>}
        </form>
      )}
      {!doing && (waits || !i.assignee || (theirs && !replies.length)) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {(said.what !== 'done' || !i.assignee) && <Give className={tap} onClick={() => setDoing('give')}>{s('Give it to somebody else')}</Give>}
          {theirs && !replies.length && <Quiet className={tap} onClick={() => setDoing('reply')}>{s('Reply')}</Quiet>}
        </div>
      )}
    </section>
  )
}

/** One line of a list: the last thing its person said, or that it is not so. `now`: the version that still has it. */
export function SaidLine({ issue: i, now }: { issue: Issue; now?: string }) {
  const { s } = useS(), said = isOpen(i) ? saidNow(i) : null
  return said && <span className={`block text-[12.5px] [overflow-wrap:anywhere] ${now && said.what === 'done' ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{saidText(s, said, said.what === 'done' ? now : undefined)}{said.note && <> “{said.note.length > 90 ? `${said.note.slice(0, 90).trimEnd()}…` : said.note}”</>}</span>
}

/** The rest of the conversation, and a place for a comment of one's own, that goes nowhere. */
export function Notes({ issue: i, me, onSay }: { issue: Issue; me: string; onSay: (text: string) => Promise<boolean> }) {
  const { s } = useS(), /* The one of its conversation in the list: what is half written is there wherever it is opened. */ key = `i-${i.guid}:`, [text, setHere] = useState(() => { moveDraft(`note:${i.guid}`, key); return draft<string>(key) ?? '' }), setText = (t: string): void => { setHere(t); keepDraft(key, t) }, now = isOpen(i) ? saidNow(i) : null, last = now && isTheirs(i, now) ? now.id : null
  const lines: Array<{ key: string; at: string; by: string; text: string; label?: string; of?: Comment }> = [
    ...spoken(i.comments).filter((c: Comment) => !last || c.re !== last).map((c) => ({ key: c.guid, at: c.at, by: c.by, text: c.text, ...(c.changed || c.editedBy ? { of: c } : {}) })),
    // What they said before is part of it too: without it, an old reply answers nobody.
    ...(i.said ?? []).filter((x) => x.id !== now?.id).map((x) => ({ key: x.id, at: x.kept ?? x.at, by: x.by, label: x.label, text: [whatText(s, x), x.note && `“${x.note}”`].filter(Boolean).join(': ') })),
  ].sort((a, b) => a.at.localeCompare(b.at))
  const say = async (): Promise<void> => { if (text.trim() && me.trim() && await onSay(text)) setText('') }
  return (
    <section>
      <SectionLabel as="h3">{s('Comments')}</SectionLabel>
      {lines.length > 0 && <ul className="m-0 mb-3 p-0 list-none flex flex-col gap-3">
        {lines.map((c) => <li key={c.key} className="min-w-0"><p className="text-[12px] text-[var(--text-dim)]">{[c.by || '—', c.label, momentText(c.at)].filter(Boolean).join(' · ')}</p><p className="text-[13px] whitespace-pre-line [overflow-wrap:anywhere]">{c.text}</p>{c.of && <Suspense fallback={null}><ChangedBy c={c.of} /></Suspense>}</li>)}
      </ul>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void say() }}>
        <input className={inputClass} aria-label={s('Write a comment')} placeholder={s('Write a comment')} value={text} maxLength={5000} onChange={(e) => setText(e.target.value)} />
        <Quiet type="submit" disabled={!text.trim() || !me.trim()}>{s('Save')}</Quiet>
      </form>
      {!me.trim() && !!text.trim() && <p role="status" className="mt-1.5 text-[13px]">{s('Write your name above to save it.')}</p>}
      <p className="mt-1.5 text-[12.5px] text-[var(--text-dim)]">{s('They stay in this issue. Messages only take replies; a BCF takes them all.')}</p>
    </section>
  )
}
