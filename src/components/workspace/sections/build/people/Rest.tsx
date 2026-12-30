// When nothing is pressed: what is in the way of what begins soon, and what a new
// version of the plan has moved. A sentence for each one, and the nearest first.

import { useState } from 'react'
import type { Entry } from '../../../../../lib/workspace/work/work-all'
import { issueIn } from '../../../../../lib/workspace/work/work-all'
import type { InTheWay } from '../../../../../lib/workspace/build-people/way'
import type { All } from '../../all-work/data'
import { shortName } from '../../round/review/say'
import { Quiet } from '../../../ui'
import { link, ring } from './Rows'
import { dayText, useP, type P } from './strings'

/** "“Column 1” and 2 more". */
export const piecesText = (p: P, w: InTheWay): string => { const name = shortName(w.pieces[0].name) || p.t('A piece'); return w.pieces.length > 1 ? p.many('{{name}} and {{n}} more/{{name}} and {{n}} more', w.pieces.length - 1, { name }) : name }
export function openText(p: P, w: InTheWay, by: ReadonlyMap<string, Entry>): string {
  const l = w.open.flatMap((k) => by.get(k) ?? []), n = l.filter((e) => issueIn(e)).length, q = l.filter((e) => e.kind === 'question').length, r = l.length - n - q
  return [n && p.many('{{n}} open issue/{{n}} open issues', n), q && p.many('{{n}} thing to find out/{{n}} things to find out', q), r && p.many('{{n}} review waiting/{{n}} reviews waiting', r)].filter(Boolean).join(', ')
}
export const whenText = (p: P, w: InTheWay): string => (w.in === 0 ? (w.pieces.length > 1 ? p.t('begin that day') : p.t('begins that day')) : w.pieces.length > 1 ? p.many('begin in {{n}} day/begin in {{n}} days', w.in) : p.many('begins in {{n}} day/begins in {{n}} days', w.in))

const FEW = 5
export default function Rest({ way, moved, all, day, onOpen, onMoved }: { way: readonly InTheWay[]; moved: number; all: All; day: string; onOpen: (w: InTheWay) => void; onMoved: () => void }) {
  const p = useP(), { t, many, lang } = p, [every, setEvery] = useState(false), l = every ? way : way.slice(0, FEW)
  return (
    <div data-testid="in-the-way" className="pt-3 pb-2">
      <h2 className="px-4 pb-1 text-[15px] leading-snug font-semibold">{way.length ? t('In the way') : t('Nothing is in the way')}</h2>
      <p className="px-4 pb-1 text-[12px] text-[var(--text-dim)]">{t('Of what begins in the 14 days from {{day}}', { day: dayText(day, lang) })}</p>
      {l.length > 0 && <ul className="k-rows">{l.map((w) => { const who = w.who.map(all.name).join(', '); return <li key={`${w.day}${w.open.join()}`}><button type="button" onClick={() => onOpen(w)} className={`k-row w-full min-h-[44px] px-4 py-2 text-left text-[13px] hover:bg-[var(--point,var(--surface-2))] ${ring} focus-visible:-outline-offset-2`}>
        <span className="font-medium [overflow-wrap:anywhere]">{piecesText(p, w)}</span> {whenText(p, w)}
        <span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[openText(p, w, all.by), who || t('Nobody has it')].join(' · ')}</span>
      </button></li> })}</ul>}
      {way.length > l.length && <div className="px-4 pt-1"><Quiet onClick={() => setEvery(true)}>{t('See all {{n}}', { n: way.length })}</Quiet></div>}
      {moved > 0 && <div className="px-4 pt-2"><button type="button" onClick={onMoved} className={link}>{many('The plan has moved {{n}} thing that was on it/The plan has moved {{n}} things that were on it', moved)}</button></div>}
    </div>
  )
}
