// A photo of that day, to look at. When somebody linked it to one of another day,
// or both are in the same place, one over the other with a slider.

import { useState } from 'react'
import { hasHour, saidOf, whenOf } from '../../../../lib/evidence/facts'
import type { Proof } from '../../../../lib/evidence/types'
import type { Pair } from '../../../../lib/workspace/memory/pairs'
import { wsLocale } from '../../i18n'
import { Dialog, Quiet } from '../../ui'
import { useS } from '../site/strings'
import { usePicture } from '../site/Thumb'
import { hourText, sourceText } from '../site/words'
import { useD } from './strings'
import { dateText } from './words'

const TAG = 'pointer-events-none absolute top-2 rounded-[7px] px-2 py-0.5 bg-[var(--surface)] text-[13px] font-medium tabular-nums'
const BOX = 'relative w-full h-[52dvh] rounded-[10px] overflow-hidden bg-[var(--surface-2)]', FIT = 'absolute inset-0 w-full h-full object-contain'

function Picture({ id, alt, style }: { id: string; alt: string; style?: React.CSSProperties }) {
  const { t } = useD(), url = usePicture(id, 'work')
  return url ? <img src={url} alt={alt} draggable={false} className={FIT} style={style} /> : url === false ? <span className={`${FIT} grid place-items-center px-6 text-center text-[13.5px] text-[var(--text-dim)]`} style={style}>{t('This picture is not in this browser.')}</span> : null
}

export default function PhotoLook({ p, floor, models, brought, pairs, onClose, onSite }: { p: Proof; floor: string; /** The versions that counted, in a sentence. */ models: string; brought: string; pairs: readonly Pair[]; onClose: () => void; onSite: () => void }) {
  const { t } = useD(), { t: site } = useS(), lang = wsLocale(), w = whenOf(p), day = w?.value.slice(0, 10) ?? '', note = saidOf(p, 'note')?.value
  const [over, setOver] = useState<string | null>(null), [at, setAt] = useState(50), pair = pairs.find((x) => x.p.id === over) ?? null
  // The older one is always on the left, whichever was opened.
  const [a, b] = pair ? (pair.day < day ? [pair, { p, day }] : [{ p, day }, pair]) : [], name = (d: string): string => dateText(d, lang)
  return (
    <Dialog size="xl" title={[name(day), w && hasHour(w.value) ? hourText(w.value, lang) : ''].filter(Boolean).join(', ')} onClose={onClose} footer={<Quiet onClick={onSite}>{t('Open it in Photos and plans')}</Quiet>}>
      {a && b ? <div data-testid="day-pair">
        <div className={BOX}>
          <Picture id={a.p.id} alt={t('Photo of {{day}}', { day: name(a.day) })} style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} />
          <Picture id={b.p.id} alt={t('Photo of {{day}}', { day: name(b.day) })} style={{ clipPath: `inset(0 0 0 ${at}%)` }} />
          <span aria-hidden className="absolute inset-y-0 w-[2px] -ml-px bg-[var(--accent)]" style={{ left: `${at}%` }} />
          <span className={`${TAG} left-2`}>{name(a.day)}</span><span className={`${TAG} right-2`}>{name(b.day)}</span>
        </div>
        <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label={t('From one day to the other')} aria-valuetext={t('{{n}} % of the older one', { n: at })} className="mt-2 w-full h-[44px] sm:h-[28px] accent-[var(--accent)]" />
        <p className="text-[13.5px] text-[var(--text-dim)]">{pair!.by === 'linked' ? t('Somebody linked these two photos. They are shown as they are, without stretching them.') : t('They were taken from nearly the same place, so they do not fit exactly. They are shown as they are.')}</p>
      </div> : <div className={BOX}><Picture id={p.id} alt={t('Photo of {{day}}', { day: name(day) })} /></div>}
      {pairs.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={t('The same place on another day')}>
        <span className="text-[13.5px]">{t('The same place on another day')}:</span>
        {pairs.map((x) => <button key={x.p.id} type="button" aria-pressed={over === x.p.id} onClick={() => setOver(over === x.p.id ? null : x.p.id)} className={`min-h-[44px] sm:min-h-[30px] px-3 rounded-full border text-[13px] ${over === x.p.id ? 'border-[var(--accent)] font-medium' : 'border-[var(--border-control)]'} focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]`}>{name(x.day)}</button>)}
      </div>}
      <div className="mt-3 space-y-1 text-[14px] [overflow-wrap:anywhere]">
        {note && <p>{note}</p>}
        <p className="text-[var(--text-dim)]">{[floor, brought, w ? sourceText(w, site, lang) : ''].filter(Boolean).join(' · ')}</p>
        {models && <p className="text-[var(--text-dim)]">{models}</p>}
      </div>
    </Dialog>
  )
}
