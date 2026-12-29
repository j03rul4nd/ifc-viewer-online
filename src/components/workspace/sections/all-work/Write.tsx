// "What do I send to Iván?": one message with everything of theirs, their tasks
// and questions, the deliveries they are asked to look at and their problems with
// the link of each list. It is read, corrected and copied: nothing goes out by itself.

import { useEffect, useMemo, useRef, useState } from 'react'
import { issueIn, isOpen, workIn, type Entry } from '../../../../lib/workspace/work/work-all'
import { messageFor, tellable } from '../../../../lib/workspace/work/message'
import { draft, keepDraft } from '../../../../lib/workspace/keep/draft'
import { putTold } from '../../../../lib/workspace/first-steps'
import { personKey } from '../../../../lib/workspace/round-send/person'
import { wsLocale } from '../../i18n'
import { Dialog, inputClass, Primary, Quiet } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { partsFor, type Part } from '../round/send/everything'
import Enclosed, { useOutside } from '../round/send/Enclosed'
import { issueThing, taskThing } from '../../../../lib/workspace/round-send/files'
import { messagePath } from '../round/send/message-path'
import { useS } from '../round/send/strings'
import type { All } from './data'
import { ring } from './pick'
import { useA } from './strings'
import { tookLooks, useWords } from './Tell'

interface Mine { text: string; base: string }

export default function Write({ who, list, all, onClose }: { who: string; /** What this person has open. */ list: readonly Entry[]; all: All; onClose: () => void }) {
  const a = useA(), { words, reach } = useWords(a), { tr } = useS(), lang = wsLocale(), name = all.name(who), key = `write:${personKey(name)}`
  const told = useMemo(() => list.filter(tellable), [list]), issues = useMemo(() => list.flatMap((e) => (isOpen(e) ? issueIn(e) ?? [] : [])), [list])
  const [parts, setParts] = useState<Part[] | null>(() => (issues.length ? null : [])), [mine, setMine] = useState(() => draft<Mine>(key)), [failed, setFailed] = useState(false), box = useRef<HTMLTextAreaElement>(null)
  const things = useMemo(() => [...told.flatMap((e) => { const w = workIn(e); return w?.created && e.projectId ? [taskThing(w, e.projectId)] : [] }), ...issues.map(issueThing)], [told, issues]), outside = useOutside(things), [copied, setCopied] = useState(false), [taken, setTaken] = useState(false)
  const ids = issues.map((i) => `${i.guid}${i.updated}`).join()
  useEffect(() => {
    if (!issues.length) { setParts([]); return }
    let live = true
    void partsFor(name, { issues: all.issues, projects: all.projects, me: all.me, tr, lang }).catch(() => []).then((l) => { if (live) setParts(l) })
    return () => { live = false }
  }, [ids, name, lang]) // eslint-disable-line react-hooks/exhaustive-deps
  // A problem whose project has nothing to compare goes by its name: it is never left out in silence.
  const loose = useMemo(() => { const has = new Set(parts?.map((p) => p.project.id)); return parts ? issues.filter((i) => !has.has(i.projectId ?? '')) : [] }, [issues, parts])
  const base = useMemo(() => messageFor(name, [...told, ...list.filter((e) => { const i = issueIn(e); return !!i && loose.includes(i) })], all.me, words, parts?.map((p) => p.text) ?? []), [name, told, list, loose, all.me, a, parts, reach(told)]) // eslint-disable-line react-hooks/exhaustive-deps -- the words change with the language and with who can open
  const text = mine?.text ?? base, old = !!mine && !!parts && mine.base !== base
  const write = (t: string | null): void => { const m = t === null || t === base ? null : { text: t, base: mine?.base ?? base }; setMine(m); keepDraft(key, m) }
  const took = (): void => { parts?.forEach((p) => p.taken()); tookLooks(name, told); putTold(); keepDraft(key, null); setTaken(true) }
  const copy = async (): Promise<void> => {
    try { await navigator.clipboard.writeText(text) } catch { setFailed(true); box.current?.select(); return }
    took()
    // Its photos are still to be given: they are here, and not in the message.
    if (outside?.length) { setCopied(true); return }
    all.say(a('The message for {{who}} is copied: paste it in a mail or a chat. Nothing has been sent.', { who: name })); onClose()
  }
  const paths = (parts ?? []).flatMap((p) => { const i = issues.find((x) => x.projectId === p.project.id), to = i && messagePath(i, p.project); return to ? [{ to, name: p.project.name }] : [] })
  return (
    <Dialog title={a('Message for {{who}}', { who: name })} size="lg" onClose={onClose} footer={<><Quiet onClick={onClose}>{taken ? a('Close') : a('Cancel')}</Quiet><Primary disabled={!parts} onClick={() => void copy()}>{a('Copy the message')}</Primary></>}>
      <textarea ref={box} data-testid="write-text" aria-label={a('Message for {{who}}', { who: name })} readOnly={!parts} aria-busy={!parts} value={text} rows={Math.min(16, Math.max(8, text.split('\n').length + 1))} onChange={(e) => write(e.target.value)} className={`${inputClass} !h-auto py-2.5 leading-[1.55] !text-[13.5px]`} />
      <p role="status" className="mt-2 text-[13px] text-[var(--text-dim)] empty:hidden">{!parts ? a('Preparing the lists of problems and their links…') : old ? a('Something has changed since you wrote this.') : ''}{parts && mine && <> <button type="button" onClick={() => write(null)} className={`min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{a('Write it again')}</button></>}</p>
      {copied && <p role="status" className="mt-2 text-[13.5px]">{a('The message for {{who}} is copied: paste it in a mail or a chat. Nothing has been sent.', { who: name })}</p>}
      {!!parts && <Enclosed className="mt-3" items={outside} who={name} text={() => text} onTaken={() => { took(); setCopied(false) }} />}
      {failed && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">{a('It could not be copied. Select the text and copy it.')}</p>}
      {told.some((e) => e.kind === 'delivery') && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{a('The model does not go in the message. Send the file with it, or a copy of the project from its page.')}</p>}
      {reach(told) && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{reach(told)}</p>}
      {paths.length > 0 && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{a('With a BCF file, or only one project:')}{paths.map((p, k) => <span key={p.to}>{k > 0 ? ' · ' : ' '}<button type="button" onClick={() => { onClose(); openWorkspace(p.to) }} className={`min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{p.name}</button></span>)}</p>}
    </Dialog>
  )
}
