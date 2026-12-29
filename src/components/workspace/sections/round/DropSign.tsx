// While files are over the page: where they can be left, with the shape of what will
// be there, and how many. Let go, the file goes into it, and nothing waits for that.

import { moves } from '../../kit/hand'
import Sign from '../../signs/Sign'
import type { Thing } from '../../signs/signs'
import { useR } from './strings'

export interface Over { kind: Thing; n: number }
/** What the browser says of them before they are let go: how many, and of some the type. An IFC has none. */
export function overOf(d: DataTransfer | null): Over {
  const l = [...(d?.items ?? [])].filter((i) => i.kind === 'file'), all = (is: (t: string) => boolean): boolean => l.length > 0 && l.every((i) => is(i.type))
  return { n: Math.max(1, l.length), kind: all((t) => t.startsWith('image/')) ? 'photo' : all((t) => t === 'application/pdf') ? 'document' : 'delivery' }
}

export default function DropSign({ over, no }: { over: Over; /** Why it cannot be left here. */ no?: string }) {
  const r = useR()
  return (
    <div className="fixed inset-0 z-[60] p-3 sm:p-5 pointer-events-none bg-[color-mix(in_srgb,var(--bg)_90%,transparent)]" data-testid="round-drop">
      {/* A viewer inside a frame would take the file for itself. */}
      <style>{'iframe{pointer-events:none!important}'}</style>
      <div className={`h-full grid place-content-center justify-items-center gap-4 rounded-[12px] border-2 border-dashed ${no ? 'border-[var(--border-control)]' : 'border-[var(--accent)]'}`}>
        {!no && <div data-drop-shape className="relative w-[236px] h-[148px]">
          {over.n > 1 && <span aria-hidden className="absolute inset-0 translate-x-2 translate-y-2 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface-2)]" />}
          <div className="relative h-full grid place-items-center rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] text-[var(--text-dim)]"><Sign of={over.kind} size={24} />{over.n > 1 && <span className="absolute right-3 bottom-2 text-[13px] tabular-nums">{over.n}</span>}</div>
        </div>}
        <p role={no ? 'alert' : undefined} className={no ? 'max-w-[46ch] text-center text-[15px]' : 'text-[20px] font-semibold'}>{no || r('Drop the version')}</p>
      </div>
    </div>
  )
}

/** A picture of it: what was let go goes from the hand into the shape, and both go away. The files are already being read. */
export function goesIn(x: number, y: number): void {
  const shape = document.querySelector<HTMLElement>('[data-drop-shape]'), root = shape?.closest('[data-testid="round-drop"]')?.parentElement
  if (!shape || !root || !moves() || typeof shape.animate !== 'function') return
  const at = shape.getBoundingClientRect(), stays = shape.cloneNode(true) as HTMLElement, file = document.createElement('div')
  stays.setAttribute('aria-hidden', 'true'); stays.removeAttribute('data-drop-shape'); stays.style.cssText = `position:fixed;margin:0;z-index:60;pointer-events:none;left:${at.left}px;top:${at.top}px`
  file.style.cssText = `position:absolute;left:${at.width / 2 - 22}px;top:${at.height / 2 - 28}px;width:44px;height:56px;border-radius:6px;border:1px solid var(--border-control);background:var(--surface)`
  stays.append(file); root.append(stays)
  file.animate([{ transform: `translate(${x - at.left - at.width / 2}px, ${y - at.top - at.height / 2}px)`, opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.8 }, { transform: 'scale(.6)', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' })
  const a = stays.animate([{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 340, fill: 'forwards' }), end = (): void => stays.remove(); a.onfinish = end; a.oncancel = end; setTimeout(end, 700)
}
