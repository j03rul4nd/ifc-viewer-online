// A text read at a width that is comfortable, with the letters of old files as
// they were. Of a Word file, only its words: how it is laid out is not known here.

import { useEffect, useMemo, useRef, useState } from 'react'
import { fileKept } from '../attach/open'
import type { Proof } from '../../../lib/evidence/types'
import { paragraphsOf, shapeOf, type NoFace } from '../../../lib/workspace/papers/face'
import { textOf } from '../../../lib/workspace/tables/read-csv'
import { fmtInt, Quiet, Skeleton } from '../ui'
import { whyText } from './Face'
import { cut, placesIn, type ViewProps } from './find'
import { useY } from './strings'

/** So many lines at once: the rest, when they are asked for. */
const STEP = 3000
interface Line { text: string; title?: boolean }

export default function WordsView({ p, name, find, at, onHits }: ViewProps & { p: Proof }) {
  const y = useY(), word = shapeOf(name) === 'word', mono = /\.(json|xml|log|ini)$/i.test(name), [lines, setLines] = useState<Line[] | NoFace | null>(null), [n, setN] = useState(STEP), box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let on = true; setLines(null); setN(STEP)
    void fileKept(p).then(async (b): Promise<Line[] | NoFace> => (!b ? 'gone' : word ? paragraphsOf(b) : textOf(new Uint8Array(await b.arrayBuffer())).replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).map((text) => ({ text })))).catch((): NoFace => 'broken').then((l) => { if (on) setLines(l) })
    return () => { on = false }
  }, [p, word])
  const l = Array.isArray(lines) ? lines : null, hits = useMemo(() => (l && find.trim() ? l.flatMap((x, i) => placesIn(x.text, find).map((_, k) => [i, k] as const)) : []), [l, find]), here = hits[at]
  useEffect(() => { onHits({ n: hits.length }) }, [hits, onHits])
  useEffect(() => { if (here && here[0] >= n) setN(here[0] + STEP); else if (here) box.current?.querySelector('[data-on-hit]')?.scrollIntoView({ block: 'center' }) }, [here, n])
  if (typeof lines === 'string') return <p role="alert" className="grid h-full place-items-center p-6 text-center text-[13px]">{whyText(y, lines)}</p>
  if (!l) return <div className="p-6"><Skeleton rows={8} /></div>
  return (
    <div ref={box} data-testid="words-view" data-own-keys tabIndex={0} className="h-full overflow-y-auto px-3 py-4 sm:px-6 focus-visible:outline-none">
      <div className={`pp-sheet mx-auto max-w-[760px] rounded-[6px] px-5 py-6 sm:px-10 sm:py-9 text-[15px] leading-[24px] [overflow-wrap:anywhere] select-text ${mono ? 'font-mono !text-[13px] !leading-[20px]' : ''}`}>
        {word && <p className="pp-ink-2 mb-5 text-[13px] leading-[18px]">{y('Only its words are shown here. Its tables, its pictures and how it is laid out are seen in Word: download it.')}</p>}
        {l.slice(0, n).map((x, i) => { let k = -1; const parts = find.trim() ? cut(x.text, find) : null; return (
          <p key={i} className={word ? (x.title ? 'mt-5 mb-2 text-[15px] font-semibold first:mt-0' : 'mb-3') : 'whitespace-pre-wrap min-h-[1lh]'}>{parts ? parts.map((q, j) => { if (!q.hit) return q.t; k++; const on = here?.[0] === i && here[1] === k; return <mark key={j} data-on-hit={on || undefined} className={`text-inherit ${on ? 'pp-hit-on' : 'pp-hit'}`}>{q.t}</mark> }) : x.text}</p>) })}
        {l.length > n && <div className="mt-4"><Quiet onClick={() => setN(n + STEP)}>{y('Go on reading: {{n}} lines more', { n: fmtInt(l.length - n) })}</Quiet></div>}
      </div>
    </div>
  )
}
