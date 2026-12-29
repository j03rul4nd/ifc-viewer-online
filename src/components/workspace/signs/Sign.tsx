// The sign of a kind of thing, of a piece or of a state. It never stands for a
// word: whoever uses it writes the word beside it, or gives `label`.

import { useEffect, useLayoutEffect, useRef, type Ref } from 'react'
import { becomes, leaves, play, wasOf } from './alive'
import { isOurs, ofClass, SIGNS, type Piece, type State, type Thing } from './signs'
import { PIECES, STATES, type Drawing } from './draw'

type What = { of: Thing; piece?: undefined; state?: undefined } | { piece: Piece; of?: undefined; state?: undefined } | { state: State; of?: undefined; piece?: undefined }
export type SignProps = What & { size?: 16 | 20 | 24; className?: string; /** Only where there is no word beside it. */ label?: string
  /** Of a state: whose it is, so that it is the same one when its line changes group. */ whose?: string
  /** What it is of is being chosen here: the new one makes its gesture (docs/ALIVE.md). */ chosen?: boolean }
const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect

/** What it was before, and how it becomes what it is. */
function useAlive({ of, state, whose, chosen }: { of?: Thing; state?: State; whose?: string; chosen?: boolean }): Ref<SVGSVGElement> {
  const svg = useRef<SVGSVGElement>(null), was = useRef<{ of?: Thing; state?: State } | null>(null)
  useIso(() => {
    const old = was.current ?? (whose && state ? { state: wasOf(whose) } : {}); was.current = { of, state }
    if (!svg.current) return
    if (state && old.state && old.state !== state) becomes(svg.current, old.state, state)
    else if (chosen && of && old.of !== of) play(svg.current)
  }, [of, state]) // eslint-disable-line react-hooks/exhaustive-deps
  useIso(() => () => { if (whose && was.current?.state) leaves(whose, was.current.state) }, [whose])
  return svg
}

export default function Sign({ size = 16, className = '', label, whose, chosen, ...w }: SignProps) {
  const ref = useAlive({ of: w.of, state: w.state, whose, chosen })
  const s = w.of ? SIGNS[w.of] : w.piece ? PIECES[w.piece] : STATES[w.state!], look = `shrink-0 ${className}`
  // The same weight of line at every size: 1.4 px in a row, 1.5 in a title.
  const line = ((size === 16 ? 1.4 : 1.5) * 24) / size, says = label ? { role: 'img', 'aria-label': label } as const : { 'aria-hidden': true } as const
  if (!isOurs(s)) { const I = s; return <I ref={ref} data-sign={w.of} size={size} strokeWidth={line} className={look} {...says} /> }
  return <Drawn svg={ref} name={w.of ?? w.piece ?? w.state!} d={s} size={size} line={line} className={look} says={says} />
}

/** The sign of an IFC class in a list. A class without one keeps its place empty, so that the words stay in line. */
export function PieceSign({ c, size = 20, className = 'text-[var(--text-dim)]' }: { c: string; size?: 16 | 20; className?: string }) {
  const p = ofClass(c)
  return p ? <Sign piece={p} size={size} className={className} /> : <span aria-hidden className="shrink-0 inline-block" style={{ width: size }} />
}

function Drawn({ svg, name, d: [lines, filled], size, line, className, says }: { svg: Ref<SVGSVGElement>; name: string; d: Drawing; size: number; line: number; className: string; says: object }) {
  return (
    <svg ref={svg} data-sign={name} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" className={className} {...says}>
      {filled && <path d={filled} fill="currentColor" stroke="none" />}
      <path d={lines} />
    </svg>
  )
}
