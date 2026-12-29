// ─── The "?" ──────────────────────────────────────────────────────────────────
// Next to the title of a page, or to a field with a form, a limit or a word that
// people do not know. It opens beside, and what was being written is still there.
// Never next to what is already obvious, and with the round off it does not exist.

import { useCallback, useRef, useState, type ComponentType } from 'react'
import { CircleHelp } from 'lucide-react'
import { useW } from '../clean/strings'
import { useRoundOn } from '../sections/round/on'
import type { HelpCardProps } from './HelpCard'

export const loadCard = (): Promise<{ default: ComponentType<HelpCardProps> }> => import('./HelpCard')
/** Once it is here, the next one opens at once. */
let Ready: ComponentType<HelpCardProps> | null = null

/** `id`: an entry of lib/workspace/help/entries. `name`: what it is about, for who does not see the page. */
export default function HelpButton({ id, name, className = '' }: { id: string; name: string; className?: string }) {
  const w = useW(), round = useRoundOn(), anchor = useRef<HTMLButtonElement>(null), [open, setOpen] = useState(false), [Card, setCard] = useState<ComponentType<HelpCardProps> | null>(() => Ready)
  const bring = (): void => { if (!Card) void loadCard().then((m) => { Ready = m.default; setCard(() => m.default) }).catch(() => setOpen(false)) }
  const close = useCallback((back: boolean): void => { setOpen(false); if (back) anchor.current?.focus({ preventScroll: true }) }, [])
  if (!round) return null
  return (
    <>
      <button ref={anchor} type="button" data-help={id} aria-haspopup="dialog" aria-expanded={open} aria-label={w('Help: {{name}}', { name })} onPointerEnter={bring} onFocus={bring}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); bring(); setOpen((x) => !x) }}
        className={`relative shrink-0 inline-grid place-items-center w-6 h-6 -my-1 rounded-full align-middle hover:text-[var(--text)] ${open ? 'text-[var(--text)]' : 'text-[var(--text-dim)]'} max-sm:before:absolute max-sm:before:content-[''] max-sm:before:-inset-x-[10px] max-sm:before:-top-[14px] max-sm:before:-bottom-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] ${className}`}>
        <CircleHelp size={16} strokeWidth={1.8} aria-hidden />
      </button>
      {open && Card && <Card id={id} anchor={anchor} onClose={close} />}
    </>
  )
}
