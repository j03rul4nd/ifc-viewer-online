// ─── The branded client page ──────────────────────────────────────────────────
// What a studio's client sees: rendered from a saved config (lib/client-pages).
// Brand colours arrive only as CSS variables on this root (--cp-*), so they
// never reach the workspace theme. `narrow` lays it out for a phone, so the
// builder can preview both widths side by side without an iframe.

import type { CSSProperties } from 'react'
import { BadgeCheck, Boxes, FileText, Gauge, Mail } from 'lucide-react'
import { useTx, wsLocale } from '../i18n'
import { brandVars, patternUrl, type BlockId, type ClientPage } from '../../../lib/client-pages/config'
import type { WorkspaceData } from '../sample-data'

const fmtDate = (d: string) => { try { return new Intl.DateTimeFormat(wsLocale(), { dateStyle: 'medium' }).format(new Date(d)) } catch { return d } }

export function pageData(page: ClientPage, data: Pick<WorkspaceData, 'projects' | 'certificates'>) {
  const projects = page.projectId ? data.projects.filter((p) => p.id === page.projectId) : data.projects
  const names = new Set(projects.map((p) => p.name))
  const certificates = data.certificates.filter((c) => names.has(c.project) && !c.revoked)
  return { projects, certificates }
}

export default function ClientPageView({ page, data, narrow = false }: { page: ClientPage; data: Pick<WorkspaceData, 'projects' | 'certificates'>; narrow?: boolean }) {
  const tx = useTx()
  const { projects, certificates } = pageData(page, data)
  const style = {
    ...brandVars(page),
    backgroundColor: 'var(--cp-bg)',
    backgroundImage: patternUrl(page.pattern, page.primary),
    color: 'var(--cp-text)',
    colorScheme: page.surface,
  } as CSSProperties

  const scored = projects.map((p) => p.versions[p.versions.length - 1]?.score).filter((n): n is number => typeof n === 'number')
  const avg = scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null
  const card = 'rounded-[12px] border border-[var(--cp-border)] bg-[var(--cp-card)]'
  const title = (icon: React.ReactNode, text: string) => (
    <h2 className="flex items-center gap-2 text-[15px] font-semibold mb-3" style={{ color: 'var(--cp-link)' }}>{icon}{text}</h2>
  )

  const block = (id: BlockId) => {
    switch (id) {
      case 'models':
        return (
          <section key={id} className={`${card} p-5`} data-testid="cp-block-models">
            {title(<Boxes size={17} aria-hidden />, tx('Models'))}
            {projects.length === 0 ? <p className="text-[13px]" style={{ color: 'var(--cp-dim)' }}>{tx('No models shared yet.')}</p> : (
              <ul className="space-y-2">
                {projects.map((p) => {
                  const v = p.versions[p.versions.length - 1]
                  return (
                    <li key={p.id} className={`flex ${narrow ? 'flex-col gap-1' : 'items-center gap-3'} text-[13px]`}>
                      <span className="flex-1 min-w-0 font-medium [overflow-wrap:anywhere]">{p.name}</span>
                      <span style={{ color: 'var(--cp-dim)' }}>{p.discipline} · {v?.label}</span>
                      <span className="inline-flex items-center h-[30px] px-3 rounded-[8px] text-[12.5px] font-medium" style={{ background: 'var(--cp-primary)', color: 'var(--cp-on-primary)' }}>{tx('Open in 3D')}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      case 'certificates':
        return (
          <section key={id} className={`${card} p-5`} data-testid="cp-block-certificates">
            {title(<BadgeCheck size={17} aria-hidden />, tx('Certificates'))}
            {certificates.length === 0 ? <p className="text-[13px]" style={{ color: 'var(--cp-dim)' }}>{tx('No certificates issued yet.')}</p> : (
              <ul className="space-y-2 text-[13px]">
                {certificates.map((c) => (
                  <li key={c.id} className={`flex ${narrow ? 'flex-col' : 'items-center gap-3'}`}>
                    <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{c.file}</span>
                    <span style={{ color: 'var(--cp-dim)' }}>{c.profile} · {fmtDate(c.issuedAt)}</span>
                    <span className="font-mono text-[12px]" style={{ color: 'var(--cp-dim)' }}>{c.id}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      case 'delivery':
        return (
          <section key={id} className={`${card} p-5`} data-testid="cp-block-delivery">
            {title(<Gauge size={17} aria-hidden />, tx('Delivery status'))}
            <div className={`grid gap-3 ${narrow ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {projects.map((p) => {
                const v = p.versions[p.versions.length - 1]
                if (!v) return null
                return (
                  <div key={p.id} className="rounded-[10px] border border-[var(--cp-border)] p-3">
                    <p className="text-[12.5px] font-medium [overflow-wrap:anywhere]">{p.name}</p>
                    <p className="mt-1 text-[24px] font-semibold tabular-nums" style={{ color: 'var(--cp-link)' }}>{v.score}<span className="text-[12px] font-normal" style={{ color: 'var(--cp-dim)' }}> /100</span></p>
                    <p className="text-[12px]" style={{ color: 'var(--cp-dim)' }}>{tx('{{open}} open issues · {{fixed}} fixed in {{version}}', { open: v.issues, fixed: v.fixedIssues, version: v.label })}</p>
                    <div className="mt-2 h-1.5 rounded-full bg-[var(--cp-border)] overflow-hidden" aria-hidden>
                      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, v.score))}%`, background: 'var(--cp-accent)' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )
      case 'documents':
        return (
          <section key={id} className={`${card} p-5`} data-testid="cp-block-documents">
            {title(<FileText size={17} aria-hidden />, tx('Documents'))}
            <ul className="space-y-1.5 text-[13px]">
              {projects.flatMap((p) => p.versions.slice(-2).reverse().map((v) => (
                <li key={`${p.id}-${v.label}`} className="flex items-center gap-2">
                  <FileText size={14} aria-hidden style={{ color: 'var(--cp-dim)' }} />
                  <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{tx('Quality report — {{project}} {{version}}', { project: p.name, version: v.label })}</span>
                  <span style={{ color: 'var(--cp-dim)' }}>{fmtDate(v.date)}</span>
                </li>
              )))}
            </ul>
          </section>
        )
      case 'contact':
        return (
          <section key={id} className={`${card} p-5`} data-testid="cp-block-contact">
            {title(<Mail size={17} aria-hidden />, tx('Contact'))}
            <p className="text-[13px]">{page.contactName || tx('Your project team')}</p>
            {page.contactEmail
              ? <a href={`mailto:${page.contactEmail}`} className="text-[13px] underline" style={{ color: 'var(--cp-link)' }}>{page.contactEmail}</a>
              : <p className="text-[12.5px]" style={{ color: 'var(--cp-dim)' }}>{tx('Add a contact email in the page settings.')}</p>}
          </section>
        )
    }
  }

  return (
    <div style={style} className="min-h-full w-full" data-testid="client-page" lang={wsLocale()}>
      <header className="border-b border-[var(--cp-border)] bg-[var(--cp-card)]">
        <div className={`mx-auto max-w-[960px] flex items-center gap-3 ${narrow ? 'px-4 py-3' : 'px-8 py-4'}`}>
          {page.logo
            ? <img src={page.logo} alt={page.name} className="h-9 max-w-[180px] object-contain" />
            : <span className="h-9 w-9 rounded-[8px] grid place-items-center text-[15px] font-semibold" style={{ background: 'var(--cp-primary)', color: 'var(--cp-on-primary)' }} aria-hidden>{page.name.slice(0, 1).toUpperCase()}</span>}
          <span className="flex-1" />
          <span className="h-2 w-10 rounded-full" style={{ background: 'var(--cp-accent)' }} aria-hidden />
        </div>
      </header>
      <main className={`mx-auto max-w-[960px] ${narrow ? 'px-4 py-6' : 'px-8 py-10'}`}>
        <h1 className={`${narrow ? 'text-[22px]' : 'text-[30px]'} font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]`}>{page.welcomeTitle || tx('Welcome to your project')}</h1>
        {page.welcome && <p className="mt-3 max-w-[640px] text-[14.5px] leading-relaxed whitespace-pre-line" style={{ color: 'var(--cp-dim)' }}>{page.welcome}</p>}
        {projects.length > 0 && (
          <dl className={`mt-6 grid gap-3 ${narrow ? 'grid-cols-3' : 'grid-cols-3 max-w-[560px]'}`} data-testid="cp-stats">
            {[
              [tx('Models'), String(projects.length)],
              [tx('Average quality'), avg === null ? '—' : `${avg}/100`],
              [tx('Certificates'), String(certificates.length)],
            ].map(([k, v]) => (
              <div key={k} className={`${card} px-3 py-2.5 min-w-0`}>
                <dt className="text-[11.5px] truncate" style={{ color: 'var(--cp-dim)' }}>{k}</dt>
                <dd className="mt-0.5 text-[18px] font-semibold tabular-nums" style={{ color: 'var(--cp-link)' }}>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className={`mt-8 grid gap-4 ${narrow ? 'grid-cols-1' : 'grid-cols-1'}`}>
          {page.blocks.length === 0 ? <p className="text-[13px]" style={{ color: 'var(--cp-dim)' }}>{tx('Nothing to show yet.')}</p> : page.blocks.map(block)}
        </div>
      </main>
      <footer className="border-t border-[var(--cp-border)]">
        <div className={`mx-auto max-w-[960px] flex ${narrow ? 'flex-col gap-1 px-4 py-4' : 'items-center gap-3 px-8 py-5'} text-[12px]`} style={{ color: 'var(--cp-dim)' }}>
          <span className="flex-1">{tx('Updated {{date}}', { date: fmtDate(page.updatedAt) })}</span>
          {page.contactEmail && <a href={`mailto:${page.contactEmail}`} className="underline" style={{ color: 'var(--cp-link)' }}>{page.contactName || page.contactEmail}</a>}
          <span>{tx('Quality checks by IFC Viewer Online')}</span>
        </div>
      </footer>
    </div>
  )
}
