// Settings → Brand (W7 "Your brand on viewer and report"). Logo, company name,
// accent colour and footer text, set once and printed on the validation report
// and certificate, the gate report, the compliance matrix, the BCF author and
// the "Shared by" bar of viewer links. Stored in this browser; the logo also
// goes to the server through /account/branding when a live session exists.

import { Suspense, useEffect, useRef, useState } from 'react'
import { usePlan } from '../../../hooks/usePlan'
import type { PlanKey } from '../../../lib/plans/types'
import { usePaidDataSource } from '../../../hooks/usePaidQuery'
import { useStoredCompanyBrand } from '../../../hooks/useCompanyBrand'
import { paidApi } from '../../../lib/cloud/paid-client'
import { processLogoFile } from '../../../lib/brand/brand-logo'
import { accentReadable, brandAllowed, saveCompanyBrand, textOn, MAX_FOOTER, MAX_NAME, type CompanyBrand } from '../../../lib/brand/company-brand'
import { SettingGroup, Field, Primary, Quiet, Skeleton, inputClass } from '../ui'
import { page } from '../page'
import { useRoundOn } from './round/on'
import { setBrand as setStudioBrand } from './pro/brand-store'
import { useWhy } from '../Connected'
import { useTx } from '../i18n'

const DEFAULT_ACCENT = '#1f4e79' // theme-allow-color: starting value of a user colour

const YourBrand = page(() => import('./brand/YourBrand'))
/** With the round on, the one that starts from the logo. */
export default function BrandSettings(p: Parameters<typeof Form>[0]) { return useRoundOn() ? <Suspense fallback={<Skeleton rows={6} />}><YourBrand {...p} /></Suspense> : <Form {...p} /> }

function Form({ go, plan }: {
  go: (section: string) => void
  /** The workspace's plan (the preview's chosen plan); falls back to the signed-in one. */
  plan?: PlanKey
}) {
  const tx = useTx()
  const signedIn = usePlan(), why = useWhy()
  const allowed = brandAllowed(plan ?? signedIn)
  const live = usePaidDataSource() !== 'sample'
  const stored = useStoredCompanyBrand()
  const [form, setForm] = useState<CompanyBrand>(() => stored ?? { name: '' })
  const [err, setErr] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  // A live workspace keeps the logo on the server: start from it.
  useEffect(() => {
    if (!live) return
    void paidApi.branding().then((r) => { if (r.ok && r.value.logo) setForm((f) => ({ ...f, logo: r.value.logo ?? undefined })) })
  }, [live])

  const set = (patch: Partial<CompanyBrand>) => { setForm((f) => ({ ...f, ...patch })); setSaved(false) }

  const pickLogo = async (f?: File) => {
    if (!f) return
    const r = await processLogoFile(f)
    if (!r.ok) { setErr(r.error === 'type' ? tx('Use a PNG, SVG or JPG.') : r.error === 'size' ? tx('The logo is over 512 KB. Export it smaller.') : tx('That image could not be read.')); return }
    setErr(null); set({ logo: r.dataUrl })
  }

  const save = async () => {
    if (live) {
      const r = form.logo ? await paidApi.setBranding(form.logo) : await paidApi.clearBranding()
      // A server that does not keep brands yet is no reason to lose it: the reports take it from this browser.
      if (!r.ok && r.error.code !== 'service_disabled' && r.error.code !== 'cloud_disabled') { setErr(tx('Could not save: {{error}}. Nothing changed.', { error: why(r.error.code) })); return }
    }
    const clean = saveCompanyBrand(form)
    setStudioBrand({ logo: clean?.logo ?? null, ...(clean?.name ? { studio: clean.name } : {}) })
    setErr(null); setSaved(true)
  }

  const accent = form.accent ?? DEFAULT_ACCENT
  const readable = accentReadable(accent)

  return (
    <SettingGroup title={tx('Your brand on viewer and report')} tour="brand">
      <div className="p-4 sm:p-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" data-testid="brand-settings">
        <div className="grid gap-3 content-start">
          <p className="text-[12.5px] text-[var(--text-dim)]">{tx('Set it once: reports, the certificate, the gate report, the compliance matrix, BCF issues and shared viewer links carry it.')}</p>
          {!allowed && (
            <p role="note" className="text-[12.5px] rounded-[6px] border border-[var(--border)] p-2.5">
              {tx('Your plan prints the tools without a brand. The Project plan adds yours.')}{' '}
              <button type="button" className="inline-flex items-center min-h-[40px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]" onClick={() => go('billing')}>{tx('See plans')}</button>
            </p>
          )}
          <Field label={tx('Company name')}>
            <input className={inputClass} value={form.name} maxLength={MAX_NAME} autoComplete="organization" onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label={tx('Logo')} hint={err ? <span className="text-[var(--danger)]" role="alert">{err}</span> : tx('PNG, SVG or JPG, up to 512 KB.')}>
            <div className="flex flex-wrap items-center gap-2">
              <Quiet onClick={() => file.current?.click()}>{form.logo ? tx('Replace logo') : tx('Upload logo')}</Quiet>
              {form.logo && <Quiet onClick={() => set({ logo: undefined })}>{tx('Remove')}</Quiet>}
              <input ref={file} type="file" accept="image/png,image/jpeg,image/svg+xml" className="hidden" onChange={(e) => { void pickLogo(e.target.files?.[0]); e.target.value = '' }} />
            </div>
          </Field>
          <Field label={tx('Accent colour')} hint={readable ? tx('Text on it stays readable.') : <span className="text-[var(--warn)]">{tx('Text on this colour is hard to read. Pick a darker or lighter one.')}</span>}>
            <div className="flex items-center gap-2">
              <input type="color" aria-label={tx('Accent colour')} value={accent} onChange={(e) => set({ accent: e.target.value })} className="h-9 w-12 rounded border border-[var(--border)] bg-transparent" />
              <span className="font-mono text-[12px] text-[var(--text-dim)]">{accent}</span>
              {form.accent && <Quiet onClick={() => set({ accent: undefined })}>{tx('No colour')}</Quiet>}
            </div>
          </Field>
          <Field label={tx('Footer text')} hint={tx('Printed at the bottom of every report, e.g. your address or a disclaimer.')}>
            <input className={inputClass} value={form.footer ?? ''} maxLength={MAX_FOOTER} onChange={(e) => set({ footer: e.target.value })} />
          </Field>
          <div className="flex items-center gap-3">
            <Primary onClick={() => void save()} disabled={!form.name.trim() && !form.logo}>{tx('Save')}</Primary>
            {stored && <Quiet onClick={() => { saveCompanyBrand(null); setForm({ name: '' }); setSaved(false) }}>{tx('Clear brand')}</Quiet>}
            {saved && <span role="status" className="text-[12px]" style={{ color: 'var(--ok)' }}>{tx('Saved')}</span>}
          </div>
        </div>
        <div>
          <p className="text-[12px] text-[var(--text-dim)] mb-2">{tx('Preview')}</p>
          <div className="rounded-[8px] border border-[var(--border)] overflow-hidden bg-[var(--surface-2)]">
            <div className="flex items-center gap-2 px-3 h-10" style={form.accent ? { background: form.accent, color: textOn(form.accent) } : undefined}> {/* theme-allow-color: user accent is data */}
              {form.logo ? <img src={form.logo} alt={tx('Your logo')} className="h-6 max-w-[120px] object-contain rounded-sm bg-white px-0.5" /> : <span className="text-[12px] opacity-70">{tx('Your logo here')}</span>}
              <strong className="text-[13px] truncate">{form.name || tx('Company name')}</strong>
            </div>
            <div className="p-3 text-[12px] text-[var(--text-dim)] grid gap-1.5">
              <div className="h-2 w-2/3 rounded bg-[var(--border)]" /><div className="h-2 w-1/2 rounded bg-[var(--border)]" /><div className="h-2 w-3/5 rounded bg-[var(--border)]" />
              {form.footer && <p className="mt-2 text-[12px] [overflow-wrap:anywhere]">{form.footer}</p>}
            </div>
          </div>
          <p className="mt-2 text-[12px] text-[var(--text-faint)]">{tx('Shared viewer links show a "Shared by" bar with this name and colour.')}</p>
        </div>
      </div>
    </SettingGroup>
  )
}
