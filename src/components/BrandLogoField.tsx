// "Your logo on reports": upload / preview / remove, inline in the export modal.
// Everything stays in this browser (see lib/brand/brand-logo.ts).
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  canUseBrandLogo, processLogoFile, saveBrandLogo, clearBrandLogo, type BrandLogoError,
} from '../lib/brand/brand-logo'

const ERR_KEY = {
  type: 'brandLogo.errType', size: 'brandLogo.errSize', decode: 'brandLogo.errDecode', storage: 'brandLogo.errStorage',
} as const satisfies Record<BrandLogoError, string>

export default function BrandLogoField({ logo, onChange }: { logo: string | null; onChange: (v: string | null) => void }) {
  const { t } = useTranslation('validation')
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<BrandLogoError | null>(null)
  const [busy, setBusy] = useState(false)
  if (!canUseBrandLogo()) return null

  async function onFile(file: File | undefined) {
    if (!file) return
    setBusy(true); setError(null)
    const r = await processLogoFile(file)
    setBusy(false)
    if (input.current) input.current.value = ''
    if (!r.ok) { setError(r.error); return }
    if (!saveBrandLogo(r.dataUrl)) { setError('storage'); return }
    onChange(r.dataUrl)
  }

  return (
    <section className="rounded-lg border border-[var(--border)] p-2.5 flex flex-col gap-2" data-testid="brand-logo-field">
      <span className="text-[11px] font-semibold text-[var(--text)]">{t('brandLogo.title')}</span>
      <p className="text-[10px] text-[var(--text-muted)] leading-snug">{t('brandLogo.hint')}</p>
      <div className="flex items-center gap-2">
        {logo && (
          <img src={logo} alt={t('brandLogo.alt')} className="h-8 max-w-[120px] object-contain rounded bg-[var(--surface)] p-0.5" />
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="text-[11px] px-2 py-1 rounded border border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
        >
          {logo ? t('brandLogo.replace') : t('brandLogo.upload')}
        </button>
        {logo && (
          <button
            type="button"
            onClick={() => { clearBrandLogo(); setError(null); onChange(null) }}
            className="text-[11px] px-2 py-1 rounded text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            {t('brandLogo.remove')}
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/svg+xml"
          className="hidden"
          data-testid="brand-logo-input"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </div>
      {error && <p role="alert" className="text-[10px] text-[var(--error)]">{t(ERR_KEY[error])}</p>}
    </section>
  )
}
