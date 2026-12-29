// The picture of a solution: all from the same place, and in each one what is
// different from the current version stands out. What an option takes away is
// seen in its own picture, where it was. Under it, what each colour is, with
// its sign, its word and its number: a colour alone says nothing to some.

import type { ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { wsLocale } from '../../../i18n'
import { fmtInt } from '../../../ui'
import Cover from '../../../../covers/Cover'
import { GROUP_ICON, kindColour } from '../../../../../lib/compare/revision-view'
import type { Marked } from '../../../../../lib/covers/recipes'
import type { About } from '../../../../../lib/covers/store'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { many, useR } from '../strings'
import { useRoundText } from '../useRoundText'
import { ring } from './Cell'
import { MARKS, marksIn, type Pieces } from './facts'
import { useO } from './strings'
import type { Got } from './useAgainst'

export interface PictureProps {
  project: Project
  d: Delivery
  /** The ones on the screen whose file is here; the first one is the current version. */
  all: Delivery[]
  /** Undefined while they are being compared, or when nothing is different. */
  marks?: Marked
  /** Null: it is the current version. */
  got: Got | null
  pieces: Pieces | null
  /** Opens what is different, with its 3D. */
  onOpen?: () => void
  name: string
}
const Line = ({ children }: { children: ReactNode }) => <p className="mt-1.5 text-[12.5px] leading-[1.4] text-[var(--text-dim)]">{children}</p>

export default function Picture({ project, d, all, marks, got, pieces, onOpen, name }: PictureProps) {
  const o = useO(), r = useR(), { t } = useRoundText(), lang = wsLocale(), round = got?.is === 'done' ? got.round : null, n = pieces?.known ? pieces.n + pieces.data : 0, some = n + (pieces?.known ? pieces.rest : 0)
  const word = (k: string): string => (t as unknown as (key: string) => string)(`rc.kind.${k}`)
  const below = (about: About): ReactNode => {
    if (!round || !n || !marks) return null
    if (about.mostly) return <Line>{o('What changes fills most of the picture: it is shown in its own colours.')}</Line>
    const counts = marksIn(round) ?? about.marks ?? {}, shown = MARKS.filter((m) => counts[m]), data = pieces?.known ? pieces.data : 0, lost = n - data - MARKS.reduce((k, m) => k + (about.marks?.[m] ?? 0), 0)
    return <>
      {shown.length > 0 && <ul data-testid="legend" className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-[13px]"><li className="text-[var(--text-dim)]">{o('Against {{label}}:', { label: all[0].label })}</li>{shown.map((m) => <li key={m} className="inline-flex items-center gap-1.5"><span aria-hidden className="grid place-items-center shrink-0 w-[18px] h-[18px] rounded-[5px] text-[12px] leading-none text-[var(--accent-contrast)]" style={{ background: kindColour(m) }}>{GROUP_ICON[m]}</span>{word(m)} <span className="tabular-nums font-semibold">{fmtInt(counts[m]!)}</span></li>)}</ul>}
      {(data > 0 || lost > 0) && <Line>{[data > 0 && many(o('{{n}} only changes its data: it looks the same./{{n}} only change their data: they look the same.'), data, lang), lost > 0 && many(o('{{n}} cannot be seen in the picture./{{n}} cannot be seen in the picture.'), lost, lang)].filter(Boolean).join(' ')}</Line>}
    </>
  }
  const own = <Cover of={{ kind: 'version', project, delivery: d }} size="md" asked />, together = all.length > 1 && all.some((x) => x.id === d.id)
  const picture = !together ? own : <Cover of={{ kind: 'side', project, delivery: d, all, ...(marks ? { marks } : {}) }} size="md" asked below={below}
    otherwise={<>{own}<Line>{o('This picture is not from the same place as the others.')}</Line></>} />
  if (!onOpen || !some) return <div data-cover-card>{picture}</div>
  return (
    <div data-cover-card className="group/open relative [container-type:inline-size]">
      {picture}
      {/* Over the picture and only over it: what each colour is can be read and copied. */}
      <button type="button" onClick={onOpen} aria-label={o('See in 3D what is different in {{option}}', { option: name })} className={`absolute inset-x-0 top-0 aspect-[8/5] rounded-[8px] ${ring}`}>
        <span aria-hidden className="absolute right-2 bottom-2 inline-flex items-center gap-1 h-[28px] px-1.5 [@container(min-width:300px)]:px-2.5 rounded-[7px] text-[12.5px] font-medium bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] group-hover/open:border-[var(--border-strong)]"><span className="hidden [@container(min-width:300px)]:inline">{r('See in 3D')}</span><ArrowUpRight size={14} /></span>
      </button>
    </div>
  )
}
