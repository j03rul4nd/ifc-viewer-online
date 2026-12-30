import './i18n/config'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ThemeProvider } from './theme'
import { MotionConfig } from 'framer-motion'
import { ErrorBoundary } from './components/ErrorBoundary'
import { initAnalytics } from './lib/analytics'
import { analyticsAllowed } from './stores/consentStore'
import { takeReturnSecrets } from './lib/billing/guest-claim'
import { captureAttribution, captureEntryReferrer } from './lib/attribution'
import { leaveRetiredPost } from './lib/retired-landings'
import { parseAppUrlParams, parseInvitePath } from './lib/url-params'
import { isAccountEnabled } from './stores/cloudAccountStore'
import { useValidationStore } from './stores/validationStore'
import './index.css'
import { installKeyboardInset } from './lib/keyboard-inset'
import { bootScene, hasSceneInLocation } from './lib/scene-doc/scene-boot'
import { loadViewerEngine } from './lib/viewer-engine'
import { opensWithoutViewer, opensWorkspace } from './lib/plain-home'
import { sceneLinkValue } from './lib/scene-doc/scene-link'

// The address of a post that became a landing: the page is already leaving, so
// nothing is counted or drawn below.
const leaving = leaveRetiredPost()

// iOS lays the on-screen keyboard over the page instead of resizing it;
// bottom sheets read --kb-inset to stay above it. See lib/keyboard-inset.
installKeyboardInset()

// The one-use token and the payment session of a purchase leave the address
// before analytics can read it.
takeReturnSecrets()

// Initialize PostHog analytics before first render — but only when the user has
// not objected (GDPR Art. 21) and the browser is not signalling GPC/DNT.
// No-op when VITE_POSTHOG_KEY is not set (local dev without .env.local).
if (!leaving && analyticsAllowed()) initAnalytics()

// First-touch attribution: capture a personalized invite tag from either the
// query (?ref=/?invite=) or the pretty path (/i/<code>), register it as a
// PostHog super-property (so every later event is attributed), and strip it from
// the URL. After init so the super-property attaches; before render so the URL
// is clean by the time App derives its route.
captureAttribution({ ref: parseAppUrlParams().ref ?? parseInvitePath() })
// Which engine (Google, Bing, ChatGPT…) and which page of ours the tab came in on.
captureEntryReferrer()

// `?rule=` (the /fix/<rule>/ guides): make sure that rule runs, even when the
// default profile leaves it off (classification, naming…) — otherwise the link
// would report a pass for a check it never made. Session only: rules are not
// persisted, the chosen profile is.
{
  const rule = parseAppUrlParams().rule
  const vs = useValidationStore.getState()
  if (rule && (vs.rules as unknown as Record<string, unknown>)[rule] === false) {
    vs.setRules({ ...vs.rules, [rule]: true })
  }
}

// Clerk (F2 auth) is strictly optional AND must never ride in the anonymous
// bundle (invariant I-1 / S-1): the provider module is imported dynamically,
// only when a publishable key is configured. Without the key the app renders
// exactly as before and zero auth bytes are fetched — an unset key on Vercel
// can never take the SPA down. vite.config keeps @clerk/* out of vendor-ui so
// the dynamic import is a real separate chunk.
const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined

// Clerk's post-auth navigations (after sign-in/up/out) default to a FULL page
// load, which killed the flow: the account modal unmounted, the user landed on
// the home page, and the fresh session was only picked up on the next manual
// reload. Handing Clerk an SPA router keeps every step in-page: the History
// API changes the URL, the popstate event lets App re-derive its route, the
// React tree survives, and the session bridge flips the store live.
const spaNavigate = (replace: boolean) => (to: string): void => {
  const target = new URL(to, window.location.origin)
  const samePage =
    target.pathname === window.location.pathname && target.search === window.location.search
  if (replace) history.replaceState(null, '', to)
  else history.pushState(null, '', to)
  // Only a REAL page change re-derives the app route. Clerk's internal flow
  // steps (hash-only) and its post-auth return to the URL the user is already
  // on must not reset the current view — that's what kept kicking freshly
  // signed-in users back to the landing.
  if (!samePage) window.dispatchEvent(new PopStateEvent('popstate'))
}

const LazyClerkProvider = clerkPubKey && isAccountEnabled()
  ? React.lazy(async () => {
      // The bridge ships in the same lazy chunk: it mirrors the Clerk session
      // into cloudAccountStore so the rest of the app never imports @clerk/*.
      const [{ ClerkProvider }, { default: ClerkSessionBridge }] = await Promise.all([
        import('@clerk/react'),
        import('./components/account/ClerkSessionBridge'),
      ])
      return {
        default: ({ children }: { children: React.ReactNode }) => (
          <ClerkProvider
            publishableKey={clerkPubKey}
            afterSignOutUrl="/"
            routerPush={spaNavigate(false)}
            routerReplace={spaNavigate(true)}
          >
            <ClerkSessionBridge />
            {children}
          </ClerkProvider>
        ),
      }
    })
  : null

// iOS Settings › Accessibility › Reduce Motion (and the desktop equivalents)
// turns every framer-motion transform animation — sheets sliding, bars
// springing — into an instant change; opacity fades are kept.
const app = (
  <MotionConfig reducedMotion="user">
    <ErrorBoundary>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </ErrorBoundary>
  </MotionConfig>
)

const render = (): void => {
  if (leaving) return
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      {LazyClerkProvider ? (
        <React.Suspense fallback={null}>
          <LazyClerkProvider>{app}</LazyClerkProvider>
        </React.Suspense>
      ) : (
        app
      )}
    </React.StrictMode>,
  )
}

// `?scene=` / `#scene=`: the scene says which models, map and camera to open
// with, so it is resolved before the app reads its parameters. Every other
// visit renders at once — the check is a regex on the address.
//
// The 3D engine comes first on every address but the plain home page and the workspace,
// so a model link or an embed starts exactly as when it was part of this file.
// If it cannot load, the app still opens and the viewer says what is wrong.
const engine = leaving || opensWithoutViewer(window.location) || opensWorkspace(window.location) ? null : loadViewerEngine().catch(() => undefined)
if (hasSceneInLocation()) void Promise.all([bootScene().catch(() => undefined), engine]).finally(render)
else if (engine) void engine.finally(render)
else render()

// Another `#scene=` pasted into an open tab (or set by the SDK's openScene) is
// a hash-only navigation: the page does not reload, and a scene is resolved
// before mount — so nothing happened. Reload to open it like any scene link.
const bootedSceneHash = sceneLinkValue(window.location.hash)
window.addEventListener('hashchange', () => {
  const next = sceneLinkValue(window.location.hash)
  if (next && next !== bootedSceneHash) window.location.reload()
})
