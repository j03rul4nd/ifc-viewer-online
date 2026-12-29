// What was taken one day, in the side: itself, its day, the one of before and the
// one of after of its kind, and the same place another day.

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, ImageOff, Loader2 } from 'lucide-react'
import type { Day } from '../../../../lib/workspace/build/days'
import { sameSpot } from '../../../../lib/workspace/build/same-spot'
import type { Taken } from '../../../../lib/workspace/build/was-there'
import { Dialog, inputClass, Quiet } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { sitePath } from '../site/path'
import { usePicture } from '../site/Thumb'
import Curtain from './Curtain'
import { longDay, shortDay } from './say'
import ScanSaysLine, { type ScanAsk } from './ScanSaysLine'
import { useB } from './strings'
import { beforeText } from './ThereStrip'
import { kindName, type There } from './useThere'

interface Props { projectId: string; there: There; id: string; day: Day; /** The bar goes to its day: what is seen is never of after it. */ onOpen: (id: string, day: Day | null) => void; /** For a scan: what the plan of the works says of its day. */ scan?: ScanAsk }
export default function ThereSide({ projectId, there, id, day, onOpen, scan }: Props) {
  const w = useB(), { t, lang } = w, it = there.find(id), kind = it?.proof.kind, [big, setBig] = useState(false), [than, setThan] = useState<string | null>(null)
  const list = kind && kind !== 'document' ? there.of[kind].list : [], taken = it?.taken ?? null, i = taken ? list.findIndex((x) => x.p.id === id) : -1, prev = list[i - 1], next = i >= 0 ? list[i + 1] : undefined
  const spot = useMemo(() => (taken ? sameSpot(list, taken) : null), [list, taken]), other = list.find((x) => x.p.id === (than ?? spot?.p.id)) ?? null
  const url = usePicture(id, kind === 'video' ? 'original' : 'work'), was = usePicture(big && other ? other.p.id : id, 'work'), dim = 'text-[12px] text-[var(--text-dim)]', step = '!h-[44px] sm:!h-[34px] inline-flex items-center gap-1'
  if (!it) return <p className="px-4 py-3 text-[13px] text-[var(--text-dim)]">{t('It is not here any more.')}</p>
  const { proof } = it, name = (x: Taken): string => shortDay(x.day, lang), go = (x: Taken): void => { setThan(null); onOpen(x.p.id, x.day) }, picture = kind === 'photo' || kind === 'panorama'
  const none = <span className="grid place-items-center w-full h-full text-[var(--text-faint)]">{url === null ? <Loader2 aria-hidden size={16} className="animate-spin motion-reduce:animate-none" /> : <span className="grid justify-items-center gap-2 px-4 text-center text-[12px]"><ImageOff aria-hidden size={18} />{t('Its file is not in this browser.')}</span>}</span>
  return (
    <div data-testid="build-there-side" className="px-4 pb-3 text-[13px]">
      {kind !== 'scan' && <div className="w-full aspect-[4/3] rounded-[8px] overflow-hidden bg-[var(--surface-2)]">{!url ? none : kind === 'video' ? <video src={url} controls playsInline className="w-full h-full object-contain" /> : <button type="button" onClick={() => setBig(true)} aria-label={t('See it large')} title={t('See it large')} className="block w-full h-full cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]"><img src={url} alt={proof.name} className="w-full h-full object-contain" /></button>}</div>}
      <p className="mt-2 font-medium tabular-nums">{taken ? longDay(taken.day, lang) : t('It does not say its day.')}{taken && taken.at.length > 10 && <span className="font-normal text-[var(--text-dim)]"> · {taken.at.slice(11, 16)}</span>}</p>
      {taken && <p className={dim}>{beforeText(w, day - taken.day)}{taken.named && ` · ${t('Its name says the day.')}`}</p>}
      <p className={`mt-1 ${dim} [overflow-wrap:anywhere]`}>{proof.name}</p>
      {taken && list.length > 1 && <div className="mt-3 grid grid-cols-2 gap-2">
        <Quiet disabled={!prev} className={step} onClick={() => prev && go(prev)} aria-label={prev && t('The one before, of {{day}}', { day: name(prev) })}><ChevronLeft aria-hidden size={14} />{prev ? name(prev) : t('It is the first')}</Quiet>
        <Quiet disabled={!next} className={`${step} justify-end`} onClick={() => next && go(next)} aria-label={next && t('The next one, of {{day}}', { day: name(next) })}>{next ? name(next) : t('It is the last')}<ChevronRight aria-hidden size={14} /></Quiet>
      </div>}
      {spot && picture && <Quiet className="mt-2 w-full !h-auto min-h-[44px] sm:min-h-[34px] !whitespace-normal" onClick={() => { setThan(spot.p.id); setBig(true) }}>{t('Compare with the same place on {{day}}', { day: name(spot) })}</Quiet>}
      {kind === 'scan' && scan && taken && <ScanSaysLine key={id} ask={scan} proof={proof} day={taken.day} />}
      <button type="button" onClick={() => openWorkspace(`${sitePath(projectId)}?${kind === 'scan' ? '' : `photo=${encodeURIComponent(id)}`}`)} className="mt-2 min-h-[44px] sm:min-h-[28px] text-[13px] underline underline-offset-4 rounded-[6px] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{t('Open it in the photos of the site')}</button>
      {big && url && <Dialog title={kindName(w, kind as 'photo')} size="xl" onClose={() => { setBig(false); setThan(null) }}>
        <div className="w-full h-[min(68dvh,760px)] bg-[var(--surface-2)] rounded-[8px] overflow-hidden">{other && than && was ? <Curtain under={other.day <= taken!.day ? was : url} over={other.day <= taken!.day ? url : was} names={other.day <= taken!.day ? [name(other), name(taken!)] : [name(taken!), name(other)]} /> : <img src={url} alt={proof.name} className="w-full h-full object-contain" />}</div>
        {picture && taken && list.length > 1 && <label className="mt-3 block text-[13px] text-[var(--text-dim)]">{t('Compare with')}<select value={than ?? ''} onChange={(e) => setThan(e.target.value || null)} className={`${inputClass} mt-0.5 block !w-auto max-w-full`}><option value="">{t('With none')}</option>{list.filter((x) => x.p.id !== id).map((x) => <option key={x.p.id} value={x.p.id}>{name(x)} · {x.p.name}{x.p.id === spot?.p.id ? ` · ${t('the same place')}` : ''}</option>)}</select></label>}
        {than && than !== spot?.p.id && <p className="mt-2 text-[12px] text-[var(--text-dim)]">{t('Nothing says that these two are of the same place.')}</p>}
      </Dialog>}
    </div>
  )
}
