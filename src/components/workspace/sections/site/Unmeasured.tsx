// A drawing of a level when nobody knows how long anything in it is. It is
// looked at, and that is all: a photo put on it would need metres that nobody
// has said. Its length can be said any day, and then it is laid like the others.

import { useEffect, useMemo, useState } from 'react'
import { paperOf, type NoPaper, type Paper } from '../../../../lib/evidence/paper'
import type { Plan } from '../../../../lib/evidence/plan'
import type { Over } from '../../../../lib/evidence/types'
import { inputClass, Primary, Quiet, Skeleton } from '../../ui'
import { noPaperText } from './Lay'
import PlanView, { type Sheet } from './PlanView'
import { useS } from './strings'

/** Widths of the sheet in the units of the plan: only to be able to look from near. */
const WIDE = 100, NOBODY: ReadonlySet<string> = new Set(), nothing = (): void => undefined, tap = '!h-[44px] sm:!h-[36px]'

export default function Unmeasured({ list, onLong, onPage, onDrop }: { list: readonly Over[]; onLong: (o: Over) => void; onPage: (o: Over, page: number) => void; onDrop: (o: Over) => void }) {
  const { t } = useS(), [at, setAt] = useState(''), o = list.find((x) => x.id === at) ?? list[0], [got, set] = useState<{ of: string; paper: Paper | NoPaper } | null>(null), key = `${o.proof}|${o.page}`
  useEffect(() => { let on = true; void paperOf(o.proof, o.name, o.page).then((paper) => { if (on) set({ of: key, paper }) }); return () => { on = false } }, [key, o.proof, o.name, o.page])
  const paper = got?.of === key ? got.paper : null, good = paper && typeof paper === 'object' ? paper : null
  const drawn = useMemo((): { plan: Plan; sheets: Sheet[] } | null => {
    if (!good) return null
    const h = -WIDE * good.tall
    return { plan: { v: 1, storey: { key: '', name: '', z: 0 }, cut: null, origin: [0, 0], lines: Float32Array.of(0, 0, WIDE, 0, WIDE, 0, WIDE, h, WIDE, h, 0, h, 0, h, 0, 0), of: new Uint16Array(4), elements: [{ g: '', n: '', c: '' }] }, sheets: [{ id: 'itself', url: good.url, ink: good.ink, tall: good.tall, lines: good.lines, placement: { scale: WIDE, rotation: 0, x: 0, y: 0 }, opacity: 1 }] }
  }, [good])
  return (
    <div data-testid="site-unmeasured">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-[14px]">{list.length > 1 ? <select aria-label={t('Drawing')} value={o.id} onChange={(e) => setAt(e.target.value)} className={`${inputClass} !w-auto max-w-[260px]`}>{list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select> : <span className="font-medium min-w-0 [overflow-wrap:anywhere]">{o.name}</span>}
        {good && good.pages > 1 && <label className="inline-flex items-center gap-2">{t('Page')}<select value={o.page} onChange={(e) => onPage(o, Number(e.target.value))} className={`${inputClass} !w-auto`}>{Array.from({ length: good.pages }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>}</div>
      {drawn ? <PlanView key={key} bare plan={drawn.plan} sheets={drawn.sheets} marks={[]} chosen={null} wall={null} lit={NOBODY} onPhoto={nothing} onSpot={nothing} onWall={nothing} placing={false} onPlace={nothing} /* theme-allow-color: a drawing is ink on white paper, in both themes */ className="!bg-white h-[36dvh] lg:h-[46dvh]" /> : paper ? <p role="alert" className="text-[14px]">{noPaperText(t, paper as NoPaper)}</p> : <Skeleton rows={5} />}
      <p className="mt-3 max-w-[64ch] text-[14px] leading-relaxed">{t('Nobody has said how long anything in this drawing is, so nothing is measured on it and photos cannot be put on it yet. They keep their level and their notes, and go in the report.')}</p>
      <div className="mt-3 flex flex-wrap gap-2"><Primary className={tap} onClick={() => onLong(o)}>{t('Say a length')}</Primary><Quiet className={tap} onClick={() => onDrop(o)}>{t('Take {{name}} away', { name: o.name })}</Quiet></div>
    </div>
  )
}
