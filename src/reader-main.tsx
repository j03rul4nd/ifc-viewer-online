// ─── reader-main.tsx ──────────────────────────────────────────────────────────
// The blog's own entry. Every /blog/ page used to start the whole application, 3D
// engine included, to show text. This starts the same Blog component and nothing
// else; any other page is a normal page load, and a 3D figure fetches the engine when
// the reader gets near it (EmbedViewer).
//
// It must never import App, three or web-ifc: scripts/reader-entry.test.ts checks the
// source and generate-blog-pages.ts the built files.

import './i18n/reader'
import React, { useCallback, useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { MotionConfig, motion } from 'framer-motion'
import { ThemeProvider, useTheme } from './theme'
import { ErrorBoundary } from './components/ErrorBoundary'
import ToastContainer from './components/ToastContainer'
import Blog from './components/Blog'
import { initAnalytics } from './lib/analytics'
import { analyticsAllowed } from './stores/consentStore'
import { useCloudAccountStore } from './stores/cloudAccountStore'
import { captureAttribution, captureEntryReferrer } from './lib/attribution'
import { parseAppUrlParams, parseInvitePath } from './lib/url-params'
import { blogUrlBase, isBlogPath, relPath, routeOfBlogPath } from './lib/blog-route'
import { landingOfBlogPath, leaveRetiredPost } from './lib/retired-landings'
import { installScrollOnNavigate } from './lib/nav/scrollOnNavigate'
import { installKeyboardInset } from './lib/keyboard-inset'
import { lighten } from './lib/utils'
import { needsApp } from './lib/reader-handoff'
import { loadCards, readArticleOfPage } from './lib/blog-library'
import './index.css'

const params = parseAppUrlParams()
// theme-allow-color: the default App.tsx writes over --accent; a blog page must look the same
const ACCENT = params.accent ?? '#0A8481'

function Reader() {
  const [at, setAt] = useState(() => routeOfBlogPath(relPath()))
  const { resolvedTheme, setMode } = useTheme()

  // New pages start at the top; Back/Forward restore the saved offset.
  useEffect(() => installScrollOnNavigate(), [])

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', ACCENT)
    document.documentElement.style.setProperty('--accent-2', lighten(ACCENT, 22))
  }, [])

  useEffect(() => {
    // The address already changed: a page that is not the blog's is loaded like any other.
    const onPop = (): void => {
      if (leaveRetiredPost()) return
      const rel = relPath()
      if (isBlogPath(rel)) setAt(routeOfBlogPath(rel))
      else window.location.reload()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Someone first seen signed in here is not sent to /welcome later (see App.tsx).
  const userId = useCloudAccountStore((s) => (s.status === 'signed-in' ? s.userId : null))
  useEffect(() => {
    if (!userId) return
    try { localStorage.setItem(`ifcv.welcomed.${userId}`, '1') } catch { /* storage blocked */ }
  }, [userId])

  const toPost = useCallback((slug: string): void => {
    const landing = landingOfBlogPath(`${at.lang === 'en' ? '' : `/${at.lang}`}/blog/${slug}/`)
    if (landing) { window.location.assign(landing); return }
    history.pushState(null, '', `${blogUrlBase(at.lang)}${slug}/`)
    setAt({ lang: at.lang, slug })
  }, [at.lang])
  const toList = useCallback((): void => {
    history.pushState(null, '', blogUrlBase(at.lang))
    setAt({ lang: at.lang, slug: null })
  }, [at.lang])
  const toHome = useCallback((): void => { window.location.assign(import.meta.env.BASE_URL ?? '/') }, [])

  return (
    <>
      {/* The fade static-article.ts waits for before it removes the served page. */}
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        transition={{ duration: 0.25 }}
        data-route-scroller className="absolute inset-0 overflow-y-auto"
      >
        <Blog
          slug={at.slug}
          lang={at.lang}
          onNavigateToPost={toPost}
          onNavigateToBlog={toList}
          onNavigateToLanding={toHome}
          landingTheme={resolvedTheme}
          onToggleLandingTheme={() => setMode(resolvedTheme === 'dark' ? 'light' : 'dark')}
        />
      </motion.div>
      <ToastContainer />
    </>
  )
}

// The session (Clerk) is beside the article, not around it: nothing in the blog waits
// for it, so it loads once the page is quiet.
const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined
const Session = clerkPubKey
  ? React.lazy(async () => {
      const [{ ClerkProvider }, { default: ClerkSessionBridge }] = await Promise.all([
        import('@clerk/react'),
        import('./components/account/ClerkSessionBridge'),
      ])
      return { default: () => <ClerkProvider publishableKey={clerkPubKey} afterSignOutUrl="/"><ClerkSessionBridge /></ClerkProvider> }
    })
  : null

function SessionWhenQuiet() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!Session) return
    let idle = 0
    const wait = (): void => {
      if ('requestIdleCallback' in window) idle = window.requestIdleCallback(() => setOn(true), { timeout: 4000 })
      else setTimeout(() => setOn(true), 1500)
    }
    if (document.readyState === 'complete') wait()
    else window.addEventListener('load', wait, { once: true })
    return () => { window.removeEventListener('load', wait); if (idle) window.cancelIdleCallback(idle) }
  }, [])
  return on && Session
    ? <ErrorBoundary fallback={<></>}><React.Suspense fallback={null}><Session /></React.Suspense></ErrorBoundary>
    : null
}

if (leaveRetiredPost()) {
  // On the way to the landing that replaced this post: nothing to draw.
} else if (needsApp(params, window.location)) {
  window.location.replace((import.meta.env.BASE_URL ?? '/') + window.location.search + window.location.hash)
} else {
  installKeyboardInset()
  // Same order and conditions as main.tsx: consent first, then where the visit comes from.
  if (analyticsAllowed()) initAnalytics()
  captureAttribution({ ref: params.ref ?? parseInvitePath() })
  captureEntryReferrer()

  // The served page stays on screen meanwhile; the list only if its cards come.
  readArticleOfPage()
  void loadCards(routeOfBlogPath(relPath()).lang).catch(() => {}).then(() => ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>
          <ThemeProvider><Reader /></ThemeProvider>
        </ErrorBoundary>
      </MotionConfig>
      <SessionWhenQuiet />
    </React.StrictMode>,
  ))
}
