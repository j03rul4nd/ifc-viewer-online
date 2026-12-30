// Of a kind of file that is asked for: what it looks like inside, and what to
// write to whoever has it. Never "in that program it is in that menu": it would
// have to be tried in each one, and it changes.

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Quiet } from '../ui'
import { useHelp } from './text'

export function Inside({ text, says }: { text: string; says: string }) {
  const { h } = useHelp()
  return (
    <div className="mt-3" data-testid="help-inside">
      <p className="text-[13px] text-[var(--text-dim)]">{h('What it looks like inside')}</p>
      <pre tabIndex={0} aria-label={h('What it looks like inside')} className="mt-1.5 max-h-[180px] overflow-auto rounded-[8px] bg-[var(--surface-2)] px-3 py-2 font-mono text-[12px] leading-[1.5] whitespace-pre-wrap [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{text}</pre>
      <p className="mt-1.5">{h(says)}</p>
    </div>
  )
}

export function AskForIt({ text }: { text: string }) {
  const { h } = useHelp(), [done, setDone] = useState(false), message = h(text)
  // Without permission to copy, the message is there to be selected.
  const copy = (): void => { void Promise.resolve(navigator.clipboard?.writeText(message)).then(() => setDone(!!navigator.clipboard), () => setDone(false)) }
  return (
    <div className="mt-3" data-testid="help-ask">
      <p className="text-[13px] text-[var(--text-dim)]">{h('You do not have it? Send this to whoever has it.')}</p>
      <blockquote className="mt-1.5 rounded-[8px] bg-[var(--surface-2)] px-3 py-2 select-all">{message}</blockquote>
      <Quiet className="mt-2 !h-[44px] sm:!h-[34px]" onClick={copy}>{done ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}<span aria-live="polite">{done ? h('Copied') : h('Copy the message')}</span></Quiet>
    </div>
  )
}
