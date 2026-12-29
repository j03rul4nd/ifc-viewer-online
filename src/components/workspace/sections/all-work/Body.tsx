// What a thing is about, written in its place. Two tabs, or two people with the
// same copy, may write at once: the second one is asked, and no text goes away
// without a word.

import { useEffect, useRef, useState } from 'react'
import { draft, keepDraft } from '../../../../lib/workspace/keep/draft'
import { Quiet } from '../../ui'
import { firstName } from '../../together/Face'
import { lately } from '../../../../lib/workspace/share/happened'
import { bothTexts } from '../../../../lib/workspace/share/lost'
import { useG } from '../../together/strings'
import { useA } from './strings'

const WHILE_MS = 1500, /** Two windows that save now, one after the other. */ AT_ONCE_MS = 4000
interface Half { text: string; /** What was there when it began to be written. */ base: string }
/** A draft of before had only its text. */
const halfOf = (k: string, now: string): Half | null => { const d = draft<Half | string>(k); return typeof d === 'string' ? { text: d, base: now } : d && typeof d.text === 'string' ? d : null }

export default function Body({ id, text, label, line, className, onSave, hint, other: last, thing }: { /** By `i|guid` or `t|created`: who wrote last in it is known by what came. */ thing?: string | null; /** What is seen while it is empty. */ hint?: string; /** Who saved last, when it was not this person. */ other?: string; /** One line that is never empty: a title. */ line?: boolean; /** What the box is called on its page. */ label?: string; /** Of the thing: its draft is kept with it. */ id: string; text: string; className: string; onSave: (text: string, /** Of whom is the text that goes away, when both wrote at once. */ over?: string, /** What was there when it began to be written. */ base?: string) => Promise<boolean> }) {
  const came = thing ? lately(thing, line ? 'title' : 'text', 30 * 60_000) : undefined, by = came ? firstName(came.by) || last : last
  const a = useA(), g = useG(), key = `${line ? 'title' : 'text'}:${id}`, sent = useRef<string | null>(null), wrote = useRef<{ text: string; base: string; at: number } | null>(null), tidy = (v: string): string => (line ? v.replace(/\s+/g, ' ').trim() : v.trim()), [half, setHalf] = useState<Half | null>(() => halfOf(key, text)), other = !!half && half.base.trim() !== text.trim() && half.text.trim() !== text.trim() && text.trim() !== sent.current, put = async (v: string, over?: string, base = text): Promise<boolean> => { if (line && !tidy(v)) return true; const ok = await onSave(tidy(v), over, base); if (ok) wrote.current = { text: tidy(v), base, at: Date.now() }; return ok }, now = useRef({ half, other, put }); now.current = { half, other, put }
  // The draft is one for all the tabs: one of them takes away only what it wrote itself.
  const drop = (): void => { const mine = now.current.half?.text; setHalf(null); if (halfOf(key, text)?.text === mine) keepDraft(key, null) }
  useEffect(() => { if (other && now.current.half) keepDraft(key, now.current.half) }, [other, key])
  // Saved by two windows at once: the one that comes second is not written, and is asked (../../../../lib/workspace/work/write). When it was, and took away the words of this one, they are asked about here.
  const save = async (v: string, over?: string, base?: string): Promise<void> => { if (tidy(v) === text.trim() || (await put(v, over, base))) drop() }
  useEffect(() => {
    const w = wrote.current; if (!w || now.current.half || by || Date.now() - w.at > AT_ONCE_MS || [w.text, w.base.trim()].includes(text.trim())) return
    wrote.current = null; sent.current = null; const h = { text: w.text, base: w.text }; setHalf(h); keepDraft(key, h)
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps -- only what is saved now
  // A text goes while it is written, a moment after the last key: whoever reads it does not wait for the box to be left.
  useEffect(() => {
    const v = half ? tidy(half.text) : ''; if (line || !v || other || v === text.trim()) return
    const t = setTimeout(() => { sent.current = v; void put(v, undefined, half!.base).then((ok) => { if (ok) setHalf((h) => h && { ...h, base: v }) }) }, WHILE_MS); return () => clearTimeout(t)
  }, [half?.text, other, text, line]) // eslint-disable-line react-hooks/exhaustive-deps -- the rest is of the same moment
  // Typed and never left: a reload took the box before it could be kept.
  useEffect(() => { if (now.current.half && !now.current.other) void save(now.current.half.text, undefined, now.current.half.base) }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Closed with the cursor inside: the box goes away without being left. In two at once it stays as a draft, and asks when it opens again.
  useEffect(() => () => { const n = now.current; if (n.half && n.other) keepDraft(key, n.half); else if (n.half) void n.put(n.half.text, undefined, n.half.base).then((ok) => { if (!ok) keepDraft(key, n.half); else if (halfOf(key, '')?.text === n.half!.text) keepDraft(key, null) }) }, [key])
  const write = (v: string): void => { const h = { text: v, base: half?.base ?? text }; setHalf(h); keepDraft(key, h.text.trim() === h.base.trim() ? null : h) }
  return <>
    <textarea value={half?.text ?? text} onChange={(x) => write(x.target.value)} onBlur={() => { if (half && !other) void save(half.text, undefined, half.base) }} onKeyDown={(x) => { if (line && x.key === 'Enter') { x.preventDefault(); x.currentTarget.blur() } }} rows={line ? 1 : 2} maxLength={line ? 200 : 5000} aria-label={label ?? a('What it is about')} placeholder={line ? undefined : hint ?? a('What it is about')} className={className} />
    {other && <div role="alert" data-testid="text-twice" className="mt-2 rounded-[8px] border border-[var(--warn)] px-3 py-2.5 text-[13px]">
      <p>{by ? g('{{who}} changed this text while you were writing. Now it says:', { who: by }) : g('You changed this text in another window while you were writing. Now it says:')}</p>
      <p className="mt-1 whitespace-pre-wrap text-[var(--text-dim)] [overflow-wrap:anywhere]">{text.trim() || a('Nothing')}</p>
      <div className="mt-2 flex flex-wrap gap-2">{!line && <Quiet onClick={() => void save(bothTexts({ theirs: text, mine: half!.text, base: half!.base }))}>{a('Keep both')}</Quiet>}<Quiet onClick={() => void save(half!.text, by || ' ')}>{a('Keep mine')}</Quiet><Quiet onClick={drop}>{a('Keep the other')}</Quiet></div>
    </div>}
  </>
}
