// The same three things, pressed in two photos: with them one goes over the
// other. With three there is nothing to check them with, and it is said.

import { useMemo, useState } from 'react'
import { byThree, type Uv } from '../../../../../lib/evidence/same-place/over'
import type { OverSaid } from '../../../../../lib/evidence/same-place/said'
import type { Stood } from '../../../../../lib/evidence/same-place/viewpoints'
import { Primary, Quiet } from '../../../ui'
import { Photo } from '../OverModel'
import { usePicture } from '../Thumb'
import { useP } from './strings'

const NONE = {}
function Side({ id, name, pins, onChange, onShape, shape }: { id: string; name: string; pins: Uv[]; onChange: (l: Uv[]) => void; shape: number; onShape: (n: number) => void }) {
  const url = usePicture(id, 'work')
  return (
    <figure className="min-w-0" data-testid="place-press">
      <div className="h-[30dvh] lg:h-[calc(100dvh-420px)] min-h-[200px] w-full rounded-[12px] bg-[var(--surface-2)] grid place-items-center overflow-hidden" style={{ containerType: 'size' }}>
        {url && <><img src={url} alt="" hidden onLoad={(e) => onShape(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight))} /><Photo url={url} name={name} shape={shape} pins={pins} half={NONE} bad={null} onPut={(u, v) => { if (pins.length < 3) onChange([...pins, { u, v }]) }} onMove={(i, u, v) => onChange(pins.map((p, n) => (n === i ? { u, v } : p)))} onLast={() => onChange(pins.slice(0, -1))} /></>}
      </div>
      <figcaption className="mt-1 text-[13px] text-[var(--text-dim)]">{name}</figcaption>
    </figure>
  )
}

export default function Three({ a, b, name, had, onKeep, onOff, onLeave }: { a: Stood; b: Stood; name: (s: Stood) => string; had: boolean; onKeep: (v: OverSaid) => Promise<boolean>; onOff: () => void; onLeave: () => void }) {
  const { t } = useP(), [pa, setA] = useState<Uv[]>([]), [pb, setB] = useState<Uv[]>([]), [sa, setSa] = useState(4 / 3), [sb, setSb] = useState(4 / 3), [busy, setBusy] = useState(false), full = pa.length === 3 && pb.length === 3
  const m = useMemo(() => (full ? byThree({ a: pa, b: pb }, sa, sb) : null), [full, pa, pb, sa, sb]), n = Math.min(pa.length, pb.length) + 1
  const say = full ? (m ? t('Ready. Look at it with the curtain after keeping it.') : t('With these three it does not come out: they are in a line, or not in the same order. Move them apart.')) : pa.length > pb.length ? t('Now the same thing, number {{n}}, in the other photo.', { n }) : pb.length > pa.length ? t('Now the same thing, number {{n}}, in the first photo.', { n }) : t('Press something that has not moved, number {{n}} of 3: a corner of a wall, a window.', { n })
  return (
    <div data-testid="place-three">
      <p role="status" className="mb-2 text-[13px]" data-testid="place-three-said">{say}</p>
      <div className="grid gap-3 lg:grid-cols-2"><Side id={a.id} name={name(a)} pins={pa} onChange={setA} shape={sa} onShape={setSa} /><Side id={b.id} name={name(b)} pins={pb} onChange={setB} shape={sb} onShape={setSb} /></div>
      <div className="mt-2 flex flex-wrap gap-2"><Primary disabled={!m || busy} onClick={() => { setBusy(true); void onKeep({ a: pa, b: pb, of: [a.id, b.id], shapes: [sa, sb] }).then((ok) => { if (!ok) setBusy(false) }) }}>{t('Keep the three points')}</Primary><Quiet onClick={onLeave}>{t('Leave it')}</Quiet>{had && <Quiet onClick={onOff}>{t('Take off the ones there were')}</Quiet>}</div>
    </div>
  )
}
