// What the photos take in this browser, and how to leave room: the originals go,
// never the data nor what was said. It cannot be undone, so it says so before.

import { useState } from 'react'
import { fmtBytes } from '../../../../lib/workspace/cde/model'
import { dropOriginals, spareOf } from '../../../../lib/evidence/store'
import type { Proof } from '../../../../lib/evidence/types'
import { wsLocale } from '../../i18n'
import { Quiet } from '../../ui'
import { useS } from './strings'

/** Under this nobody needs the room. */
const WORTH_BYTES = 20 * 1024 * 1024

export default function Room({ projectId, proofs, onFailed }: { projectId: string; proofs: readonly Proof[]; onFailed: () => void }) {
  const { t, many } = useS(), lang = wsLocale(), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), spare = spareOf(proofs), size = fmtBytes(spare.bytes, lang)
  if (spare.bytes < WORTH_BYTES) return null
  return (
    <section data-testid="site-room" className="mt-2 pt-4 border-t border-[var(--border)] text-[14px]">
      {!sure ? <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[var(--text-dim)]">{t('The originals take {{size}} in this browser', { size })}</p><Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => setSure(true)}>{t('Leave room')}</Quiet></div>
        : <div role="group" aria-label={t('Leave room')}>
          <p className="max-w-[58ch] leading-relaxed">{many('The original of {{n}} photo goes away, and it cannot be undone here: to have it again, drop it again. The copy to look at, its data and what was said of it stay./The originals of {{n}} photos go away, and it cannot be undone here: to have them again, drop them again. The copies to look at, their data and what was said of them stay.', spare.n)}</p>
          <div className="mt-3 flex flex-wrap gap-2"><Quiet className="!h-[44px] sm:!h-[34px]" disabled={busy} onClick={() => { setBusy(true); void dropOriginals(projectId).then((ok) => { setBusy(false); if (ok) setSure(false); else onFailed() }) }}>{t('Take the originals away')}</Quiet><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setSure(false)}>{t('Leave it')}</Quiet></div>
        </div>}
    </section>
  )
}
