// The plan to give away: a page with its scale, or the same page as a picture.

import { useEffect, useRef, useState } from 'react'
import type { Page } from '../../../../lib/evidence/page'
import { shareOrDownload } from '../../../../lib/share-file'
import { Primary, Quiet } from '../../ui'
import type { Printed } from './print'
import { useS } from './strings'

const size = '!h-[44px] sm:!h-[34px]'

export default function PrintPlan({ name, make, onClose }: { /** Of the file, without its ending. */ name: string; make: (paper: Page['name']) => Promise<Printed>; onClose: () => void }) {
  const { t, many } = useS(), [paper, setPaper] = useState<Page['name']>('A4'), [busy, setBusy] = useState(false), [said, setSaid] = useState(''), [failed, setFailed] = useState(false), box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.querySelector<HTMLElement>('input:checked')?.focus() }, [])
  const out = async (as: 'pdf' | 'png'): Promise<void> => {
    setBusy(true); setSaid(''); setFailed(false)
    try {
      const { canvas, page, missing } = await make(paper), picture = await new Promise<Blob | null>((r) => canvas.toBlob(r, as === 'pdf' ? 'image/jpeg' : 'image/png', 0.92))
      if (!picture) throw new Error('no picture')
      const { pdfOf } = await import('../../../../lib/evidence/page'), file = as === 'pdf' ? pdfOf(new Uint8Array(await picture.arrayBuffer()), { w: canvas.width, h: canvas.height }, page, name) : picture
      const how = await shareOrDownload(file, `${name.replace(/[\\/:*?"<>|]+/g, '-')}.${as}`)
      if (how !== 'cancelled') setSaid([t('Done, at 1:{{n}}.', { n: page.scale }), ...(missing ? [many('{{n}} piece of the ground did not come, and its place is blank./{{n}} pieces of the ground did not come, and their place is blank.', missing)] : [])].join(' '))
    } catch { setFailed(true) }
    setBusy(false)
  }
  return (
    <div ref={box} data-testid="site-print" role="group" aria-label={t('Share the plan')} className="mt-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <p className="text-[13.5px] leading-snug">{t('What you see now on the plan, with its scale, its north and the date.')}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <fieldset className="flex items-center gap-3 mr-2"><legend className="sr-only">{t('Paper')}</legend>{(['A4', 'A3'] as const).map((p) => <label key={p} className="flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] text-[14px] cursor-pointer"><input type="radio" name="site-paper" checked={paper === p} onChange={() => setPaper(p)} className="accent-[var(--accent)]" />{p}</label>)}</fieldset>
        <Primary className={size} disabled={busy} onClick={() => void out('pdf')}>{busy ? t('Making it…') : 'PDF'}</Primary>
        <Quiet className={size} disabled={busy} onClick={() => void out('png')}>{t('Picture')}</Quiet>
        <Quiet className={size} onClick={onClose}>{t('Close')}</Quiet>
      </div>
      <p role="status" className="empty:hidden mt-2 text-[13.5px]">{said}</p>
      {failed && <p role="alert" className="mt-2 text-[13.5px] text-[var(--danger)]">{t('The page could not be made. Try again.')}</p>}
    </div>
  )
}
