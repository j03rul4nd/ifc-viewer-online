// ─── The name of a thing, that says what it is when it is pressed ─────────────
// docs/WHAT_IS_THIS.md. In a text it is the name itself, with a line of dots
// under it. Where the name is already a button of something else, `mark` draws a
// small one at its side. With the round off it is only the name.

import { Fragment, Suspense, useCallback, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Info } from 'lucide-react'
import { mentionsIn, type About } from '../../../lib/workspace/what/about'
import { page } from '../page'
import { useRoundOn } from '../sections/round/on'
import { useQ } from './strings'
import type { WhatCardProps } from './WhatCard'

const See = page(() => import('./See'), true), Story = page(() => import('../sections/round/history/StoryPanel'), true)
type OfElement = Extract<About, { kind: 'element' }>
const load = (): Promise<{ default: ComponentType<WhatCardProps> }> => import('./WhatCard')
/** Once it is here, the next one opens at once. */
let Ready: ComponentType<WhatCardProps> | null = null

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
/** On a phone a finger finds it: 44 px each way, also a name as short as "v1", without moving the lines of the text. */
const finger = "relative max-sm:before:absolute max-sm:before:content-[''] max-sm:before:left-1/2 max-sm:before:w-[calc(100%+8px)] max-sm:before:min-w-[44px] max-sm:before:-translate-x-1/2 max-sm:before:top-1/2 max-sm:before:h-11 max-sm:before:-translate-y-1/2"

export interface WhatProps {
  of: About | null | undefined
  /** The name, as it is said there. */
  children?: ReactNode
  /** A small mark in place of the name, with what it is of for who does not see it. */
  mark?: string
  className?: string
}
export default function What({ of, children, mark, className = '' }: WhatProps) {
  const q = useQ(), round = useRoundOn(), anchor = useRef<HTMLButtonElement>(null), [at, setAt] = useState<HTMLElement | null>(null), [Card, setCard] = useState<ComponentType<WhatCardProps> | null>(() => Ready), [over, setOver] = useState<{ what: 'see' | 'story'; of: OfElement } | null>(null)
  const close = useCallback((back: boolean): void => { setAt(null); if (back) anchor.current?.focus({ preventScroll: true }) }, [])
  if (!round || !of) return mark ? null : <>{children}</>
  const bring = (): void => { if (!Card) void load().then((m) => { Ready = m.default; setCard(() => m.default) }).catch(() => setAt(null)) }
  const open = (e: React.MouseEvent): void => { e.preventDefault(); e.stopPropagation(); bring(); setAt(at ? null : (anchor.current?.closest<HTMLElement>('[role="dialog"]') ?? document.getElementById('workspace-main') ?? document.body)) }
  const then = (what: 'see' | 'story') => (x: OfElement): void => { close(true); setOver({ what, of: x }) }
  return (
    <>
      <button ref={anchor} type="button" data-what={of.kind} aria-haspopup="dialog" aria-expanded={!!at} onPointerEnter={bring} onFocus={bring} onClick={open} title={mark ? undefined : q('What is this?')} aria-label={mark ? q('What is {{name}}?', { name: mark }) : undefined}
        className={mark ? `${finger} shrink-0 inline-grid place-items-center w-6 h-6 rounded-full align-middle text-[var(--text-dim)] hover:text-[var(--text)] ${ring} ${className}`
          : `${finger} inline text-left [font:inherit] [overflow-wrap:anywhere] underline decoration-dotted decoration-[var(--text-faint)] decoration-1 underline-offset-[3px] hover:decoration-solid hover:decoration-[var(--text-dim)] rounded-[3px] ${ring} ${className}`}>
        {mark ? <Info aria-hidden size={15} strokeWidth={1.8} /> : children}
      </button>
      {at && Card && createPortal(<Card of={of} anchor={anchor} onClose={close} onSee={then('see')} onStory={then('story')} />, at)}
      {/* They stay open when the card is gone, and what they do is not a press of the row that the name is in. */}
      {over && createPortal(<span onClick={(e) => e.stopPropagation()}><Suspense fallback={null}>
        {over.what === 'see' ? <See of={over.of} onClose={() => setOver(null)} /> : <Story project={over.of.project} stream={over.of.delivery.stream ?? ''} at={over.of.delivery.id} g={over.of.el.g} unseen onClose={() => setOver(null)} />}
      </Suspense></span>, anchor.current?.closest<HTMLElement>('[role="dialog"]') ?? document.getElementById('workspace-main') ?? document.body)}
    </>
  )
}

/** A sentence whose things can be pressed. */
export function Told({ text, things }: { text: string; things: ReadonlyArray<readonly [name: string, of: About]> }) {
  const on = useRoundOn(); if (!on) return <>{text}</>
  return <>{mentionsIn(text, things).map((b, i) => <Fragment key={i}>{typeof b === 'string' ? b : <What of={b.of}>{b.text}</What>}</Fragment>)}</>
}
