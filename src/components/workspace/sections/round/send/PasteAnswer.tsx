// What came back from a person: the whole mail goes in, and what was understood
// is shown item by item before anything is kept. It closes no issue.

import { useEffect, useMemo, useRef, useState } from 'react'
import { tagOf } from '../../../../../lib/workspace/share/number'
import { Dialog, Primary, Quiet, Skeleton, fmtInt, inputClass } from '../../../ui'
import { momentText } from '../../issues/shared'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import { loadProjects } from '../../../../../lib/workspace/projects/store'
import { isAnswered, saidNow } from '../../../../../lib/workspace/round-send/talk'
import { canKeep, isNews, keepAnswers, nextTells, understand, type AnswerGroup, type AnswerLine } from '../../../../../lib/workspace/round-send/answers'
import { versionName } from '../../../../../lib/workspace/round-send/name'
import Failed from '../Failed'
import { answerIssue } from './paste'
import { whatText } from './said'
import { useS } from './strings'

const tap = '!h-[44px] sm:!h-[34px]'

function Line({ l, on, onToggle }: { l: AnswerLine; on: boolean; onToggle: () => void }) {
  const { s } = useS(), ok = canKeep(l)
  const why = l.state === 'had' ? s('Already kept.') : l.state === 'older' ? s('There is a later answer of theirs here.') : l.state === 'closed' ? s('This issue is already closed here.') : l.state === 'gone' ? s('This issue is not here any more.') : ''
  return (
    <li className="py-2.5" data-state={l.state}>
      <label className={`flex items-start gap-3 min-h-[44px] sm:min-h-0 ${ok ? 'cursor-pointer' : ''}`}>
        <input type="checkbox" checked={ok && on} disabled={!ok} onChange={onToggle} className="mt-[2px] w-[18px] h-[18px] shrink-0 accent-[var(--accent)]" />
        <span className="min-w-0 text-[13.5px] [overflow-wrap:anywhere]">
          <span className="block"><span className="tabular-nums text-[var(--text-dim)]">{tagOf(l)}</span>{l.issue?.title}</span>
          <span className="block font-medium">{whatText(s, l.said)}</span>
          {l.said.note && <span className="block whitespace-pre-line">“{l.said.note}”</span>}
          {l.reads && <span className="block text-[12.5px] text-[var(--danger)]">{s('The text of the message says “{{what}}”, and what came with it is something else. Somebody changed it by hand: ask before keeping it.', { what: l.reads })}</span>}
          {(why || l.other) && <span className="block text-[12.5px] text-[var(--text-dim)]">{[why, l.other && s('Here it is in the name of {{who}}.', { who: l.other })].filter(Boolean).join(' ')}</span>}
        </span>
      </label>
    </li>
  )
}

/** Who says if it is done: the next version only of what a check found; of the rest, somebody who looks. */
function WhoTells({ of }: { of: readonly Issue[] }) {
  const { s } = useS(), seen = [...new Map(of.map((i) => [i.guid, i])).values()], checked = seen.filter(nextTells), byHand = seen.filter((i) => !nextTells(i)), list = (l: readonly Issue[]): string => l.map((i) => tagOf(i, '') || i.title).join(', ')
  if (!byHand.length) return <>{s('No issue is closed with this: the next version tells whether what is said to be done is done.')}</>
  if (!checked.length) return <>{seen.length === 1 ? s('The issue is not closed with this: it stays open until somebody looks at it and closes it.') : s('No issue is closed with this: each one stays open until somebody looks at it and closes it.')}</>
  return <>{s('No issue is closed with this.')} {s('The next version tells whether this is done: {{list}}.', { list: list(checked) })} {s('This stays open until somebody looks at it and closes it: {{list}}.', { list: list(byHand) })}</>
}

const keyOf = (g: AnswerGroup, l: AnswerLine): string => `${g.project?.id ?? ''}|${l.said.id}`

export default function PasteAnswer({ onClose }: { onClose: () => void }) {
  const { s, tr } = useS(), issues = useIssues(), [text, setText] = useState(''), [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set()), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(false), [kept, setKept] = useState(0), [came, setCame] = useState<readonly string[]>([]), box = useRef<HTMLTextAreaElement>(null)
  // Also when "another one" brings it back.
  useEffect(() => { if (!kept) box.current?.focus() }, [kept])
  const read = useMemo(() => (issues && text.trim() ? understand(text, { projects: loadProjects(), issues }) : null), [text, issues])
  const groups = read?.ok ? read.groups : [], chosen = groups.flatMap((g) => g.lines.filter((l) => canKeep(l) && isNews(l) !== flipped.has(keyOf(g, l))))
  const why = read && !read.ok ? (read.why === 'damaged' ? s('The answer is here, but a part of it is missing or was changed, so nothing was read. Copy the whole message again, or ask for it again.') : read.why === 'too-long' ? s('It is too long to be one message. Paste only the one with the answer.') : s('There is no answer to a list in this text. The answer ends with a line that starts with LR1: copy the message to its end.')) : ''
  const keep = async (): Promise<void> => {
    setBusy(true); setWrong(false)
    const n = chosen.length, ok = await keepAnswers(chosen)
    setBusy(false)
    if (ok) { setCame(chosen.flatMap((l) => l.issue?.guid ?? [])); setKept(n); setText(''); setFlipped(new Set()) } else setWrong(true)
  }
  // What asks for a word from here: otherwise it is kept, and nobody goes back to it.
  const wait = kept ? (issues ?? []).flatMap((i) => { const x = came.includes(i.guid) ? saidNow(i) : null; return x && x.what !== 'done' && !isAnswered(i, x) ? [{ i, x }] : [] }) : [], Done = wait.length ? Quiet : Primary
  const change = (t: string): void => { setText(t); setFlipped(new Set()); setWrong(false); setKept(0) }
  return (
    <Dialog title={s('Paste an answer')} onClose={onClose} size="lg" footer={kept && !text ? <><Quiet className={tap} onClick={() => { setKept(0) }}>{s('Paste another one')}</Quiet><Done className={tap} onClick={onClose}>{s('Close')}</Done></> : <>
      {/* Beside the button that was pressed: the list above can be long. */}
      {wrong && <Failed className="sm:mr-auto text-[13.5px]">{s('It could not be saved. Nothing changed.')}</Failed>}
      <Quiet className={tap} onClick={onClose}>{s('Cancel')}</Quiet>
      <Primary className={tap} disabled={!chosen.length || busy} onClick={() => void keep()}>{chosen.length === 1 ? s('Keep 1 answer') : chosen.length ? s('Keep {{n}} answers', { n: fmtInt(chosen.length) }) : s('Keep the answers')}</Primary></>}>
      {kept > 0 && !text ? (
        <div role="status" data-testid="answer-kept"><p className="text-[14.5px] font-medium">{kept === 1 ? s('1 answer kept.') : s('{{n}} answers kept.', { n: fmtInt(kept) })}</p><p className="mt-1 text-[13.5px] text-[var(--text-dim)]"><WhoTells of={(issues ?? []).filter((i) => came.includes(i.guid))} /></p>
          {wait.length > 0 && <ul className="mt-4 divide-y divide-[var(--border)] border-t border-[var(--border)]">{wait.map(({ i, x }, k) => { const Go = k ? Quiet : Primary, what = x.what === 'not-mine' ? s('Reply or give it to somebody else') : s('Reply'); return (
            <li key={i.guid} className="py-3 text-[13.5px] [overflow-wrap:anywhere]">
              <span className="block"><span className="tabular-nums text-[var(--text-dim)]">{tagOf(i)}</span>{i.title}</span>
              <span className="block font-medium">{whatText(s, x)}</span>{x.note && <span className="block whitespace-pre-line">“{x.note}”</span>}
              <Go className={`mt-2 ${tap}`} aria-label={`${what}: ${i.title}`} onClick={() => answerIssue(i.guid)}>{what}</Go>
            </li>) })}</ul>}
        </div>
      ) : (
        <>
          <p className="text-[13.5px] text-[var(--text-dim)]">{s('Paste the whole mail or message. What is not the answer is left aside.')}</p>
          <textarea ref={box} aria-label={s('Message with the answer')} aria-describedby={why ? 'answer-wrong' : undefined} aria-invalid={!!why} rows={groups.length ? 2 : 7} value={text} spellCheck={false} onChange={(e) => change(e.target.value)} className={`${inputClass} mt-3 !h-auto py-2.5 !text-[13.5px] leading-[1.5]`} />
          {!issues && !!text.trim() && <div className="mt-3"><Skeleton rows={2} /></div>}
          <div aria-live="polite">
            {why && <Failed id="answer-wrong" className="mt-2 text-[13.5px]">{why}</Failed>}
            {read?.ok && read.damaged > 0 && <p className="mt-2 text-[13.5px] text-[var(--danger)]">{s('There is another answer in this text that is damaged. It was not read.')}</p>}
            {groups.map((g, k) => (
              <section key={k} data-testid="answer-group" className="mt-4">
                <h3 className="text-[14.5px] font-medium [overflow-wrap:anywhere]">{g.who ? s('The message says it is from {{who}}', { who: g.who }) : s('The message does not say who it is from')} <span className="font-normal text-[13px] text-[var(--text-dim)]">{momentText(g.at)}</span></h3>
                {!g.project ? <p className="mt-0.5 text-[13.5px]">{g.lines.length === 1 ? s('It is of a project that is not in this browser, so its answer cannot be kept.') : s('It is of a project that is not in this browser, so its {{n}} answers cannot be kept.', { n: fmtInt(g.lines.length) })}</p> : (
                  <>
                    <p className="mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{g.project.name}. {g.versions.map((v) => (v.later ? s('It answers the list of {{label}}. After it came {{later}}.', { label: v.delivery && g.project ? versionName(tr, g.project, v.delivery) : v.label, later: v.later }) : s('It answers the list of {{label}}.', { label: v.delivery && g.project ? versionName(tr, g.project, v.delivery) : v.label }))).join(' ')}</p>
                    <ul className="mt-1 divide-y divide-[var(--border)]">{g.lines.map((l) => { const key = keyOf(g, l); return <Line key={key} l={l} on={isNews(l) !== flipped.has(key)} onToggle={() => setFlipped((f) => { const n = new Set(f); if (!n.delete(key)) n.add(key); return n })} /> })}</ul>
                  </>
                )}
              </section>
            ))}
            {groups.some((g) => g.project) && <p className="mt-3 text-[13px] text-[var(--text-dim)]">{groups.some((g) => g.lines.some(isNews)) ? <WhoTells of={groups.flatMap((g) => g.lines.flatMap((l) => (isNews(l) && l.issue ? [l.issue] : [])))} /> : s('There is nothing new to keep.')}</p>}
          </div>
                  </>
      )}
    </Dialog>
  )
}
