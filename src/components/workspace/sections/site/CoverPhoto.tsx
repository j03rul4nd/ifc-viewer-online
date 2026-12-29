// To cover a face or a number plate, and the photo as it will go. What is covered
// is of the photo (lib/evidence/covered): it is asked once.

import { useState } from 'react'
import type { Cover } from '../../../../lib/evidence/share'
import { Dialog, Primary, Quiet, Skeleton } from '../../ui'
import Drawn from './Drawn'
import { useS } from './strings'
import Thumb, { usePicture } from './Thumb'

/** As it will go: what is covered is already painted. The photo fills its frame, and what is painted goes with it. */
export function Covered({ id, covers, turn = 0 }: { id: string; covers: readonly Cover[]; turn?: number }) {
  const url = usePicture(id, 'work', turn), [size, setSize] = useState<[number, number] | null>(null)
  if (!covers.length) return <Thumb id={id} alt="" turn={turn} />
  // Never bare while it loads, nor when it cannot be painted.
  if (!url) return <span className="block w-full h-full bg-[var(--surface-2)]" />
  if (!size) return <span className="block w-full h-full bg-[var(--surface-2)]"><img src={url} alt="" className="hidden" onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} /></span>
  const [w, h] = size
  // theme-allow-color: it is painted in the photo
  return <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" className="w-full h-full" aria-hidden><image href={url} width={w} height={h} />{covers.map((c, i) => <rect key={i} x={c.x0 * w} y={c.y0 * h} width={(c.x1 - c.x0) * w} height={(c.y1 - c.y0) * h} fill="#1b1b1b" />)}</svg>
}

export default function CoverPhoto({ id, covers, onCovers, onClose }: { id: string; covers: readonly Cover[]; onCovers: (l: Cover[]) => Promise<boolean>; onClose: () => void }) {
  const { t, many } = useS(), url = usePicture(id, 'work'), [shape, setShape] = useState(0), [failed, setFailed] = useState(false), put = (l: Cover[]): void => { setFailed(false); void onCovers(l).then((ok) => setFailed(!ok)) }
  return (
    <Dialog size="lg" title={t('Cover part of the photo')} onClose={onClose} footer={<>{covers.length > 0 && <Quiet onClick={() => put(covers.slice(0, -1))}>{t('Uncover the last one')}</Quiet>}<Primary onClick={onClose}>{t('Done')}</Primary></>}>
      {url === false ? <p className="text-[14px]">{t('This photo is not in this browser: only its words will go.')}</p> : !url ? <Skeleton rows={4} /> : <>
        <img src={url} alt="" className="hidden" onLoad={(e) => setShape(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} />
        {shape > 0 && <Drawn url={url} alt="" shape={shape} boxes={[...covers]} onBoxes={(f) => put(f([...covers]))} label={t('Photo to share. With the arrows you move the point; Space marks one corner and then the other; Backspace takes the last one away.')} />}
        <p className="mt-3 text-[14.5px]">{t('Drag over what must not be seen: a face, a number plate.')} <span className="text-[var(--text-dim)]">{t('It will be covered in everything that leaves this project. The photo you keep does not change.')}</span></p>
        <p role="status" className="mt-1 min-h-[20px] text-[14px]">{covers.length > 0 && many('{{n}} part covered/{{n}} parts covered', covers.length)}</p>
        <p role="alert" className="empty:hidden mt-1 text-[14px] text-[var(--danger)]">{failed ? t('It was not saved. Try again.') : ''}</p>
      </>}
    </Dialog>
  )
}
