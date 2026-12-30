import React, { useEffect } from 'react'
import SiteHeader from '../site-header/SiteHeader'
import SiteFooter from '../site-header/SiteFooter'
import SideRays from '../reactbits/SideRays'

interface LegalLayoutProps {
  pageTitle: string
  lastUpdated: string
  onNavigateToLanding: () => void
  children: React.ReactNode
}

export default function LegalLayout({ pageTitle, lastUpdated, onNavigateToLanding, children }: LegalLayoutProps) {
  useEffect(() => {
    const prev = document.title
    document.title = `${pageTitle} · IFC Viewer Online`
    return () => { document.title = prev }
  }, [pageTitle])

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg)', color: 'var(--text)', position: 'relative' }}>
      {/* ── Ambient SideRays decoration ── */}
      <div
        className="absolute left-0 right-0 top-0 pointer-events-none hidden sm:block"
        style={{ height: '65vh', zIndex: 0 }}
        aria-hidden="true"
      >
        <SideRays
          speed={0.6}
          rayColor1="#0A8481"
          rayColor2="#55CAC3"
          intensity={0.65}
          spread={1.1}
          origin="top-right"
          saturation={1.0}
          blend={0.5}
          falloff={2.8}
          opacity={0.22}
        />
      </div>

      <SiteHeader onHome={onNavigateToLanding} />

      {/* ── Content ── */}
      <main className="flex-1 px-4 sm:px-7 py-10 sm:py-14" style={{ position: 'relative', zIndex: 1 }}>
        <article className="max-w-3xl mx-auto">
          <header className="mb-10">
            <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight mb-2">{pageTitle}</h1>
            <p className="text-[12.5px] text-[var(--text-faint)]">Last updated: {lastUpdated}</p>
          </header>
          <div className="legal-body">{children}</div>
        </article>
      </main>

      {/* ── Footer ── */}
      <SiteFooter withdrawal onLink={(path) => { if (path !== '/') return false; onNavigateToLanding(); return true }} />
    </div>
  )
}
