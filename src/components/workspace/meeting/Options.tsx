// Two or more solutions of the same thing, in the agenda: they are looked at and
// decided on their own page, and what came out is told here in its words.

import { Suspense } from 'react'
import { officialStreams, openOptions } from '../../../lib/workspace/projects/lines'
import { latestIn, type Project } from '../../../lib/workspace/projects/model'
import type { Studied } from '../../../lib/workspace/meeting/points'
import { openWorkspace } from '../sections/MyChecklist'
import { page } from '../page'
import { lanesOf, type Lane } from '../sections/round/options/lanes'
import { optionsPath } from '../sections/round/options/path'
import { useO, type Ot } from '../sections/round/options/strings'
import { cap, endText, fromText, letterText, stateText } from '../sections/round/options/words'
import { useR, type Rt } from '../sections/round/strings'
import { chainText } from '../sections/round/words'
import { Primary } from '../ui'
import { useM, type Mt } from './strings'

const Sides = page(() => import('../sections/round/options/Sides'), true)
/** More at once are not told apart from the back of a room: their names are, and the pictures are on their page. */
const MOST = 3
/** Of each discipline, whether something in it waits for a decision. */
export const studiedIn = (p: Project, o: Ot, r: Rt): Studied[] => officialStreams(p).filter((s) => openOptions(p, s).length > 0).map((stream) => { const discipline = chainText(r, p, { stream }); return { stream, title: discipline ? o('{{discipline}}: which one do we keep?', { discipline }) : o('Which one do we keep?') } })
/** What became of them, once nothing waits: the last decision, with what was put away in it. Null while there is something to decide. `mark`: which decision it is. */
export function endedIn(p: Project, stream: string, m: Mt, o: Ot, r: Rt): { text: string; mark: string } | null {
  if (openOptions(p, stream).length) return null
  const last = lanesOf(p, stream).filter((l) => l.line?.end).sort((a, b) => b.line!.end!.at.localeCompare(a.line!.end!.at)), l = last.find((x) => x.state === 'chosen' && x.line!.end!.at === last[0].line!.end!.at) ?? last[0]
  if (!l) return null
  const at = l.line!.end!.at, called = (x: Lane): string => `${letterText(r, x)}${x.line?.name ? ` «${x.line.name}»` : ''}`, away = last.filter((x) => x !== l && x.state === 'kept' && x.line!.end!.at === at)
  return { mark: `${l.stream}|${at}`, text: [`${called(l)}. ${endText(o, l, p, r)}`.replace(/»$/, '».'), l.state === 'chosen' && l.as && m('It is {{label}}.', { label: l.as.label }), away.length > 0 && m('Put away: {{list}}.', { list: away.map(called).join(', ') })].filter(Boolean).join(' ') }
}

export default function OptionTurn({ project: p, stream, none }: { project: Project; stream: string; /** Nothing waits any more, and nobody wrote what became of it. */ none: string }) {
  const m = useM(), o = useO(), r = useR(), current = latestIn(p, stream), open = new Set(openOptions(p, stream)), lanes = lanesOf(p, stream).filter((l) => open.has(l.stream))
  if (!lanes.length) return <p className="text-[20px] [overflow-wrap:anywhere]">{endedIn(p, stream, m, o, r)?.text ?? none}</p>
  const row = 'text-[18px] sm:text-[20px] leading-snug [overflow-wrap:anywhere]', dim = 'block text-[15px] text-[var(--text-dim)]'
  const said = (l: Lane | null): JSX.Element => (l ? <>{letterText(r, l)}{l.line?.name ? `: ${l.line.name}` : ''}<span className={dim}>{[l.line?.who, cap(stateText(o, l)), fromText(o, l)].filter(Boolean).join(' · ')}</span></> : <>{current?.label}<span className={dim}>{o('Current version')}</span></>)
  const list = <ul className="max-w-[640px] divide-y divide-[var(--border)] border-y border-[var(--border)]">{[...(current ? [null] : []), ...lanes].map((l) => <li key={l?.stream ?? ''} className={`py-3 ${row}`}>{said(l)}</li>)}</ul>
  return (
    <div data-testid="option-turn">
      {lanes.length > MOST ? list : <Suspense fallback={list}><Sides project={p} stream={stream} lanes={lanes}>{(l) => <div className={row}>{said(l)}</div>}</Sides></Suspense>}
      <Primary className="mt-6 !h-[48px] !text-[16px]" onClick={() => openWorkspace(optionsPath(p.id, stream))}>{m('Compare them and decide')}</Primary>
    </div>
  )
}
