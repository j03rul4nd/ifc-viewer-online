// The options inside the history of their discipline: each version of one being
// studied says in words that it does not count, and the ones put away are one
// line that opens, with who put them away and why.

import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Quiet } from '../../../ui'
import { shortDay } from '../../../dates'
import Cover from '../../../../covers/Cover'
import { wsLocale } from '../../../i18n'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { officialOf } from '../../../../../lib/workspace/projects/lines'
import { openWorkspace } from '../../MyChecklist'
import { PersonField, useLacks, usePerson } from '../../issues/shared'
import { studyAgain } from '../choosing'
import { many, useR } from '../strings'
import { roundPath } from '../view'
import { laneOf } from './lanes'
import { optionsPath } from './path'
import { useO } from './strings'
import Then, { Before } from './Then'
import { isChosen, versionState } from './undone'
import { endText, fromText, nameText } from './words'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export const lineClass = `w-full text-left flex items-start gap-3 min-h-[44px] py-2.5 rounded-[6px] hover:bg-[var(--surface-2)] -ml-2 pl-2 pr-2 ${ring}`
export const Arrow = ({ open }: { open: boolean }) => <ChevronDown aria-hidden size={16} className={`mt-1 shrink-0 text-[var(--text-faint)] motion-safe:transition-transform ${open ? 'rotate-180' : ''}`} />

/** One version of an option. `children`: what a version of the line has when it is open. */
export function OptionLine({ project: p, stream, d, nth, open, onOpen, children }: { project: Project; stream: string; d: Delivery; nth: number; open: boolean; onOpen: () => void; children: ReactNode }) {
  const r = useR(), o = useO(), l = laneOf(p, stream), who = l.line?.who?.trim()
  return <>
    <button type="button" data-cover-card data-testid="option-line" aria-expanded={open} onClick={onOpen} className={lineClass}>
      <Cover of={{ kind: 'version', project: p, delivery: d }} size="sm" className="mt-0.5" />
      <span className="flex-1 min-w-0">
        <span className="flex flex-wrap items-baseline gap-x-2.5"><span className="text-[14px] font-medium [overflow-wrap:anywhere]">{o('{{option}}, version {{n}}', { option: nameText(r, p, stream), n: nth })}</span><span className="text-[12.5px] text-[var(--text-dim)]">{shortDay(d.at)}</span></span>
        <span className="block mt-0.5 text-[13px] leading-[1.45] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[who, versionState(o, l, d), fromText(o, l)].filter(Boolean).join(' · ')}</span>
      </span>
      <Arrow open={open} />
    </button>
    {open && <div className="pb-3 pt-1" data-testid="history-open">
      {l.state === 'open' && <Quiet className="mb-3 !h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(optionsPath(p.id, officialOf(stream)))}>{o('Compare it and decide')}</Quiet>}
      {isChosen(l, d) && <div className="mb-2 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]"><p>{endText(o, l, p, r)}</p><Then end={l.line?.end} project={p} /></div>}
      <Before project={p} line={l.line} />
      {children}
    </div>}
  </>
}

/** "2 options put away", and under it who, why and the way back. */
export function AsideLine({ project: p, streams, open, onOpen }: { project: Project; streams: readonly string[]; open: boolean; onOpen: () => void }) {
  const r = useR(), o = useO(), [failed, setFailed] = useState(false), [me, setMe] = usePerson(), [asked, setAsked] = useState(''), { lacks, press } = useLacks(true, !me.trim())
  // Who takes a decision back is written with it: with no name there is nobody to ask later.
  const again = (s: string): void => { if (!me.trim() && asked !== s) { setAsked(s); return } press(() => void studyAgain(p.id, s, me.trim()).then((ok) => { setFailed(!ok); setAsked('') })) }
  return <>
    <button type="button" aria-expanded={open} data-testid="options-away" onClick={onOpen} className={`${lineClass} text-[13px]`}><span className="flex-1 min-w-0 pt-0.5">{many(o('{{n}} option put away/{{n}} options put away'), streams.length, wsLocale())}</span><Arrow open={open} /></button>
    {open && <ul className="pb-3 space-y-4 text-[13px]" data-testid="history-open">
      {failed && <li role="alert" className="text-[var(--danger)]">{o('It could not be saved. Nothing changed.')}</li>}
      {streams.map((s) => {
        const l = laneOf(p, s)
        return <li key={s} className="[overflow-wrap:anywhere]">
          <p className="text-[14px] font-medium">{nameText(r, p, s)}</p>
          <p className="text-[var(--text-dim)]">{[l.line?.who?.trim(), fromText(o, l)].filter(Boolean).join(' · ')}</p>
          <p className="mt-0.5">{endText(o, l, p, r)}</p>
          <Then end={l.line?.end} project={p} /><Before project={p} line={l.line} />
          {asked === s && <div className="mt-2 max-w-[360px]"><PersonField me={me} setMe={setMe} lacks={lacks[0]} /></div>}
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => again(s)}>{o('Study it again')}</Quiet>
            {[...l.versions].reverse().slice(0, 3).map((d) => <Quiet key={d.id} className="!h-[44px] sm:!h-[32px]" onClick={() => openWorkspace(roundPath(p.id, d.id))}>{o('Open {{label}}', { label: d.label })}</Quiet>)}
          </div>
        </li>
      })}
    </ul>}
  </>
}
