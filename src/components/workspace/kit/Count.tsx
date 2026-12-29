// A figure that changes in front of somebody turns over, digit by digit, and only
// the digits that change. By one or by a few: what a filter leaves is another
// figure, and it is only said. The text of the page is always the new one.

import { useLayoutEffect, useRef } from 'react'
import { fmtInt } from '../ui'
import { moves } from './hand'

const MS = 160, FEW = 3
/** Digit by digit from the right: what each place had, and what it has. */
export function places(from: string, to: string): Array<[string, string]> { const n = Math.max(from.length, to.length), a = from.padStart(n), b = to.padStart(n); return Array.from({ length: n }, (_, i) => [a[i], b[i]]) }

function turnOver(box: HTMLElement, text: HTMLElement, from: string, to: string, up: boolean): () => void {
  const over = document.createElement('span'), off = document.createElement('span')
  over.setAttribute('aria-hidden', 'true'); over.style.cssText = 'position:absolute;top:0;right:0;white-space:pre;pointer-events:none'
  const go: Animation[] = [text.animate([{ visibility: 'hidden' }, { visibility: 'hidden' }], { duration: MS })]
  for (const [a, b] of places(from, to)) {
    if (a === b) { over.append(b); continue }
    const at = off.cloneNode() as HTMLElement; at.style.cssText = 'position:relative;display:inline-block;overflow:clip;vertical-align:top'
    const [was, now] = [a, b].map((t) => { const s = document.createElement('span'); s.textContent = t; s.style.display = 'inline-block'; return s }); was.style.cssText += ';position:absolute;left:0;top:0'
    at.append(was, now); over.append(at); const far = up ? 100 : -100, how = { duration: MS, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' } as const
    go.push(was.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-far}%)`, opacity: 0 }], how), now.animate([{ transform: `translateY(${far}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], how))
  }
  box.append(over)
  const end = (): void => { over.remove(); for (const x of go) x.cancel() }
  go[0].onfinish = end; return end
}

export default function Count({ n }: { n: number }) {
  const box = useRef<HTMLSpanElement>(null), was = useRef(n), stop = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    const old = was.current; was.current = n; stop.current?.(); stop.current = null
    const text = box.current?.firstElementChild as HTMLElement | undefined
    if (old === n || Math.abs(old - n) > FEW || !text || typeof text.animate !== 'function' || !moves()) return
    stop.current = turnOver(box.current!, text, fmtInt(old), fmtInt(n), n > old)
  }, [n])
  return <span ref={box} className="relative inline-block tabular-nums"><span>{fmtInt(n)}</span></span>
}
