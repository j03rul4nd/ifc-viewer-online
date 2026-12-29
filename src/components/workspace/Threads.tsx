// ─── Threads on the screen ───────────────────────────────────────────────────
// For anything people talk about: a rule set, a rule, and later a problem, a task
// or a delivery. What is open is seen; what is closed is one line that opens.

import { useMemo, useState, type ReactNode } from 'react'
import { draft, keepDraft } from '../../lib/workspace/keep/draft'
import { useTranslation } from 'react-i18next'
import { Check, ChevronRight } from 'lucide-react'
import { takenAway, edit, MAX_TEXT, named, reopen, reply, resolve, start, threadsOf, withdraw, type Message, type Shown, type Thread } from '../../lib/workspace/threads/model'
import { inputClass, Primary, Quiet } from './ui'
import { ago } from './sections/company/ago'
import { useThreadWords } from './threads-i18n'
import { sayWriting } from '../../lib/workspace/live/together'
import What from './what/What'

type T = ReturnType<typeof useThreadWords>

export function Threads({ messages, me, people = [], onChange, on, about, before, draftOf, under }: {
  messages: readonly Message[]; me: string; people?: readonly string[]; /** False when it was not saved: what was written stays in its box. */ onChange: (l: Message[]) => unknown
  /** Only those of this part, and new ones go to it. */
  on?: string
  /** What a thread is about, when all of them are shown together. */
  about?: (on: string) => ReactNode
  /** Asked before writing when nobody has said who they are. */
  before?: ReactNode
  /** The conversation, by a name that is only its own: what is half written here is still here after a reload. */
  draftOf?: string
  /** What else has to be said of a message, under it. */
  under?: (id: string) => ReactNode
}) {
  const w = useThreadWords(), all = useMemo(() => threadsOf(messages).filter((x) => on === undefined || x.on === on), [messages, on])
  const open = all.filter((x) => !x.resolved), done = all.filter((x) => x.resolved), [seen, setSeen] = useState(false), [gone, setGone] = useState<{ id: string; text: string } | null>(null)
  // The one that was just deleted has its way back beside it already.
  const [bin, setBin] = useState(false), lost = useMemo(() => takenAway(messages, me).filter((x) => x.id !== gone?.id && (on === undefined || messages.find((m) => m.id === x.id)?.on === on)), [messages, me, on, gone])
  const item = (x: Thread): ReactNode => <li key={x.id}><One x={x} messages={messages} me={me} people={people} onChange={onChange} about={x.on !== undefined && on === undefined ? about?.(x.on) : undefined} w={w} draftOf={draftOf} under={under} onGone={setGone} /></li>
  return (
    <div className="space-y-4">
      {open.length > 0 && <ul className="space-y-4">{open.map(item)}</ul>}
      <div role="status" className="empty:hidden">{gone && <p data-testid="message-gone" className="flex flex-wrap items-center gap-x-2 text-[13px]">{w('withdrawn')}<Quiet className="max-sm:!h-[44px]" onClick={() => { onChange(edit(messages, me, gone.id, gone.text)); setGone(null) }}>{w('undo')}</Quiet></p>}</div>
      {before ?? <Write label={open.length ? w('new') : w('first')} send={w('send')} people={people} w={w} kept={draftOf && `${draftOf}:${on ?? ''}`} onSend={(s) => onChange(start(messages, me, s, on))} />}
      {lost.length > 0 && (
        <div>
          <button type="button" aria-expanded={bin} onClick={() => setBin(!bin)} className="ws-press flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)]"><ChevronRight size={14} aria-hidden className={bin ? 'rotate-90' : ''} />{w('lost', { n: lost.length })}</button>
          {bin && <ul data-testid="messages-gone" className="mt-1 space-y-1">{lost.map((x) => <li key={x.id} className="flex items-center gap-2 text-[13px]"><span className="min-w-0 flex-1 truncate text-[var(--text-dim)]">{x.text}</span><Quiet className="shrink-0 max-sm:!h-[44px]" onClick={() => onChange(edit(messages, me, x.id, x.text))}>{w('back')}</Quiet></li>)}</ul>}
        </div>
      )}
      {done.length > 0 && (
        <div>
          <button type="button" aria-expanded={seen} onClick={() => setSeen(!seen)} className="ws-press flex min-h-[34px] items-center gap-1.5 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)]"><ChevronRight size={14} aria-hidden className={seen ? 'rotate-90' : ''} />{w('closed', { n: done.length })}</button>
          {seen && <ul className="mt-2 space-y-4">{done.map(item)}</ul>}
        </div>
      )}
    </div>
  )
}

function One({ x, messages, me, people, onChange, about, w, draftOf, under, onGone }: { onGone: (m: { id: string; text: string }) => void; draftOf?: string; under?: (id: string) => ReactNode; x: Thread; messages: readonly Message[]; me: string; people: readonly string[]; onChange: (l: Message[]) => unknown; about?: ReactNode; w: T }) {
  const kept = draftOf && `${draftOf}:re:${x.id}`, [answering, setAnswering] = useState(() => !!draft(kept)), { i18n } = useTranslation()
  const say = (m: Shown): ReactNode => <Said key={m.id} m={m} kept={draftOf && `${draftOf}:edit:${m.id}`} mine={!!me && m.by.trim().toLowerCase() === me.trim().toLowerCase()} people={people} w={w} onEdit={(s) => onChange(edit(messages, me, m.id, s))} onDrop={() => { onChange(withdraw(messages, me, m.id)); onGone({ id: m.id, text: m.text }) }}>{!m.withdrawn && under?.(m.id)}</Said>
  return (
    <article className="rounded-[8px] border border-[var(--border)] px-3 py-2.5">
      {about && <p className="mb-1.5 text-[12px] text-[var(--text-faint)] [overflow-wrap:anywhere]">{about}</p>}
      {say(x)}
      {x.replies.length > 0 && <div className="mt-2.5 space-y-2.5 border-l-2 border-[var(--border)] pl-3">{x.replies.map(say)}</div>}
      {!!me && (
        <div className="mt-2.5">
          {answering ? <Write label={w('answer')} send={w('answer')} people={people} w={w} kept={kept} focus onCancel={() => setAnswering(false)} onSend={async (s) => { const ok = await onChange(reply(messages, me, x.id, s)); if (ok !== false) setAnswering(false); return ok }} />
            : <div className="flex flex-wrap items-center gap-2">
              <Quiet onClick={() => setAnswering(true)}>{w('answer')}</Quiet>
              {x.resolved ? <Quiet onClick={() => onChange(reopen(messages, me, x.id))}>{w('reopen')}</Quiet> : <Quiet onClick={() => onChange(resolve(messages, me, x.id))}><Check size={14} aria-hidden />{w('close')}</Quiet>}
              {x.resolved && <span className="text-[12px] text-[var(--text-faint)]">{w('closedBy', { name: x.resolved.by || w('nobody'), when: ago(x.resolved.at, i18n.language) })}</span>}
            </div>}
        </div>
      )}
    </article>
  )
}

function Said({ m, mine, people, onEdit, onDrop, w, kept, children }: { kept?: string; children?: ReactNode; m: Shown; mine: boolean; people: readonly string[]; onEdit: (s: string) => unknown; onDrop: () => void; w: T }) {
  const { i18n } = useTranslation(), [mode, setMode] = useState<'edit' | null>(() => (mine && draft(kept) ? 'edit' : null))
  if (mode === 'edit') return <Write label={w('edit')} send={w('save')} people={people} w={w} kept={kept} focus value={m.text} onCancel={() => setMode(null)} onSend={async (s) => { const ok = await onEdit(s); if (ok !== false) setMode(null); return ok }} />
  const link = 'max-sm:py-3.5 max-sm:-my-3.5 text-[12px] text-[var(--text-faint)] hover:text-[var(--text)]'
  return (
    <div className="group">
      <p className="flex flex-wrap items-baseline gap-x-2 text-[12px] text-[var(--text-faint)]">
        <span className="text-[13px] font-medium text-[var(--text)]">{m.by ? <What of={{ kind: 'person', who: m.by }}>{m.by}</What> : w('nobody')}</span><time dateTime={m.at} title={new Date(m.at).toLocaleString(i18n.language)}>{ago(m.at, i18n.language)}</time>{m.edited && <span>{w('edited')}</span>}
        {mine && !m.withdrawn && <span className="ml-auto flex gap-2.5"><button type="button" className={link} onClick={() => setMode('edit')}>{w('edit')}</button><button type="button" className={link} onClick={onDrop}>{w('withdraw')}</button></span>}
      </p>
      {m.withdrawn ? <p className="mt-0.5 text-[13px] italic text-[var(--text-faint)]">{w('withdrawn')}</p> : <p className="mt-0.5 whitespace-pre-line text-[13px] [overflow-wrap:anywhere]">{m.text}</p>}
      {children}
    </div>
  )
}

function Write({ label, send, onSend, onCancel, people, focus, value = '', w, kept }: { kept?: string; label: string; send: string; onSend: (s: string) => unknown; onCancel?: () => void; people: readonly string[]; focus?: boolean; value?: string; w: T }) {
  const [text, set] = useState(() => draft<string>(kept) ?? value), setText = (s: string): void => { set(s); sayWriting(!!s.trim()); keepDraft(kept, s === value ? null : s) }, cancel = onCancel && ((): void => { keepDraft(kept, null); onCancel() })
  // The word being written with @ in front, at the end of the text.
  const at = /(?:^|\s)@([\p{L}\p{N}]*)$/u.exec(text)?.[1]?.toLowerCase()
  const who = at === undefined ? [] : people.filter((p) => p.toLowerCase().split(/\s+/).some((w) => w.startsWith(at))).slice(0, 5), told = named(text, people)
  const [busy, setBusy] = useState(false), go = async (): Promise<void> => {
    if (!text.trim() || busy) return
    setBusy(true); sayWriting(false); const ok = await onSend(text); setBusy(false)
    if (ok !== false) { set((now) => (now === text ? '' : now)); keepDraft(kept, null) }
  }
  return (
    <div>
      <textarea aria-label={label} placeholder={label} autoFocus={focus} rows={focus || text ? 3 : 1} maxLength={MAX_TEXT} value={text} onChange={(e) => setText(e.target.value)} className={`${inputClass} !h-auto max-sm:min-h-[44px] py-2 leading-snug`}
        /* As in the conversation with a person: Enter sends, and with Shift it is another line. */
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void go() } if (e.key === 'Escape' && cancel) { e.stopPropagation(); cancel() } }} />
      {who.length > 0 && <p className="mt-1 flex flex-wrap gap-1.5">{who.map((p) => <button key={p} type="button" className="ws-press rounded-full border border-[var(--border)] px-2.5 py-1 text-[12px] hover:bg-[var(--surface-2)]" onClick={() => setText(text.replace(/@[\p{L}\p{N}]*$/u, `@${p} `))}>{p}</button>)}</p>}
      {(text.trim() || cancel) && <div className="mt-2 flex flex-wrap items-center gap-2"><Primary disabled={!text.trim()} onClick={() => void go()}>{send}</Primary>{cancel && <Quiet onClick={cancel}>{w('cancel')}</Quiet>}{told.length > 0 && <span className="text-[12px] text-[var(--text-faint)]">{w('told', { names: told.join(', ') })}</span>}</div>}
    </div>
  )
}
