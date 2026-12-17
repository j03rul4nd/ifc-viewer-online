// ─── Delivery control: the receiver's requirements package ───────────────────
// Title, issuer, minimum Health Score (+ rule profile), an IDS and the ISO 19650
// file name. Exports a package file and a subcontractor link. Everything is
// local; nothing here talks to a server.

import React, { lazy, Suspense, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { VALIDATION_PROFILES } from '../../types'
import { IDS_EXAMPLES } from '../../lib/ids/ids-examples'
import { hasRequirement, REQUIREMENTS_LINK_VERSION, MAX_REQ_IDS_CHARS, type RequirementsPayload } from '../../lib/requirements/requirements-link'
import { buildDeliveryUrl, packageFileName, packageId, packageToJson, parsePackageText } from '../../lib/delivery/package'
import { attachGate } from '../../lib/quality-gate/policy-store'
import { trackRequirementsPackageCreated, trackSubmissionLinkCreated } from '../../lib/analytics'
import { toast } from '../../stores/toastStore'
import NamingRuleEditor, { useIsoPreset } from '../requirements/NamingRuleEditor'
import { downloadText } from './download'

type Tf = (k: string, o?: Record<string, unknown>) => string

const IdsAuthor = lazy(() => import('./IdsAuthor'))

export interface BuilderState {
  title: string
  issuer: string
  useScore: boolean
  minScore: number
  profile: string
  ids: { xml: string; name: string } | null
  naming: RequirementsPayload['n'] | null
}

export function stateFromPayload(p: RequirementsPayload): BuilderState {
  return {
    title: p.t,
    issuer: p.i ?? '',
    useScore: typeof p.s === 'number',
    minScore: p.s ?? 70,
    profile: p.p ?? '',
    ids: p.x ? { xml: p.x, name: p.xn ?? 'requirements.ids' } : null,
    naming: p.n ?? null,
  }
}

export function payloadFromState(s: BuilderState): RequirementsPayload | null {
  const p: RequirementsPayload = { v: REQUIREMENTS_LINK_VERSION, t: s.title.trim() }
  if (!p.t) return null
  if (s.issuer.trim()) p.i = s.issuer.trim()
  if (s.useScore) {
    p.s = Math.min(100, Math.max(0, Math.round(s.minScore)))
    if (s.profile) p.p = s.profile
  }
  if (s.ids) { p.x = s.ids.xml; p.xn = s.ids.name }
  if (s.naming) p.n = s.naming
  return hasRequirement(p) ? p : null
}

/** Count of requirements in a package (score, IDS, file name). */
export const requirementCount = (p: RequirementsPayload | null): number =>
  p ? Number(typeof p.s === 'number') + Number(!!p.x) + Number(!!p.n) : 0

/** What the package asks for, as one compact definition list. Shown once:
 *  next to the drop zone (receiver) or under the supplier header. */
export function PackageSummary({ payload, onEdit }: { payload: RequirementsPayload; onEdit?: () => void }) {
  const { t: tt } = useTranslation('delivery' as never)
  const t = tt as unknown as Tf
  const dt = 'text-[var(--text-faint)]'
  const dd = 'm-0 min-w-0 truncate text-[var(--text)] tabular-nums'
  return (
    <dl className="m-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 text-[12.5px]">
      {typeof payload.s === 'number' && <><dt className={dt}>{t('builder.minScoreShort')}</dt><dd className={dd}>{payload.s}</dd></>}
      {payload.x && <><dt className={dt}>IDS</dt><dd className={`${dd} font-mono text-[12px]`} title={payload.xn ?? 'IDS'}>{payload.xn ?? 'IDS'}</dd></>}
      {payload.n && <><dt className={dt}>{t('check.col.naming')}</dt><dd className={dd}>{t('builder.namingShort', { fields: payload.n.f.length, sep: payload.n.sep })}</dd></>}
      {onEdit && (
        <dd className="col-start-2 m-0 pt-0.5">
          <button type="button" onClick={onEdit} className="p-0 text-[12.5px] text-[var(--text-dim)] underline underline-offset-2 hover:text-[var(--text)]">{t('builder.edit')}</button>
        </dd>
      )}
    </dl>
  )
}

/** A concrete file name that satisfies the rule, one span per field. */
function NamingExample({ rule }: { rule: NonNullable<RequirementsPayload['n']> }) {
  const { t: tt } = useTranslation('delivery' as never)
  const t = tt as unknown as Tf
  const sample = (f: NonNullable<RequirementsPayload['n']>['f'][number]): string => {
    if (f.v?.length) return f.v[0]
    const len = Math.max(f.mn ?? 0, Math.min(f.mx ?? 3, 3), 2)
    return f.d ? '1'.padStart(Math.max(len, 4), '0') : 'X'.repeat(len)
  }
  return (
    <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-[12px] text-[var(--text-faint)]">
      <span>{t('builder.namingExample')}</span>
      <code className="font-mono text-[12.5px] break-all">
        {rule.f.map((f, i) => (
          <React.Fragment key={i}>
            {i > 0 && <span className="text-[var(--text-faint)]">{rule.sep}</span>}
            <span title={f.c} className={i % 2 ? 'text-[var(--accent-text)]' : 'text-[var(--text)]'}>{sample(f)}</span>
          </React.Fragment>
        ))}
      </code>
    </p>
  )
}

export default function PackageBuilder({ state, onChange, importedFrom, onImported, onCheck }: {
  state: BuilderState
  onChange: (s: BuilderState) => void
  importedFrom: 'builder' | 'imported_ids' | 'imported_package'
  onImported: (p: RequirementsPayload, source: 'imported_ids' | 'imported_package') => void
  onCheck: () => void
}) {
  const { t: tt } = useTranslation('delivery' as never)
  const t = tt as unknown as Tf
  const { t: tv } = useTranslation('validation')
  const { t: ti } = useTranslation('ids')
  const preset = useIsoPreset()
  const idsInput = useRef<HTMLInputElement>(null)
  const pkgInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [authoring, setAuthoring] = useState(false)
  const set = (patch: Partial<BuilderState>): void => onChange({ ...state, ...patch })
  const payload = payloadFromState(state)

  const field = 'h-9 px-2.5 rounded-md bg-[var(--surface-2)] border border-[var(--border-control)] text-[13px] text-[var(--text)] outline-none focus:border-[var(--accent)] w-full'
  const label = 'flex flex-col gap-1 text-[12px] text-[var(--text-dim)]'

  const readIds = async (file: File): Promise<void> => {
    const text = await file.text()
    if (text.length > MAX_REQ_IDS_CHARS || !/<ids[\s>]/i.test(text)) {
      toast(t('builder.importFailed'), 'error')
      return
    }
    set({ ids: { xml: text, name: file.name } })
  }

  const readPackage = async (file: File): Promise<void> => {
    const parsed = parsePackageText(await file.text(), file.name)
    if (!parsed.ok) { toast(t('builder.importFailed'), 'error'); return }
    onImported(parsed.payload, parsed.source === 'ids' ? 'imported_ids' : 'imported_package')
    toast(t('builder.imported', { title: parsed.payload.t }), 'success')
  }

  const flags = (p: RequirementsPayload) => ({
    has_score: typeof p.s === 'number', has_ids: typeof p.x === 'string', has_naming: !!p.n,
  })

  // The package's quality gate travels with it when one is kept here.
  const withGate = async (p: RequirementsPayload): Promise<RequirementsPayload> => attachGate(p, await packageId(p))

  const download = async (): Promise<void> => {
    if (!payload) return
    downloadText(packageToJson(await withGate(payload)), packageFileName(payload.t), 'application/json')
    trackRequirementsPackageCreated({ ...flags(payload), has_profile: !!payload.p, source: importedFrom })
  }

  const copyLink = async (): Promise<void> => {
    if (!payload) return
    setBusy(true)
    try {
      const r = await buildDeliveryUrl(window.location.origin, await withGate(payload))
      if (!r.ok) { toast(t(r.reason === 'too-long' ? 'builder.linkTooLong' : 'builder.needTitle'), 'error', { duration: 9000 }); return }
      trackSubmissionLinkCreated(flags(payload))
      await navigator.clipboard.writeText(r.url)
      toast(t('builder.linkCopied'), 'success')
    } catch {
      toast(t('builder.linkFailed'), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 text-[16px] font-semibold text-[var(--text)]">{t('builder.title')}</h2>
          <p className="m-0 mt-0.5 text-[12.5px] text-[var(--text-faint)]">{t('builder.intro')}</p>
        </div>
        <button type="button" onClick={() => pkgInput.current?.click()} className="h-9 px-3 rounded-md border border-[var(--border-control)] text-[12.5px] text-[var(--text)] hover:border-[var(--text-faint)]">
          {t('builder.importPackage')}
        </button>
        <input ref={pkgInput} type="file" accept=".json,.ids,.xml,application/json" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void readPackage(f) }} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          {t('builder.what')}
          <input className={field} value={state.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder={t('builder.whatPlaceholder')} />
        </label>
        <label className={label}>
          {t('builder.who')}
          <input className={field} value={state.issuer} maxLength={80} onChange={(e) => set({ issuer: e.target.value })} placeholder={t('builder.whoPlaceholder')} />
        </label>
      </div>

      <fieldset className="m-0 min-w-0 p-0 pt-3 border-0 border-t border-[var(--border)] flex flex-col gap-2">
        <label className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--text)]">
          <input type="checkbox" checked={state.useScore} onChange={(e) => set({ useScore: e.target.checked })} />
          {t('builder.score')}
          <input type="number" min={0} max={100} value={state.minScore} disabled={!state.useScore} aria-label={t('builder.score')}
            onChange={(e) => set({ minScore: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
            className="h-8 w-20 px-2 rounded-md bg-[var(--surface-2)] border border-[var(--border-control)] text-[13px] text-[var(--text)] disabled:opacity-40" />
        </label>
        {state.useScore && (
          <label className={`${label} sm:max-w-[320px]`}>
            {t('builder.profile')}
            <select className={field} value={state.profile} onChange={(e) => set({ profile: e.target.value })}>
              <option value="">{t('builder.profileAll')}</option>
              {VALIDATION_PROFILES.map((p) => <option key={p.id} value={p.id}>{tv(`profile.${p.id}.name` as never, { defaultValue: p.name })}</option>)}
            </select>
          </label>
        )}
      </fieldset>

      <fieldset className="m-0 min-w-0 p-0 pt-3 border-0 border-t border-[var(--border)] flex flex-col gap-2">
        <legend className="float-left w-full p-0 mb-2 text-[13px] text-[var(--text)]">{t('builder.ids')}</legend>
        {state.ids ? (
          <div className="flex items-center gap-2 text-[12.5px] text-[var(--text)]">
            <span className="truncate font-mono">{t('builder.idsLoaded', { name: state.ids.name })}</span>
            <button type="button" onClick={() => set({ ids: null })} className="text-[12px] text-[var(--text-faint)] hover:text-[var(--text)]">{t('builder.idsRemove')}</button>
          </div>
        ) : (
          <p className="m-0 text-[12px] text-[var(--text-faint)]">{t('builder.idsNone')}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setAuthoring(true)} disabled={authoring} className="h-8 px-3 rounded-md border border-[var(--border-control)] text-[12.5px] hover:border-[var(--text-faint)] text-[var(--text)] disabled:opacity-40">{state.ids ? t('builder.idsEdit') : t('builder.idsWrite')}</button>
          <button type="button" onClick={() => idsInput.current?.click()} className="h-8 px-3 rounded-md border border-[var(--border-control)] text-[12.5px] text-[var(--text)] hover:border-[var(--text-faint)]">{t('builder.idsImport')}</button>
          <input ref={idsInput} type="file" accept=".ids,.xml" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void readIds(f) }} />
          <select aria-label={t('builder.idsExample')} value="" onChange={(e) => {
            const ex = IDS_EXAMPLES.find((x) => x.id === e.target.value)
            if (ex) set({ ids: { xml: ex.xml, name: ex.fileName } })
          }} className="h-8 px-2 rounded-md bg-[var(--surface-2)] border border-[var(--border-control)] text-[12.5px] text-[var(--text)]">
            <option value="">{t('builder.idsExample')}</option>
            {IDS_EXAMPLES.map((x) => <option key={x.id} value={x.id}>{ti(`examples.${x.labelKey}Name` as never)}</option>)}
          </select>
        </div>
        {authoring && (
          <Suspense fallback={null}>
            <IdsAuthor initialXml={state.ids?.xml} initialName={state.ids?.name}
              onApply={(xml, name) => { set({ ids: { xml, name } }); setAuthoring(false) }}
              onClose={() => setAuthoring(false)} />
          </Suspense>
        )}
      </fieldset>

      <fieldset className="m-0 min-w-0 p-0 pt-3 border-0 border-t border-[var(--border)] flex flex-col gap-2">
        <label className="flex items-center gap-2 text-[13px] text-[var(--text)]">
          <input type="checkbox" checked={!!state.naming} onChange={(e) => set({ naming: e.target.checked ? preset() : null })} />
          {t('builder.naming')}
        </label>
        <p className="m-0 text-[12px] text-[var(--text-faint)]">{t('builder.namingHint')}</p>
        {state.naming && <div className="min-w-0 max-w-full overflow-hidden [&>div]:pl-0"><NamingRuleEditor rule={state.naming} onChange={(n) => set({ naming: n })} /></div>}
        {state.naming && state.naming.f.length > 0 && <NamingExample rule={state.naming} />}
      </fieldset>


      {!payload && <p className="m-0 text-[12.5px] text-[var(--text-faint)]">{t('builder.needTitle')}</p>}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button type="button" disabled={!payload} onClick={onCheck} className="h-9 px-4 rounded-md bg-[var(--accent)] text-[var(--accent-contrast)] text-[13px] font-medium disabled:opacity-40 hover:brightness-110">
          {t('builder.checkNow')}
        </button>
        <button type="button" disabled={!payload || busy} onClick={() => void copyLink()} className="h-9 px-3 rounded-md border border-[var(--border-control)] text-[13px] text-[var(--text)] disabled:opacity-40 hover:border-[var(--text-faint)]">
          {t('builder.copyLink')}
        </button>
        <button type="button" disabled={!payload} onClick={() => void download()} className="h-9 px-3 rounded-md border border-[var(--border-control)] text-[13px] text-[var(--text)] disabled:opacity-40 hover:border-[var(--text-faint)]">
          {t('builder.download')}
        </button>
      </div>
    </section>
  )
}
