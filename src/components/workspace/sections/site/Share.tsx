// A photo to give away: without its place nor the data of the phone, and with
// what must not be seen painted over. The one that is kept here does not change.

import { useState } from 'react'
import { useCovers } from '../../../../lib/evidence/covered'
import { copyToGive } from '../../../../lib/evidence/share'
import { fileOf } from '../../../../lib/evidence/store'
import type { Proof } from '../../../../lib/evidence/types'
import { shareOrDownload } from '../../../../lib/share-file'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { Primary, Quiet } from '../../ui'
import Drawn from './Drawn'
import { useS } from './strings'

export default function Share({ p, url, shape, onClose }: { p: Proof; url: string; /** Width by height, as it is seen. */ shape: number; onClose: () => void }) {
  const { t } = useS(), cov = useCovers(p.projectId), covers = cov.of(p.id), put = (l: typeof covers): void => { setFailed(false); void cov.put(p.id, loadPerson(), l).then((ok) => { if (!ok) setFailed(true) }) }, [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), base = p.name.replace(/\.[^.]*$/, '')
  const out = async (make: () => Promise<Blob | null>, name: string): Promise<void> => { setBusy(true); setFailed(false); const b = await make(); if (b) await shareOrDownload(b, name); setBusy(false); setFailed(!b) }
  return (
    <div data-testid="site-share" className="mb-5">
      <Drawn url={url} alt={p.name} shape={shape} boxes={covers} onBoxes={(f) => put(f([...covers]))} label={t('Photo to share. With the arrows you move the point; Space marks one corner and then the other; Backspace takes the last one away.')} />
      <p className="mt-3 text-[15px] font-medium">{t('Drag over what must not be seen: a face, a number plate.')}<span className="hidden lg:block mt-0.5 text-[13.5px] font-normal text-[var(--text-dim)]">{t('With the keyboard: the arrows move the point and Space marks each corner.')}</span></p>
      <p className="mt-0.5 text-[14px] text-[var(--text-dim)]">{t('The copy goes without the place and without the data of the phone.')} {t('It will be covered in everything that leaves this project. The photo you keep does not change.')}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Primary className="!h-[44px] sm:!h-[38px]" disabled={busy} onClick={() => void out(async () => { const b = await fileOf(p.id, 'work'); return b && copyToGive(b, covers) }, `${base} (${t('copy')}).jpg`)}>{t('Get the copy')}</Primary>
        {covers.length > 0 && <Quiet className="!h-[44px] sm:!h-[38px]" onClick={() => put(covers.slice(0, -1))}>{t('Uncover the last one')}</Quiet>}
        <Quiet className="!h-[44px] sm:!h-[38px]" onClick={onClose}>{t('Leave it')}</Quiet>
        {p.kept.original && !covers.length && <button type="button" disabled={busy} onClick={() => void out(() => fileOf(p.id, 'original'), p.name)} className="min-h-[44px] sm:min-h-[28px] px-1 text-[13.5px] text-[var(--text-dim)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('The original, with all its data')}</button>}
      </div>
      <p role="status" className="empty:hidden mt-2 text-[14px] text-[var(--danger)]">{failed ? t('The copy could not be made. Try again.') : ''}</p>
    </div>
  )
}
