// ─── A photo of a site record ─────────────────────────────────────────────────
// Small in its row; a press shows it large with one line under it: when it was
// taken, on the camera's own clock, and that it has a location. Snags, daily
// reports and inspections share it.

import React, { useEffect, useState } from 'react'
import { useTranslation } from '../../i18n'
import { loadPhoto } from '../../lib/site/snag-store'
import type { Reading } from '../../lib/evidence/meta'
import { Modal } from '../Modal'

/** The clock of the camera as it was: formatted in UTC so no zone moves it. */
export function takenAt(at: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(new Date(`${at}Z`))
}

export default function PhotoThumb({ project, id, onRemove }: { project: string; id: string; onRemove?: () => void }) {
  const { t, i18n } = useTranslation('site')
  const [photo, setPhoto] = useState<{ url: string; read?: Reading } | null>(null)
  const [large, setLarge] = useState(false)
  useEffect(() => {
    let alive = true
    let u: string | null = null
    void loadPhoto(project, id).then((p) => { if (p && alive) { u = URL.createObjectURL(p.blob); setPhoto({ url: u, read: p.read }) } }).catch(() => {})
    return () => { alive = false; if (u) URL.revokeObjectURL(u) }
  }, [project, id])
  const line = [photo?.read?.at && t('photoTaken', { when: takenAt(photo.read.at, i18n.language) }), photo?.read?.place && t('photoPlace')].filter(Boolean).join(' · ')
  return (
    <span className="relative inline-block">
      {photo ? (
        <button type="button" className="block" aria-label={t('photoLarge')} onClick={() => setLarge(true)}>
          <img src={photo.url} alt="" className="h-14 w-14 rounded object-cover" />
        </button>
      ) : <span className="inline-block h-14 w-14 rounded bg-[var(--surface-2)]" />}
      {/* theme-allow-color: over a photo, that is the same in light and dark */}
      {onRemove && <button type="button" aria-label="x" onClick={onRemove} className="absolute -right-1 -top-1 h-5 w-5 rounded-full bg-black/70 text-[10px] text-white">x</button>}
      {photo && large && (
        <Modal open onClose={() => setLarge(false)} title={t('photo')} size="lg" keepPanels>
          <img src={photo.url} alt="" className="mx-auto block max-h-[calc(100dvh-140px)] max-w-full" />
          {line && <p data-testid="photo-line" className="px-4 py-2.5 text-[12px] text-[var(--text-dim)]">{line}</p>}
        </Modal>
      )}
    </span>
  )
}
