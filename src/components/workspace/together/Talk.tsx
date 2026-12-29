// With one person: what has been passed between the two, in its order, and a
// line to write. A message is something passed with nothing in it.

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Paperclip } from 'lucide-react'
import { paidApi } from '../../../lib/cloud/paid-client'
import type { ApiPassed } from '../../../lib/cloud/together-api'
import { markDone, nameOf, togetherNow, useTogether } from '../../../lib/workspace/live/together'
import { showable } from '../../../lib/workspace/pass/arrive'
import { leaveIt, pass, takeBackSoon, useOutbox } from '../../../lib/workspace/pass/outbox'
import { hourOf, shortDay } from '../dates'
import { Linked } from './Linked'
import { wsLocale } from '../i18n'
import { ago } from '../sections/company/ago'
import PassedFiles from './PassedFiles'
import { NewerOne } from './Newer'
import { inputClass, Primary, Quiet } from '../ui'
import Face, { firstName } from './Face'
import { small, usePlace, whereOpen } from './bits'
import { useG } from './strings'
import { openPassed, usePassed } from './usePassed'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export default function Talk({ id, onBack, onClose }: { id: string; onBack: () => void; onClose: () => void }) {
  const g = useG(), { people, who, turn } = useTogether(), name = nameOf(id, people), [list, setList] = useState<ApiPassed[] | null>(null), [bad, setBad] = useState(false), [text, setText] = useState(''), pick = useRef<HTMLInputElement>(null), end = useRef<HTMLDivElement>(null)
  const going = useOutbox().filter((x) => x.to.includes(id) && (x.state.is === 'going' || x.state.is === 'waits' || x.state.is === 'failed'))
  const read = useCallback(async () => { const r = await paidApi.passedWith(id); if (r.ok) { setList(r.value.passed); setBad(false) } else setBad(true) }, [id])
  useEffect(() => { void read() }, [read, turn])
  useEffect(() => { const box = end.current?.closest<HTMLElement>('[data-talk]'); if (box) box.scrollTop = box.scrollHeight }, [list?.length, going.length])
  // A message is read by being seen here; what has something inside waits until it is done.
  useEffect(() => { if (!list) return; const l = togetherNow().waits.filter((n) => n.kind === 'passed' && n.from === id && n.passed && !n.passed.files.length && !n.passed.things.some((t) => t.title)).map((n) => n.id); if (l.length) void markDone(l, true) }, [list, id])
  const say = (files: File[] = []): void => { const note = text.trim(); if (!note && !files.length) return; setText(''); void pass({ to: [id], note, files, things: files.length ? whereOpen() : [] }) }
  return (
    <div data-testid="talk">
      <div className="flex items-center gap-2 border-b border-[var(--border)] px-2 py-1.5">
        <button type="button" onClick={onBack} aria-label={g('Back')} className={`grid h-[44px] w-[44px] sm:h-[34px] sm:w-[34px] place-items-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] ${ring}`}><ArrowLeft aria-hidden size={17} /></button>
        <Face name={name} size={28} on={who.some((w) => w.u === id)} /><h2 className="truncate text-[15px] font-semibold">{name}</h2>
      </div>
      <div data-talk className="max-h-[min(380px,52dvh)] overflow-y-auto px-4 py-2">
        {bad && <p role="alert" className="py-3 text-[13px] text-[var(--text-dim)]">{list ? g('No connection: this may not be all.') : g('This needs a connection.')}</p>}
        {list && !list.length && !going.length && <p className="py-6 text-center text-[13px] text-[var(--text-dim)]">{g('You have not passed anything to each other yet.')}</p>}
        <ul className="divide-y divide-[var(--border)]">{list?.map((p) => <Item key={p.id} p={p} other={id} onChange={() => void read()} onClose={onClose} />)}
          {going.map((x) => <li key={x.id} className="py-2.5 text-[13px] text-[var(--text-dim)]"><p className="[overflow-wrap:anywhere]">{x.note || x.files[0] || x.things[0]?.title}</p><p className="text-[12px]">{x.state.is === 'waits' ? g('Waiting for the net') : x.state.is === 'failed' ? g('It did not go') : g('Going…')}</p></li>)}</ul>
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); say() }} className="flex items-end gap-1.5 border-t border-[var(--border)] p-2.5">
        <button type="button" onClick={() => pick.current?.click()} aria-label={g('Pass a file')} title={g('Pass a file')} className={`grid h-[44px] w-[44px] sm:h-[34px] sm:w-[34px] shrink-0 place-items-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] ${ring}`}><Paperclip aria-hidden size={17} /></button>
        <input ref={pick} type="file" multiple hidden onChange={(e) => { const l = [...e.target.files ?? []]; e.target.value = ''; if (l.length) say(l) }} />
        <textarea data-autofocus rows={1} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label={g('Write to {{who}}', { who: firstName(name) })} placeholder={g('Write to {{who}}', { who: firstName(name) })}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); say() } }} className={`${inputClass} resize-none [field-sizing:content] max-h-[120px] min-h-[44px] sm:min-h-[34px] py-2`} />
        <Primary type="submit" disabled={!text.trim()}>{g('Send')}</Primary>
      </form>
      <p className="px-4 pb-2.5 text-[12px] text-[var(--text-dim)]">{g('Whoever passes something sees when it is opened. Files are here for 30 days; kept in a project, for good.')}</p>
    </div>
  )
}

function Item({ p, other, onChange, onClose }: { p: ApiPassed; other: string; onChange: () => void; onClose: () => void }) {
  const g = useG(), { people, me } = useTogether(), x = usePassed(p), place = usePlace(), mine = p.from === me, its = p.to.find((t) => t.id === other), opened = its?.opened_at, kept = its?.kept_at, things = p.things.filter((t) => t.title), at = p.things.find((t) => !t.title)?.thing.project, [edit, setEdit] = useState<string | null>(null), [bad, setBad] = useState(false), lang = wsLocale()
  const save = async (): Promise<void> => { const r = await paidApi.passEdit(p.id, (edit ?? '').trim()); setBad(!r.ok); if (r.ok) { setEdit(null); onChange() } }
  // It is taken back in a few seconds, here or with the panel closed (./PassDock).
  const state = useOutbox().find((y) => y.id === p.id)?.state.is, over = state === 'taken' || state === 'not-taken'
  useEffect(() => { if (over) onChange() }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <li className="py-2.5" data-passed={p.id}>
      <p className="text-[12px] text-[var(--text-dim)]"><span className="font-medium text-[var(--text)]">{mine ? g('You') : firstName(nameOf(p.from, people))}</span> · {ago(p.at, lang)} · {hourOf(p.at)}{p.edited && !p.taken_back ? ` · ${g('edited')}` : ''}{at && place(at) ? ` · ${place(at)}` : ''}</p>
      {p.taken_back ? <p className="mt-0.5 text-[13px] text-[var(--text-dim)]">{g('Taken back')}{mine && kept ? ` · ${g('{{who}} kept a copy, and it stays', { who: firstName(nameOf(other, people)) || g('Somebody') })}` : mine && opened ? ` · ${g('it had been opened')}` : ''}</p> : <>
        {edit !== null ? <div className="mt-1 space-y-1.5"><textarea data-autofocus autoFocus aria-label={g('Edit')} value={edit} maxLength={2000} onChange={(e) => setEdit(e.target.value)} className={`${inputClass} [field-sizing:content] py-2`} /><div className="flex gap-2"><Primary disabled={!edit.trim()} onClick={() => void save()}>{g('Save')}</Primary><Quiet onClick={() => setEdit(null)}>{g('Cancel')}</Quiet></div></div>
          : p.note && <p className="mt-0.5 whitespace-pre-wrap text-[15px] [overflow-wrap:anywhere]"><Linked text={p.note} /></p>}
        {things.map((t, k) => <button key={k} type="button" onClick={() => void openPassed(p, t.thing).then((ok) => { if (ok) onClose() })} className={`mt-0.5 block max-w-full truncate min-h-[44px] sm:min-h-[28px] text-left text-[13px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] ${ring}`}>{t.title}</button>)}
        {things.map((t, k) => <NewerOne key={k} thing={t.thing} onGo={onClose} />)}
        {p.files.length > 0 && <PassedFiles p={p} onSee={(h) => void x.open?.(h)} onSeen={x.seen} />}
        {p.over && !!p.files.length && <p className="text-[13px] text-[var(--text-dim)]">{g('Its 30 days are over')}</p>}
        <div className="flex flex-wrap items-center gap-x-3">
          {!p.over && !!p.files.length && <>{p.files.length === 1 && x.open && <button type="button" className={small} onClick={() => void x.open!()}>{g('See it')}</button>}<button type="button" className={small} disabled={x.busy?.is === 'down'} onClick={() => void x.save()}>{x.busy?.is === 'down' ? `${x.busy.pct} %` : g('Download')}</button></>}
          {mine && p.note && edit === null && <button type="button" className={small} onClick={() => setEdit(p.note)}>{g('Edit')}</button>}
          {mine && state === 'taking' && <span className="px-1 text-[12px] text-[var(--text-dim)]">{g('Taking it back…')}</span>}{mine && <button type="button" className={`${small}${state === 'taking' ? ' !text-[var(--accent-text)] font-medium' : ''}`} onClick={() => (state === 'taking' ? leaveIt(p.id) : takeBackSoon({ id: p.id, to: p.to.map((t) => t.id), note: p.note, things: p.things, files: p.files.map((f) => f.n) }))}>{state === 'taking' ? g('Undo') : p.files.length || things.length ? g('Take back') : g('Delete')}</button>}
          {(!!p.files.length || things.length > 0) && <span className="text-[12px] text-[var(--text-dim)]">{[mine && (kept ? g('{{who}} kept a copy', { who: firstName(nameOf(other, people)) || g('Somebody') }) : opened ? g('Opened {{when}}', { when: ago(opened, lang) }) : g('Not opened yet')), !!p.files.length && !p.over && g('until {{day}}', { day: shortDay(p.until.slice(0, 10)) })].filter(Boolean).join(' · ')}</span>}
        </div>
        {(bad || state === 'not-taken' || x.busy?.is === 'bad') && <p role="alert" className="text-[13px] text-[var(--danger)]">{x.busy?.is === 'bad' && x.busy.why === 'gone' ? g('It is not there any more: it was taken back, or its thirty days are over.') : g('No connection. Try again when there is.')}</p>}
      </>}
    </li>
  )
}
