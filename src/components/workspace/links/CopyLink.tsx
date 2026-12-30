// The link of what is open: one small button, the same and in the same place in
// every head. It copies at once and says, next to it, who can open it. A link
// that nobody else can open is never given as if it worked (docs/LINKS.md, C5).

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import { shareNow } from '../../../lib/workspace/share/live'
import type { LinkKind } from '../../../lib/workspace/links/link'
import { othersCan, type Reach } from '../../../lib/workspace/links/reach'
import { teamsHere, teamsUrl } from '../../../lib/workspace/links/rich'
import { useRoundOn } from '../sections/round/on'
import { ShareWindow } from '../sections/company/ShareLine'
import { useCopyKey } from './key'
import Here from '../together/Here'
import { PassButton } from '../together/Pass'
import { useL, type Lt } from './strings'
import { useLink, type Linked } from './useLink'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const press = `inline-flex items-center min-h-[44px] sm:min-h-[30px] text-[13px] font-medium text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] ${ring}`
const STAY_MS = 7000, WIDE = 290

export const reachText = (l: Lt, r: Reach, live: boolean, kind: LinkKind): string => {
  switch (r) {
    case 'company': return l('Only people of your company can open it.')
    case 'soon': return l('Your company can open it in a moment: your last work is on its way.')
    case 'stuck': return l('Your last work has not reached your company yet. Until it does, they may not find this.')
    case 'only-you': return live ? l('Only you can open it until you share the project.') : l('Only you can open it: your projects are in this browser.')
    case 'example': return l('Only you can open it: this is the example.')
    case 'loose': return kind === 'scene' || kind === 'rules' ? l('Only you can open it: it is kept only in this browser.') : l('Only you can open it: it is not in any project.')
    case 'unknown': return l('We could not check who can open it.')
  }
}

export interface CopyLinkProps extends Linked { /** One of many in a list: the key is not for it. */ row?: boolean; /** With its words, where there is room. */ wide?: boolean; /** Out of the pages, where nobody has said if the round is on. */ on?: boolean; className?: string }

export default function CopyLink({ row, wide, on, className = '', ...x }: CopyLinkProps) {
  const l = useL(), here = useRoundOn(), round = on ?? here, link = useLink(x), at = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null), [said, setSaid] = useState<'ok' | 'by-hand' | null>(null), [asking, setAsking] = useState(false), [pos, setPos] = useState<React.CSSProperties>({ opacity: 0 }), held = useRef(false)
  const run = (): void => { void link?.copy().then((ok) => { setPos({ opacity: 0 }); setSaid(ok ? 'ok' : 'by-hand') }) }
  useCopyKey(round && !!link && !row, () => at.current, run)
  const shut = useCallback(() => setSaid(null), [])
  useLayoutEffect(() => {
    if (!said) return
    const place = (): void => {
      const a = at.current?.getBoundingClientRect(), b = box.current; if (!a || !b) return
      const w = Math.min(WIDE, innerWidth - 16), h = b.offsetHeight, low = a.bottom + 6 + h > innerHeight - 8 && a.top > h + 14
      setPos({ width: w, left: Math.max(8, Math.min(a.right - w, innerWidth - w - 8)), top: low ? a.top - h - 6 : a.bottom + 6 })
    }
    place(); addEventListener('resize', place); addEventListener('scroll', place, true)
    return () => { removeEventListener('resize', place); removeEventListener('scroll', place, true) }
  }, [said, link?.reach])
  useEffect(() => {
    if (!said) return
    // It goes away by itself, but not from under the hand.
    let t: ReturnType<typeof setTimeout>; const wait = (): void => { t = setTimeout(() => (held.current || box.current?.contains(document.activeElement) ? wait() : shut()), STAY_MS) }; if (said === 'ok') wait()
    const esc = (e: KeyboardEvent): void => { if (e.key !== 'Escape') return; e.stopPropagation(); if (box.current?.contains(document.activeElement)) at.current?.focus(); shut() }, out = (e: Event): void => { const n = e.target as Node; if (!box.current?.contains(n) && !at.current?.contains(n)) shut() }
    document.addEventListener('keydown', esc, true); document.addEventListener('pointerdown', out)
    return () => { clearTimeout(t); held.current = false; document.removeEventListener('keydown', esc, true); document.removeEventListener('pointerdown', out) }
  }, [said, shut])
  if (!round || !link) return null
  const { reach, live, url } = link, share = live && reach === 'only-you' && !!x.of.project
  return (
    <span className={`relative inline-flex items-center shrink-0 ${className}`} data-copy-link={x.of.kind}>
      {!on && !row && <Here of={x.of} />}
      {!on && (!row || x.of.kind === 'document' || x.of.kind === 'plan') && <PassButton row={row} list={[{ of: x.of, name: x.name, has: x.has, wrote: x.wrote }]} />}
      <button ref={at} type="button" onClick={run} aria-label={wide ? undefined : l('Copy the link')} title={row ? l('Copy the link') : l('Copy the link (Y)')} aria-keyshortcuts={row ? undefined : 'y'}
        className={`inline-flex items-center justify-center gap-1.5 h-[44px] min-w-[44px] sm:h-[34px] sm:min-w-[34px] rounded-[8px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${wide ? 'px-3 border border-[var(--border)]' : ''} ${ring}`}>
        {said === 'ok' ? <Check aria-hidden size={16} className="text-[var(--ok)]" /> : <Link2 aria-hidden size={16} />}{wide && <span className="max-sm:sr-only">{l('Copy the link')}</span>}</button>
      <span role="status">{said && (
        <span ref={box as React.RefObject<HTMLSpanElement>} style={pos} data-testid="link-said" onPointerEnter={() => { held.current = true }} onPointerLeave={() => { held.current = false }}
          className="fixed z-[70] block rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] text-left font-normal px-3.5 py-2.5 shadow-xl transition-opacity duration-200 motion-reduce:transition-none">
          <span className="block text-[13px] font-medium">{said === 'ok' ? l('Link copied') : l('This browser does not let us copy. Copy it from here:')}</span>
          {said === 'by-hand' && <input readOnly aria-label={l('The link')} value={url} ref={(el) => el?.select()} onFocus={(e) => e.currentTarget.select()} className={`mt-1.5 w-full h-[44px] sm:h-[34px] px-2 rounded-[6px] border border-[var(--border-control)] bg-[var(--surface-2)] font-mono text-[12px] ${ring}`} />}
          <span className="block mt-0.5 text-[13px] leading-snug text-[var(--text-dim)]" data-reach={reach}>{reachText(l, reach, live, x.of.kind)}</span>
          {(share || (othersCan(reach) && teamsHere(navigator.userAgent))) && <span className="mt-1 flex flex-wrap gap-x-4">
            {share && <button type="button" className={press} onClick={() => { shut(); setAsking(true) }}>{l('Share the project')}</button>}
            {othersCan(reach) && teamsHere(navigator.userAgent) && <a className={press} href={teamsUrl(url)} target="_blank" rel="noopener noreferrer" onClick={shut}>{l('Open in Teams')}</a>}
          </span>}
        </span>)}</span>
      {asking && <ShareWindow onClose={() => setAsking(false)} onShare={(files) => { setAsking(false); void shareNow(x.of.project, files).then(() => setSaid('ok')) }} />}
    </span>
  )
}
