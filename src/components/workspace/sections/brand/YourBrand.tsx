// ─── Your brand ──────────────────────────────────────────────────────────────
// One logo dropped, and the workspace and the papers are of the company. Nothing
// changes without a yes, and it goes back in one press.

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { usePlan } from '../../../../hooks/usePlan'
import { usePaidDataSource } from '../../../../hooks/usePaidQuery'
import { useStoredCompanyBrand } from '../../../../hooks/useCompanyBrand'
import { brandAllowed, normalizeBrand, type CompanyBrand } from '../../../../lib/brand/company-brand'
import type { Facts } from '../../../../lib/brand/dress'
import { keepBrand, lastBrand, putBack, takeOff } from '../../../../lib/brand/keep'
import { paidApi } from '../../../../lib/cloud/paid-client'
import type { PlanKey } from '../../../../lib/plans/types'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { draft as kept, keepDraft } from '../../../../lib/workspace/keep/draft'
import { useWhy } from '../../Connected'
import { page } from '../../page'
import { useTx } from '../../i18n'
import { Primary, Quiet, Skeleton } from '../../ui'
import { setBrand as setStudio } from '../pro/brand-store'
import { draftFrom, draftOf, brandOf, type Draft } from './draft'
import CoverSeen from './CoverSeen'
import DropLogo from './DropLogo'
import Piece from './Piece'
import Proposal from './Proposal'
import { useB } from './strings'

const Texts = page(() => import('./Texts')), Own = page(() => import('./Own')), NextOurs = page(() => import('../ours/NextOurs'))
const BOX = 'brand'

/** The facts of a cover to look at: the ones of the newest project, or the names of what will be there. */
export function useSample(): { facts: Facts; title: string } {
  const { t, lang } = useB(), projects = useProjects(), p = projects[0], [picture, setPicture] = useState('')
  useEffect(() => { let live = true; if (p) void import('../../../../lib/brand/project-picture').then((m) => m.projectPicture(p)).then((x) => { if (live) setPicture(x) }).catch(() => undefined); return () => { live = false } }, [p])
  const d = p?.deliveries[p.deliveries.length - 1], now = new Date()
  const facts = useMemo((): Facts => ({ project: p?.name || t('Name of the project'), client: p ? p.client : t('Name of the client'), version: d?.label ?? 'V01', date: new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(now), day: String(now.getDate()), who: loadPerson() || t('Your name'), picture }), [p, d, picture, lang, t, now.toDateString()]) // eslint-disable-line react-hooks/exhaustive-deps
  return { facts, title: t('Report') }
}

export default function YourBrand({ go, plan }: { go: (section: string) => void; plan?: PlanKey }) {
  const { t, lang } = useB(), tx = useTx(), why = useWhy(), signedIn = usePlan(), allowed = brandAllowed(plan ?? signedIn), live = usePaidDataSource() !== 'sample', stored = useStoredCompanyBrand(), { facts, title } = useSample()
  const [d, setD] = useState<Draft | null>(() => kept<Draft>(BOX)), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [done, setDone] = useState<{ was: string | null; off?: boolean } | null>(null), [server, setServer] = useState<string>(), [dropping, setDropping] = useState(false), [last, setLast] = useState(lastBrand)
  // A company that shares its server keeps its logo there: it is offered, and it is used with a yes, as any other.
  useEffect(() => { if (live && !stored?.logo) void paidApi.branding().then((r) => { if (r.ok && r.value.logo) setServer(r.value.logo) }).catch(() => undefined) }, [live, stored?.logo])
  // Another view in the same place: it is read from its beginning, also with the keyboard.
  const seeing = d ? 'proposal' : done ? 'done' : '', was = useRef(seeing), top = useRef<HTMLHeadingElement & HTMLParagraphElement>(null)
  useEffect(() => { if (was.current === seeing) return; was.current = seeing; scrollTo({ top: 0 }); top.current?.focus({ preventScroll: true }) }, [seeing])
  const change = (x: Draft | null): void => { setD(x); setWrong(''); setDone(null); setDropping(false); keepDraft(BOX, x) }
  const failed = (e: 'full' | 'closed'): string => (e === 'full' ? t('It is not saved: this browser has no room left. Delete an old project and try again.') : t('It is not saved: this browser does not let anything be kept.'))
  const send = async (logo?: string): Promise<string> => {
    if (!live) return ''
    const r = logo ? await paidApi.setBranding(logo) : await paidApi.clearBranding()
    // A server that does not keep brands yet is no reason to lose it: the papers take it from this browser.
    return r.ok || r.error.code === 'service_disabled' || r.error.code === 'cloud_disabled' ? '' : tx('Could not save: {{error}}. Nothing changed.', { error: why(r.error.code) })
  }
  const use = async (): Promise<void> => {
    if (!d || busy) return
    setBusy(true); setWrong('')
    try {
      const b = brandOf(d, stored)
      if (b.logo !== stored?.logo) { const no = await send(b.logo); if (no) { setWrong(no); return } }
      const r = keepBrand(b); if (!r.ok) { setWrong(failed(r.why)); return }
      setStudio({ logo: b.logo ?? null, ...(b.name ? { studio: b.name } : {}) }); keepDraft(BOX, null); setD(null); setDone({ was: r.before })
    } finally { setBusy(false) }
  }
  const off = async (): Promise<void> => { setWrong(''); const no = await send(); if (no) { setWrong(no); return } const r = takeOff(); if (!r.ok) { setWrong(failed(r.why)); return } setStudio({ logo: null }); setLast(lastBrand()); setDone({ was: r.before, off: true }) }
  const undo = async (raw: string | null): Promise<void> => { const b = raw ? normalizeBrand(JSON.parse(raw)) : null, no = await send(b?.logo); if (no) { setWrong(no); return } if (putBack(raw)) { setStudio({ logo: b?.logo ?? null, ...(b?.name ? { studio: b.name } : {}) }); setDone(null) } else setWrong(failed('full')) }

  if (d) return <><h2 ref={top} tabIndex={-1} className="text-[20px] font-semibold leading-tight outline-none">{t('This is how it would look')}</h2><p className="mt-1 mb-6 text-[13px] text-[var(--text-dim)]">{t('Nothing has changed yet.')}</p><Proposal draft={d} onChange={change} was={stored} facts={facts} title={title} busy={busy} wrong={wrong} yes={t('Use it')} onYes={() => void use()} onNo={() => change(null)} /></>
  const drop = <DropLogo onLogo={(l, f) => change(draftOf(l, f, stored))} small={!!stored} />
  const before: CompanyBrand | null = !stored && last ? normalizeBrand(JSON.parse(last)) : null
  return (
    <div data-testid="your-brand">
      {!allowed && <p role="note" className="mb-4 text-[13px]">{tx('Your plan prints the tools without a brand. The Project plan adds yours.')} <Quiet onClick={() => go('billing')}>{tx('See plans')}</Quiet></p>}
      {done && <p ref={top} tabIndex={-1} role="status" data-testid="brand-done" className="outline-none mb-5 flex flex-wrap items-center gap-3 text-[13px]"><span className="font-medium">{done.off ? t('Everything is as at the beginning.') : t('Done. Your workspace and your papers look like you.')}</span><Quiet onClick={() => void undo(done.was)}>{t('Undo')}</Quiet></p>}
      {done && !done.off && <Suspense fallback={null}><NextOurs /></Suspense>}
      {wrong && <p role="alert" className="mb-4 text-[13px] text-[var(--danger)]">{wrong}</p>}
      {!stored ? <>
        {drop}
        <p className="mt-4 flex flex-wrap items-center gap-2 text-[13px] text-[var(--text-dim)]">
          {server?.startsWith('data:') && <Quiet onClick={() => void fetch(server).then((r) => r.blob()).then(async (b) => { const { logoOfFile } = await import('../../../../lib/brand/logo-file'), r = await logoOfFile(b); if (r.is === 'logo') change(draftOf(r.logo, '', stored)) }).catch(() => undefined)}>{t('Use the logo of your company')}</Quiet>}
          {before && !done && <Quiet onClick={() => void undo(last)}>{before.name ? t('Bring back the one of {{name}}', { name: before.name }) : t('Bring back the one before')}</Quiet>}
          <Quiet onClick={() => change(draftFrom({ name: '' }))}>{t('I have no logo at hand')}</Quiet></p>
      </> : <>
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_220px] items-start">
          <div className="min-w-0">
            <h2 className="text-[20px] font-semibold leading-tight [overflow-wrap:anywhere]">{stored.name || t('Your brand')}</h2>
            {!stored.look && <p className="mt-2 max-w-[60ch] text-[13px]" data-testid="brand-before">{t('Your papers have your name and your logo. The workspace and the covers can have them too: look at it first.')}</p>}
            {stored.look && <div className="mt-4 grid gap-4 sm:grid-cols-2"><Piece theme="light" accent={stored.accent ?? '#1b1b1d'} name={stored.name} logo={stored.logo} look={stored.look} /><Piece theme="dark" accent={stored.accent ?? '#1b1b1d'} name={stored.name} logo={stored.logo} look={stored.look} /></div>}{/* theme-allow-color: a brand without colour */}
            <div className="mt-5 flex flex-wrap gap-2">{stored.look ? <Quiet onClick={() => change(draftFrom(stored))}>{t('Change it')}</Quiet> : <Primary onClick={() => change(draftFrom(stored))}>{t('See how it would look')}</Primary>}<Quiet onClick={() => setDropping(!dropping)}>{t('Another logo')}</Quiet><Quiet onClick={() => void off()}>{t('Back to the original look')}</Quiet></div>
            {dropping && <div className="mt-4">{drop}</div>}
          </div>
          {stored.look?.cover && <CoverSeen brand={stored} facts={facts} title={title} lang={lang} label={t('How the cover looks')} />}
        </div>
        {stored.look && <Suspense fallback={<Skeleton rows={3} />}><Texts brand={stored} facts={facts} onFail={(e) => setWrong(e ? failed(e) : '')} /><Own company={stored} /></Suspense>}
      </>}
    </div>
  )
}
