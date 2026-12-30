/**
 * Analytics module — thin PostHog wrapper.
 *
 * Initialization:
 *   Call `initAnalytics()` once in main.tsx before rendering.
 *   Requires VITE_POSTHOG_KEY env var.  Without it every function is a no-op.
 *
 * Event catalogue:
 *
 * Acquisition
 *   landing_cta_clicked    → user clicked a CTA on the landing page
 *   landing_integration_click → a click in the home integrations section (which one, what it did)
 *   email_captured         → user subscribed via the landing page email form
 *   invite_link_opened     → app opened from a personalized ?ref=/?invite= link
 *   invite_feedback_prompted  → post-aha Mom-Test nudge shown to an invited visitor
 *   invite_feedback_dismissed → that nudge was dismissed
 *
 * Activation funnel
 *   route_changed          → SPA route transition (virtual pageview)
 *   file_opened            → user opened an IFC file (demo or own file)
 *   validation_panel_opened → ValidationPanel became visible after model load
 *   validation_completed   → validation run finished and results are visible
 *   viewer_first_interaction → first element selected in the 3D scene (session-once)
 *
 * Demo engagement
 *   demo_gallery_opened    → demo gallery modal opened
 *   demo_model_selected    → user picked a model in the gallery
 *
 * Active engagement (separates passive from active users)
 *   issue_viewed           → user navigated to an issue in the 3D scene
 *   fix_first_clicked      → a row or "Fix all N" chip of the "Fix this first" summary
 *                            {rule_id, position, action, points}
 *   issue_fix_applied      → user applied a fix (auto-fix, rename, or batch)
 *   fix_revalidated        → the fixed file from a batch rename was exported and
 *                            checked in isolation {score_before, score_after, status}
 *   validation_profile_changed → user switched validation profile
 *
 * Feature adoption
 *   feature_used           → any secondary feature activated
 *   guid_fixed             → user clicked "fix all GUIDs" (kept for historical compat)
 *   export_clicked         → user triggered an IFC or GLB export {format, source}
 *
 * Fix funnel (counts and token names only — never names, patterns or files)
 *   validation_completed → feature_used(batch_fix_preview) →
 *   issue_fix_applied(batch_name) → fix_revalidated → export_clicked{source:'batch_fix'}
 *
 * Virality
 *   share_report_clicked   → user generated a shareable validation report URL
 *   report_viewed          → a shared report link was opened
 *
 * Conformance (F1 — product funnel; the commercial gate is measured by the
 * Worker's KV counters, never by these opt-out-gated events)
 *   certificate_issued        → a verifiable certificate was issued via /certify
 *   certificate_verified_view → a /verify visitor ran the local signature check
 *   certificate_deep_verified → a /verify visitor checked the actual file (hash/rerun)
 *
 * Data integration (enum-only: categories and bucketed counts, never names)
 *   add_data_opened        → the "+ Add data" hub opened {from}
 *   data_added             → files handed to a loader or the IFC review {kind, via, files}
 *   data_refused           → a drop or pick nothing could open {reason, via}
 *
 * Paid notices ({moment, billing, plan}, one pair of names for all of them)
 *   paid_notice_shown      → a notice that offers something paid was on screen
 *   paid_notice_clicked    → its button was pressed; the purchase then says source 'notice_<moment>'
 *   paid_notice_dismissed  → it was closed
 *
 * Purchase (/billing/buy; plan and billing period only)
 *   checkout_page_viewed      → the buy page was seen {plan, interval, signed_in}
 *   checkout_signin_required  → the buyer was sent to sign in first {plan}
 *   checkout_started          → payment is being opened {plan, interval, source, guest}
 *   checkout_blocked          → the attempt did not reach Stripe {plan, reason}
 *   guest_claimed             → Pro bought without an account is now on one
 *   guest_claim_failed        → it could not be put on this account {reason}
 *
 * Usage:
 *   import { trackFileOpened } from './analytics'
 *   trackFileOpened({ file_size_mb: 4.2, element_count: 3100, source: 'demo', from_cache: false })
 */

import type { CommandId } from './command-search/commands'
import posthog from 'posthog-js'
import { BOT_UA_RE } from './bot-ua'
import { cleanRequestData, dropShareIds, sanitizeAnalyticsUrl, URL_PROPERTIES } from './analytics-url'
import { noteFeedbackSignal, type UsageSignal } from './feedback-gate'
import type { PaidMoment } from './honey/offer-gate'

/** Which product actions tell the feedback prompt what this person is doing. */
const FEATURE_SIGNAL: Partial<Record<string, UsageSignal>> = {
  bcf_import: 'bcf', bcf_export: 'bcf', bcf_create_topic: 'bcf',
  report_export_json: 'exported', report_export_csv: 'exported', report_export_cert: 'exported', report_export_delivery: 'exported',
  multi_model: 'multi_model', measurement: 'measured', takeoff: 'measured',
}

// ── Init ─────────────────────────────────────────────────────────────────────

let _initialized = false
// GDPR Art. 21: when the user objects (or the browser signals GPC/DNT), every
// capture call short-circuits. The decision is owned by consentStore; this flag
// is the fast in-module gate the hot `track()` path checks.
let _optedOut = false

/** Automation or a crawler: never initialise the SDK for these. */
import { createEventBudget, HIGH_VOLUME_SAMPLE } from './spend/event-budget'

export function isBotTraffic(
  ua: string | null | undefined = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  webdriver: boolean = typeof navigator !== 'undefined' && navigator.webdriver === true,
): boolean {
  if (webdriver) return true
  if (!ua) return true
  return BOT_UA_RE.test(ua)
}

/** Only the production host reports (no *.pages.dev previews, no translate proxies, no mirrors). */
const PRODUCTION_HOSTS = new Set(['www.ifcvieweronline.eu', 'ifcvieweronline.eu'])
export function isProductionHost(hostname: string = typeof location !== 'undefined' ? location.hostname : ''): boolean {
  return PRODUCTION_HOSTS.has(hostname.toLowerCase())
}

const INTERNAL_FLAG_KEY = 'ifc_internal'
/** `?internal=1` marks this browser as ours (`?internal=0` clears it); every event then carries is_internal. */
export function readInternalFlag(
  search: string = typeof location !== 'undefined' ? location.search : '',
): boolean {
  try {
    const q = new URLSearchParams(search).get('internal')
    if (q === '1') localStorage.setItem(INTERNAL_FLAG_KEY, '1')
    else if (q === '0') localStorage.removeItem(INTERNAL_FLAG_KEY)
    return localStorage.getItem(INTERNAL_FLAG_KEY) === '1'
  } catch {
    return false
  }
}

const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0|.*\.localhost|.*\.local)$/i

/**
 * Our own development traffic must never reach the product funnel: a page
 * served from a local host, or a production page opened from (or embedded in)
 * a local dev server — the generated blog/SDK previews link to production.
 */
export function isLocalTraffic(
  hostname: string = typeof location !== 'undefined' ? location.hostname : '',
  referrer: string = typeof document !== 'undefined' ? document.referrer : '',
): boolean {
  if (LOCAL_HOST_RE.test(hostname)) return true
  if (!referrer) return false
  try {
    return LOCAL_HOST_RE.test(new URL(referrer).hostname)
  } catch {
    return false
  }
}

/**
 * `before_send` sees events only. The SDK also asks for feature flags, with the first
 * address and referrer of the visit, and no option covers that: every request that is not
 * an event passes through this method of the SDK, so it is cleaned here, before it is
 * packed. analytics-share-requests.test.ts fails if a new version of the SDK sends another way.
 */
function cleanSdkRequests(): void {
  type Options = { url: string; data?: unknown }
  const sdk = posthog as unknown as { _send_request?: (options: Options) => void }
  const send = sdk._send_request
  if (typeof send !== 'function') return
  sdk._send_request = (o) => send.call(sdk, { ...o, url: dropShareIds(o.url), data: cleanRequestData(o.data) })
}

export function initAnalytics(): void {
  const key  = import.meta.env.VITE_POSTHOG_KEY  as string | undefined
  const host = import.meta.env.VITE_POSTHOG_HOST as string | undefined

  // Kill switch: VITE_ANALYTICS_OFF=true ships a build that sends nothing.
  if (import.meta.env.VITE_ANALYTICS_OFF === 'true') return
  if (!key || _initialized || _optedOut || isLocalTraffic()) return
  if (isBotTraffic() || !isProductionHost()) return

  cleanSdkRequests()
  posthog.init(key, {
    api_host:        host ?? 'https://eu.i.posthog.com',
    // Only create person profiles for identified users (keeps costs near zero)
    person_profiles: 'identified_only',
    // Automatic pageview capture (fires once on SPA load; route_changed covers transitions)
    capture_pageview: true,
    // No autocapture — we emit explicit, typed events only
    autocapture: false,
    // Never recorded, whatever the project settings say (privacy policy).
    disable_session_recording: true,
    persistence: 'memory',
    // URLs reach the provider without their content: no linked file, no
    // packed scene or report, only which parameters a visit used
    // (analytics-url.ts). Also in $set: the initial URL and referrer.
    before_send: (event) => {
      if (!event) return event
      for (const bag of [event.properties, event.$set, event.$set_once] as Array<Record<string, unknown> | undefined>) {
        if (!bag) continue
        for (const k of URL_PROPERTIES) if (typeof bag[k] === 'string') bag[k] = sanitizeAnalyticsUrl(bag[k] as string)
        for (const k of Object.keys(bag)) bag[k] = dropShareIds(bag[k])
      }
      return event
    },
    loaded: (ph) => {
      // The SDK keeps the first address and referrer as they are and sends them
      // in /flags, where before_send does not reach. Written first, ours stay.
      try {
        ph.register_once({ $initial_person_info: { r: document.referrer ? sanitizeAnalyticsUrl(document.referrer) : '$direct', u: sanitizeAnalyticsUrl(location.href) } })
      } catch { /* the address is already without its secrets */ }
      if (import.meta.env.DEV) ph.debug(false)
    },
  })

  if (readInternalFlag()) {
    try { posthog.register({ is_internal: true }) } catch { /* SDK not ready */ }
  }
  _initialized = true
}

// ── Internal ──────────────────────────────────────────────────────────────────

const _eventBudget = createEventBudget({ perEvent: 20, total: 200, sample: HIGH_VOLUME_SAMPLE })

function track(event: string, properties?: Record<string, unknown>): void {
  // Dev-only page mock for e2e scripts: `window.__phMock = []` collects what
  // would be sent (local traffic never initialises PostHog).
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    const sink = (window as unknown as { __phMock?: unknown[] }).__phMock
    if (Array.isArray(sink)) sink.push([event, properties ?? {}])
  }
  if (!_initialized || _optedOut) return
  // Spend guard: per-session caps + sampling keep us far below the free quota.
  if (!_eventBudget.allow(event)) return
  posthog.capture(event, properties)
}

// ── Consent / right to object (GDPR Art. 21) ───────────────────────────────────

/**
 * Stop capturing analytics. Called by consentStore when the user opts out (or a
 * GPC/DNT signal is honoured). Idempotent and safe before init. We never write
 * any storage here — the decision is persisted by consentStore as a single,
 * strictly-necessary flag, keeping the cookieless posture intact.
 */
export function disableAnalytics(): void {
  _optedOut = true
  try {
    if (_initialized && typeof posthog.opt_out_capturing === 'function') {
      posthog.opt_out_capturing()
    }
  } catch {
    /* SDK not ready — the _optedOut gate is enough */
  }
}

/** Re-enable analytics after an opt-in. Initialises the SDK if needed. */
export function enableAnalytics(): void {
  _optedOut = false
  if (!_initialized) {
    initAnalytics()
    return
  }
  try {
    if (typeof posthog.opt_in_capturing === 'function') posthog.opt_in_capturing()
  } catch {
    /* no-op */
  }
}

/** Current effective state — true when no events are being captured. */
export function isAnalyticsOptedOut(): boolean {
  return _optedOut
}

// ── Acquisition ───────────────────────────────────────────────────────────────

/**
 * User clicked a CTA on the landing page.
 *
 * @param props.variant  Which button was clicked:
 *   'load_demo'   → "Load demo model" (landing hero or footer link)
 *   'open_file'   → "Open an IFC file" (landing hero primary CTA)
 *   'github'      → any GitHub link on the landing page
 *   'learn_more'  → "Learn more" / scroll-to-features
 */
export function trackLandingCtaClicked(props: {
  variant: 'load_demo' | 'open_file' | 'github' | 'learn_more'
}): void {
  track('landing_cta_clicked', props)
}

/**
 * User submitted the email subscription form on the landing page.
 *
 * @param props.source         Which form placement fired (e.g. 'landing_footer')
 * @param props.already_subscribed  true if the address was already in the list
 * @param props.locale         Browser language at submission time
 */
export function trackEmailCaptured(props: {
  source:              string
  already_subscribed:  boolean
  locale:              string
}, lead?: LeadProps): void {
  track('email_captured', props)
  // Every email form is a lead: one funnel event across all surfaces. A form
  // with its own surface (delivery control) sends that one instead, never both.
  track('lead_submitted', lead ? { source: props.source, ...lead } : { surface: 'email_capture', source: props.source })
}

/** What an email form adds to its single `lead_submitted`. */
export type LeadProps =
  | { surface: 'delivery_control' | 'delivery_demo'; topic?: string; category?: string; role?: string }
  | {
      /** The struggle notice: a heavy model this device could not handle well. */
      surface: 'perf_struggle'
      trigger: string; fps: number | null; load_s: number | null; size_mb: number | null; device_memory: number | null
    }
  | {
      /** The pain card after a failing check (Health Score or IDS). */
      surface: 'pain_validation'
      kind: 'ids_fail' | 'score_low'; score: number
    }
  | {
      /** The founder-list block on the home page (January 2027 waitlist). */
      surface: 'home_founder'
    }

/**
 * Every notice that offers something paid, whatever it is about
 * (lib/honey/offer-gate.ts). `plan`: who saw it. `billing`: payments were open.
 */
export function trackPaidNotice(
  action: 'shown' | 'clicked' | 'dismissed',
  props: { moment: PaidMoment; billing: boolean; plan: 'anonymous' | 'free' },
): void {
  track(`paid_notice_${action}`, props)
}

/**
 * Fake-door click on a paid plan, credit pack or feature that is not on sale
 * yet. Measures purchase intent before any backend exists.
 */
export function trackPricingIntent(props: {
  kind:     'plan' | 'pack' | 'feature'
  item:     string
  surface:  'landing_pricing' | 'score_upsell' | 'workspace_soon' | 'plans_page'
  billing?: 'monthly' | 'yearly'
  score?:   number
}): void {
  track('pricing_intent', props)
}

// ── Attribution / personalized invites ────────────────────────────────────────

/**
 * Register the entry-source super-properties so EVERY subsequent event
 * (file_opened → validation_completed → share_report_clicked, …) is
 * automatically attributed to the outreach that brought the visitor in — no
 * per-event changes needed.
 *
 * Cookieless: PostHog persistence is 'memory', so these live only for the page
 * session, consistent with the product's no-tracking-cookie posture. Called
 * once, on first load, by attribution.ts. Undefined/empty values are dropped so
 * we never register a blank super-property.
 */
export function registerEntrySource(props: {
  entry_source:       string
  entry_segment?:     string
  entry_source_kind?: string
}): void {
  if (!_initialized || _optedOut) return
  const clean = Object.fromEntries(
    Object.entries(props).filter(([, v]) => v != null && v !== ''),
  )
  posthog.register(clean)
}

/**
 * Register where the visit came from (a fixed referrer category, never the raw
 * referrer) and the path of our site it first landed on, as super-properties
 * on every later event. See captureEntryReferrer in attribution.ts.
 */
export function registerEntryReferrer(props: {
  entry_referrer:     string
  entry_landing_path: string
}): void {
  if (!_initialized || _optedOut) return
  posthog.register(props)
}

/**
 * The app was opened from a personalized invite link (?ref=/?invite=/ /i/<code>).
 * Top of the outreach funnel: invite_link_opened → file_opened →
 * validation_completed → share_report_clicked, broken down by entry_source.
 *
 * @param props.code     The opaque invite/campaign tag (never PII).
 * @param props.segment  Audience segment, if resolved (Phase 1 registry).
 * @param props.source   Source kind, if resolved ('linkedin' | 'medium' | …).
 */
export function trackInviteLinkOpened(props: {
  code:     string
  segment?: string
  source?:  string
}): void {
  track('invite_link_opened', props)
}

/**
 * The post-aha Mom-Test nudge was shown to an invited visitor (once per session,
 * after their first validation run). Measures whether the prompt is reaching the
 * people we hand-invited, the segment we reached, and — paired with
 * share_report_clicked — whether posing the question moves the loop.
 */
export function trackInviteFeedbackPrompted(props: {
  segment?: string
}): void {
  track('invite_feedback_prompted', props)
}

/** The visitor dismissed the Mom-Test nudge (vs. leaving it / acting on it). */
export function trackInviteFeedbackDismissed(props: {
  segment?: string
}): void {
  track('invite_feedback_dismissed', props)
}

// ── Activation funnel ─────────────────────────────────────────────────────────

/**
 * SPA route transition — fires a virtual pageview for each in-app navigation.
 * PostHog only captures one real pageview on load; this covers viewer/report entry.
 * Do NOT fire for the initial 'landing' route (PostHog's capture_pageview covers it).
 */
export function trackRouteChanged(props: {
  to:   'viewer' | 'report'
  from: 'landing' | 'viewer' | 'report' | 'blog' | 'privacy' | 'terms' | 'verify' | 'welcome' | 'ebook' | 'msp' | 'twin' | 'sketch' | 'signin' | 'signup' | 'connect' | 'account' | 'dashboard' | 'admin' | 'feedbackAdmin' | 'call' | 'workspace' | 'plans' | 'deliver' | 'clientPage' | 'unsubscribe' | 'delivery' | 'billingReturn'
}): void {
  track('route_changed', props)
}

/**
 * User opened an IFC file (drag-drop, upload dialog, or demo auto-load).
 *
 * @param props.source    'demo' = demo file auto-loaded from the landing CTA
 *                        'upload' = user picked a file via the upload dialog
 *                        'drag'   = user dragged a file onto the upload overlay
 */
export function trackFileOpened(props: {
  file_size_mb:  number
  element_count: number
  source:        'demo' | 'upload' | 'drag'
  from_cache:    boolean
}): void {
  track('file_opened', props)
}

/**
 * ValidationPanel became visible immediately after a model finished loading.
 * Funnel step: file_opened → validation_panel_opened → validation_completed.
 * Because the panel auto-opens on every model load, a session-level drop in
 * this event (vs file_opened) signals an edge-case where the panel isn't shown.
 */
export function trackValidationPanelOpened(props: {
  /** 'auto' = opened automatically by onModelLoaded; 'manual' = user toggled */
  trigger: 'auto' | 'manual'
}): void {
  track('validation_panel_opened', props)
}

/**
 * A validation run finished and its results are now visible in the panel.
 * Fire every time — if a user runs validation multiple times that's a power-user signal.
 *
 * @param props.top_rule  Rule ID with the highest issue count (or null if zero issues)
 */
export function trackValidationCompleted(props: {
  error_count:   number
  warning_count: number
  info_count:    number
  quality_score: number
  duration_ms:   number
  top_rule:      string | null
}): void {
  noteFeedbackSignal('validated')
  track('validation_completed', props)
}

// ── Project memory (T-392) ────────────────────────────────────────────────────
// Numbers only: never file names, project names or rule details.

export function trackSnapshotSaved(props: { n_in_project: number; store: 'local' | 'account' }): void {
  track('history_snapshot_saved', props)
}

export function trackTrendShown(props: { delta: number; new_version: boolean; runs: number }): void {
  track('history_compare_shown', props)
}

// Honey funnel (T-403): typed helpers live in `src/lib/honey/events.ts`; this
// bridge keeps them behind the same opt-out, bot filter and spend guard.
export function trackHoneyEvent(event: string, properties?: Record<string, unknown>): void {
  track(event, properties)
}

/** /welcome (T-440): the first thing a new account chose to do. */
export function trackWelcomeIntent(props: { intent: 'validate' | 'compare' | 'send'; signed_in: boolean }): void {
  track('welcome_intent_selected', props)
}

export function trackReturnSession(props: { days_since_last: number }): void {
  track('return_session', props)
}

/**
 * First time a user selects an element in the 3D scene during a session.
 * This is the real "aha moment" — passive loading is not engagement, clicking is.
 * Call once per session using a session-scoped ref to avoid duplicate fires.
 */
export function trackViewerFirstInteraction(): void {
  track('viewer_first_interaction')
}

// ── Demo engagement ───────────────────────────────────────────────────────────

/**
 * Demo gallery modal was opened. Distinct from actually loading a model —
 * lets us measure gallery drop-off separately from the quick-launch path.
 */
export function trackDemoGalleryOpened(): void {
  track('demo_gallery_opened')
}

/**
 * User picked a specific model in the demo gallery (fires before download starts).
 *
 * @param props.model_id   Stable model identifier from demo-models/models.ts
 * @param props.category   Model category (e.g. 'Residential', 'MEP')
 * @param props.size_mb    File size in MB
 */
export function trackDemoModelSelected(props: {
  model_id: string
  category: string
  size_mb:  number
}): void {
  track('demo_model_selected', props)
}

// ── Active engagement ─────────────────────────────────────────────────────────

/**
 * User navigated to an issue in the 3D scene via the "View" button.
 * Distinguishes passive validation runs from active problem-solving sessions.
 *
 * @param props.rule_id   The rule that produced the issue
 * @param props.severity  Issue severity
 */
export function trackIssueViewed(props: {
  rule_id:  string
  severity: 'error' | 'warning' | 'info'
}): void {
  track('issue_viewed', props)
}

/**
 * A row of the "Fix this first" summary (the three rules costing the most
 * points) was clicked: 'jump' opens the rule's group, 'batch' opens the
 * "Fix all N" rename preview. issue_viewed only counts the per-element
 * "View" button, so without this the summary — the step between the score and
 * any fix — was invisible in the funnel.
 */
export function trackFixFirstClicked(props: {
  rule_id:  string
  /** 1–3, top row first. */
  position: number
  action:   'jump' | 'batch' | 'show3d'
  /** Score points the rule costs, rounded. */
  points:   number
}): void {
  track('fix_first_clicked', props)
}

/**
 * User applied a fix to a validation issue.
 *
 * @param props.rule_id   The rule that produced the fixed issue
 * @param props.fix_type  How the fix was applied:
 *   'auto_fix'   → single-issue auto-fix button
 *   'batch_guid' → "Fix N" batch button for all GUID issues
 *   'name_edit'  → inline rename via the edit field
 *   'batch_name' → "Fix all N" batch rename (duplicate / empty names), once per apply
 *
 * The batch fields are counts and flags only. `pattern_tokens` names the
 * tokens used, sorted — the pattern text itself can carry project names and
 * is never sent.
 */
export function trackIssueFixApplied(props: {
  rule_id:  string
  fix_type: 'auto_fix' | 'batch_guid' | 'name_edit' | 'batch_name'
  /** Elements renamed. */
  count?:          number
  /** Issues the batch clears (keep-first renames fewer elements than it clears). */
  cleared?:        number
  model_count?:    number
  keep_first?:     boolean
  pattern_edited?: boolean
  /** Sorted token names, e.g. 'class,n,storey'. */
  pattern_tokens?: string
  /** Any affected model is a gallery demo. */
  is_demo?:        boolean
}): void {
  track('issue_fix_applied', props)
}

/**
 * The fixed file from a batch rename was exported and re-validated in
 * isolation. Fired once per batch, when every model's check has settled.
 * Scores are the measured ones (or the predicted ones when status is not 'ok').
 */
export function trackFixRevalidated(props: {
  rule_id:      string
  fix_type:     'batch_name'
  count:        number
  score_before: number
  score_after:  number
  resolved:     number
  added:        number
  duration_ms:  number
  model_count:  number
  status:       'ok' | 'error' | 'stale'
  /**
   * The export wrote the header from the user's export settings, which changed
   * the header-only checks: resolved/added count those too, not only the rename.
   */
  header_changed?: boolean
}): void {
  track('fix_revalidated', props)
}

/**
 * User explicitly switched the active validation profile.
 * Power-user signal — profile-switchers have significantly higher intent.
 *
 * @param props.profile_id  The newly selected profile ID, or null when cleared
 */
export function trackValidationProfileChanged(props: {
  profile_id: string | null
}): void {
  track('validation_profile_changed', props)
}

// ── Feature adoption ──────────────────────────────────────────────────────────

/**
 * User applied a batch GUID fix (auto-fix all duplicate/invalid GUIDs).
 * Kept for historical compatibility — also fires issue_fix_applied(batch_guid).
 */
export function trackGuidFixed(props: { guid_count: number }): void {
  track('guid_fixed', props)
}

/**
 * User initiated an IFC or GLB export.
 *
 * @param props.format       'ifc' = corrected IFC binary | 'glb' = visible geometry
 * @param props.model_count  How many models were in the scene at export time
 * @param props.source       Where the export started. Absent on events from
 *                           before the field existed (all from the export dialog).
 */
export function trackExportClicked(props: {
  format:      'ifc' | 'glb' | 'earth_kmz' | 'earth_glb'
  model_count: number
  source?:     'export_modal' | 'toolbar' | 'batch_fix'
}): void {
  noteFeedbackSignal('exported')
  track('export_clicked', props)
}

/**
 * A secondary product feature was activated.
 * One generic event + feature property scales cleanly as new tools are added.
 *
 * @param props.feature  Which feature was used:
 *   'bcf_import'          → BCF file imported into validation panel
 *   'bcf_export'          → BCF file exported from validation panel
 *   'report_export_json'  → validation report exported as JSON
 *   'report_export_csv'   → validation report exported as CSV
 *   'report_export_cert'  → validation certificate exported
 *   'report_export_delivery' → client-side delivery report exported (F5)
 *   'multi_model'         → second model loaded into the scene
 *   'measurement'         → measurement tool activated
 *   'section_plane'       → clip/section plane created
 *   'floor_plan'          → 2D floor plan view opened
 *   'takeoff'             → quantity takeoff computed
 *   'measure_report'      → measurement report (PDF) made
 *   'ebook_download'      → the /ebook lead magnet PDF was downloaded
 *   'batch_fix_preview'   → the batch rename preview dialog opened
 *
 * Blog discovery (never carries search text — only its length and result count)
 *   blog_post_opened       → an article opened from a blog surface (`from` says which)
 *   blog_topic_opened      → a topic hub page opened
 *   blog_search            → a search settled (debounced) with its result count
 *   blog_tool_clicked      → a tool CTA clicked from the blog
 *   blog_cta_viewed        → a topic CTA on a post scrolled into view (topic, position)
 *   blog_cta_clicked       → a topic CTA clicked (target: viewer | plans)
 *   lead_submitted         → a blog lead form accepted (topic, role; never PII)
 *   foldable_report        → "did the split work?" answered in the foldable article
 *   dual_screen_active     → a split in use, once per page load
 */
export function trackFeatureUsed(props: {
  feature:
    | 'bcf_import'
    | 'bcf_export'
    | 'report_export_json'
    | 'report_export_csv'
    | 'report_export_cert'
    | 'report_export_delivery'
    | 'multi_model'
    | 'measurement'
    | 'section_plane'
    | 'floor_plan'
    | 'takeoff'
    | 'measure_report'
    | 'copy_for_ai'
    | 'bcf_create_topic'
    | 'ebook_download'
    | 'batch_fix_preview'
    | 'validation_only'
    | 'drawing_import'
    | 'drawing_generate'
    | 'drawing_export'
    | 'drawing_dwg_refused'
    | 'drawing_export_all'
    | 'drawing_scene_stack'
    | 'drawing_sheet_set'
    | 'drawing_scan_slice'
    | 'drawing_compare'
    | 'federation_save'
    | 'federation_open'
    | 'federation_compare'
    | 'meeting_item'
    | 'meeting_minutes'
    | 'meeting_presenter'
    | 'meeting_agenda'
  /** Bucketed model count only — never names, hashes or sizes. */
  models?: '2' | '3-5' | '6-10' | '11+'
  /** federation_open only: which door opened it. */
  source?: 'file' | 'drop' | 'library'
  /** federation_compare only: bucketed counts per status — never names. */
  changed?: '0' | '1' | '2-5' | '6+'
  added?: '0' | '1' | '2-5' | '6+'
  removed?: '0' | '1' | '2-5' | '6+'
}): void {
  const signal = FEATURE_SIGNAL[props.feature]
  if (signal) noteFeedbackSignal(signal)
  track('feature_used', props)
}

// ── Federation coordination check + clash ───────────────────────────────────
// Counts only — never file names, coordinates or element ids.

export function trackFederationAlignmentChecked(props: { models: number; issues: number }): void {
  track('federation_alignment_checked', { models: props.models, issues: props.issues })
}

export function trackClashRun(props: { pairs: number; elements: number; clashes: number; ms: number }): void {
  track('clash_run', { pairs: props.pairs, elements: props.elements, clashes: props.clashes, ms: Math.round(props.ms) })
}

export type ClashGateSurface = 'panel_list' | 'panel_export' | 'federation_summary'

/** A free run of clash detection: the counts are real, the list is a preview. */
export function trackClashPreviewRun(props: { surface: 'panel' | 'federation_summary'; issues: number; clashes: number; ms: number }): void {
  track('clash_preview_run', { surface: props.surface, issues: props.issues, clashes: props.clashes, ms: Math.round(props.ms) })
}

export function trackClashGateShown(props: { surface: ClashGateSurface; hidden: number }): void {
  track('clash_gate_shown', { surface: props.surface, hidden: props.hidden })
}

export function trackClashLead(props: { surface: ClashGateSurface }): void {
  track('clash_lead', { surface: props.surface })
}

export function trackClashExported(props: { format: 'bcf' | 'bcf3' | 'csv' | 'report' }): void {
  track('clash_exported', { format: props.format })
}

// ── Data integration ─────────────────────────────────────────────────────────
// INV-5: categories and bucketed counts only — never file names, sizes, URLs
// or coordinates. `data_added` means "handed to a loader or the IFC review",
// not "loaded"; a scene file reloads the page, so its event is best-effort.

export type AddDataFrom = 'toolbar' | 'open_menu' | 'mobile' | 'upload_dialog' | 'search'

/**
 * The search box. What was chosen, by kind and by command id from our own
 * catalogue; `typed` says whether there was a query. Never the query itself,
 * an element's name or an address (INV-5).
 */
export function trackSmartSearch(props: {
  outcome: 'command' | 'elements' | 'element' | 'sun' | 'place' | 'openUrl' | 'rename' | 'basemap' | 'layer' | 'issues' | 'fix' | 'no_results' | 'abandoned'
  command?: CommandId
  rank?: number
  typed: boolean
}): void {
  track('smart_search', props)
}
export type DataVia = 'drop' | 'hub' | 'menu'
export type DataKindEvent = 'ifc' | 'pointcloud' | 'mesh' | 'video' | 'layers' | 'scene' | 'ids'
export type FileCountBucket = '1' | '2-5' | '6+'

export function fileCountBucket(n: number): FileCountBucket {
  if (n <= 1) return '1'
  return n <= 5 ? '2-5' : '6+'
}

export function trackAddDataOpened(props: { from: AddDataFrom }): void {
  track('add_data_opened', { from: props.from })
}

export function trackDataAdded(props: { kind: DataKindEvent; via: DataVia; files: FileCountBucket }): void {
  track('data_added', { kind: props.kind, via: props.via, files: props.files })
}

export function trackDataRefused(props: {
  reason: 'proprietary' | 'unsupported' | 'flag_off'
  via: DataVia
}): void {
  track('data_refused', { reason: props.reason, via: props.via })
}

// ── GIS / Map mode ────────────────────────────────────────────────────────────
// INV-5 (privacy): these events NEVER carry coordinates, addresses, EPSG values
// tied to a location, or file names — only categorical flags.

/** Map mode successfully enabled. */
export function trackMapModeEnabled(props: {
  georef_status: 'unknown' | 'extracting' | 'found' | 'partial' | 'none' | 'invalid'
  source:        'ifc' | 'manual'
}): void {
  noteFeedbackSignal('map')
  track('map_mode_enabled', props)
}

/**
 * The map panel was opened, and from where: the top-level toolbar button or
 * the Tools menu. Measures whether the map is found at all.
 */
export function trackMapPanelOpened(props: { via: 'toolbar' | 'tools_menu' }): void {
  track('map_panel_opened', props)
}

/**
 * The look of the map's context changed (Simple / Detailed / Presentation).
 * `auto` = stepped down by the frame-time guard, not chosen by the user.
 * `from_link` = the visit arrived with a `?map=` deep link.
 */
export function trackMapDetailChanged(props: { level: 'simple' | 'detailed' | 'showcase'; auto: boolean; from_link: boolean }): void {
  track('map_detail_changed', props)
}

/** Map mode disabled (duration in whole seconds). */
export function trackMapModeDisabled(props: { duration_s: number }): void {
  track('map_mode_disabled', props)
}

/** Base layer switched. */
export function trackMapLayerChanged(props: {
  layer: 'osm' | 'opentopomap' | 'esri-imagery' | 'eox-s2' | 'gibs' | 'custom' | `vt-${string}` | `nat-${string}`
}): void {
  track('map_layer_changed', props)
}

/** A manual placement was saved for the current file. */
export function trackMapPlacementSaved(props: { source: 'ifc' | 'manual' }): void {
  track('map_placement_saved', props)
}

/** 3D terrain patch toggled. */
export function trackMapTerrainToggled(props: { enabled: boolean }): void {
  track('map_terrain_toggled', props)
}

/** Georeferencing extraction finished (quality telemetry for the ladder). */
export function trackMapGeorefExtracted(props: {
  status:   'found' | 'partial' | 'none' | 'invalid' | 'unknown'
  rung:     1 | 2 | 3 | 4 | 5 | null
  has_epsg: boolean
}): void {
  track('map_georef_extracted', props)
}

/** Something in map mode failed (stage-level only, no details). */
export function trackMapError(props: { stage: 'enable' | 'extract' | 'terrain' | 'tiles' | 'buildings' }): void {
  track('map_error', props)
}

// ── IDS (Information Delivery Specification) ───────────────────────────────────
// Funnel: ids_file_loaded → ids_check_started → ids_check_completed → ids_export.
// Privacy: categorical counts only — never file names, element names, or values.

/** A buildingSMART .ids file was parsed and loaded (before any run). */
export function trackIdsFileLoaded(props: {
  spec_count:  number
  facet_count: number
}): void {
  track('ids_file_loaded', props)
}

/** An IDS check run started against the active model. */
export function trackIdsCheckStarted(props: {
  spec_count: number
}): void {
  track('ids_check_started', props)
}

/** An IDS check finished and results are available. Fires on every run. */
export function trackIdsCheckCompleted(props: {
  score:         number
  spec_count:    number
  failed_specs:  number
  duration_ms:   number
  model_mb:      number
  model_schema:  string | null
}): void {
  noteFeedbackSignal('ids')
  track('ids_check_completed', props)
}

/** An IDS check was cancelled mid-run. */
export function trackIdsCheckCancelled(): void {
  track('ids_check_cancelled')
}

/** IDS results were exported (P6). */
export function trackIdsExport(props: {
  format: 'json' | 'csv' | 'html' | 'bcf'
}): void {
  track('ids_export', props)
}

// ── Sun & Moon study ──────────────────────────────────────────────────────────
// INV-5: never coordinates, never timestamps of the study, never preset names.

/** Sun study enabled (data provenance only — the #1 correctness signal). */
export function trackSolarEnabled(props: {
  location_source: 'ifc' | 'map' | 'manual' | 'default'
  north_source:    'ifc' | 'assumed'
}): void {
  track('solar_enabled', props)
}

export function trackSolarDisabled(props: { duration_s: number }): void {
  track('solar_disabled', props)
}

export function trackSolarPresetSaved(): void {
  track('solar_preset_saved')
}

export function trackSolarPresetApplied(): void {
  track('solar_preset_applied')
}

export function trackSolarMoonToggled(props: { enabled: boolean }): void {
  track('solar_moon_toggled', props)
}

export function trackSolarError(props: { stage: 'enable' | 'location' }): void {
  track('solar_error', props)
}

/**
 * A solar analysis run finished. Categories only: which metric was on screen,
 * the period kind, where the weather came from and whether a link started it.
 */
export function trackSolarAnalysisCompleted(props: {
  metric: 'sunHours' | 'probableSun' | 'irradiation' | 'skyView' | 'passive'
  period: 'day' | 'range' | 'year'
  // The era5_ names stay so the counts go on: since 2027 they are the hours of NASA POWER.
  weather: 'era5_hourly' | 'era5_typical' | 'epw' | 'clearness' | 'clear'
  from_link: boolean
}): void {
  track('solar_analysis_completed', props)
}

/** A weather file was read for the solar analysis (never its name or place). */
export function trackSolarWeatherFileLoaded(props: { format: 'epw' | 'zip'; far_from_site: boolean }): void {
  track('solar_weather_file_loaded', props)
}

// ── Virality ──────────────────────────────────────────────────────────────────

// Raw load messages may embed the file name, so analytics only ever get one of
// these fixed tokens (or 'other'). They tell apart what code@phase cannot:
// a main-thread allocation failure, a WASM trap, a lost GPU, a JS bug.
const ERROR_KIND_TOKENS: ReadonlyArray<[RegExp, string]> = [
  [/out of memory|allocation failed|Cannot enlarge memory|Aborted\(OOM\)/i, 'oom'],
  [/Invalid (typed )?array length/i, 'array-length'],
  [/memory access out of bounds/i, 'oob'],
  [/unreachable/i, 'wasm-unreachable'],
  [/Aborted\(/i, 'wasm-abort'],
  [/context lost|CONTEXT_LOST/i, 'gpu-lost'],
  [/Maximum call stack/i, 'stack-overflow'],
  [/RangeError/, 'range-error'],
  [/TypeError/, 'type-error'],
  [/RuntimeError/, 'runtime-error'],
]

/** Sanitised failure class of a raw load message (safe to send to analytics). */
export function errorKindOf(message: string): string {
  for (const [re, kind] of ERROR_KIND_TOKENS) if (re.test(message)) return kind
  return 'other'
}

/**
 * IFC file failed to load (parser error, unsupported schema, OOM, etc.).
 * Without this you are blind to your real parse failure rate.
 *
 * @param props.error_msg     Short error string (never a full stack trace or file path)
 * @param props.file_size_mb  Size of the file whose load failed. Correlating
 *   failures with size is what tells us where the real in-browser ceiling is
 *   (memory-bound parse failures) — a decision input, never PII.
 */
export function trackFileOpenFailed(props: {
  error_msg:     string
  file_size_mb?: number
  /** Allowlisted failure token from errorKindOf — never the raw message. */
  error_kind?:   string
  /** Scene-setup step that failed (setupStepOf), when the failure was in setup. */
  setup_step?:   string
}): void {
  track('file_open_failed', props)
}

/**
 * User generated a shareable validation report URL.
 * This is a distribution signal — someone is about to share the tool with a client.
 */
export function trackShareReportClicked(): void {
  noteFeedbackSignal('shared')
  track('share_report_clicked')
}

/**
 * A shared report link was opened (SharedReportView mounted).
 * Completes the virality loop: share_report_clicked → report_viewed.
 *
 * @param props.issue_count  Number of issues in the shared report
 * @param props.score        Health score in the shared report
 */
export function trackReportViewed(props: {
  issue_count: number
  score:       number
}): void {
  track('report_viewed', props)
}

// ── Conformance funnel (F1) ──────────────────────────────────────────────────
// INV-5: categorical/numeric props only — never PII, file names, cert/file
// hashes or profile ids. The commercial gate is measured server-side (KV);
// these events only inform product decisions and undercount by design.

/**
 * A verifiable certificate was issued (Worker signed the payload).
 *
 * @param props.deduplicated     The Worker returned an already-issued certificate
 * @param props.rules_evaluated  How many rules the certified run covered
 * @param props.profile_kind     Coarse profile category — never the profile id/name
 */
export function trackCertificateIssued(props: {
  deduplicated:    boolean
  rules_evaluated: number
  profile_kind:    'default' | 'custom' | 'eir'
}): void {
  track('certificate_issued', props)
}

/**
 * A /verify visitor ran the local (client-side) signature check.
 *
 * @param props.signature_result  Outcome of the in-browser verification
 */
export function trackCertificateVerifiedView(props: {
  signature_result: 'valid' | 'invalid' | 'unknown_key' | 'revoked'
}): void {
  track('certificate_verified_view', props)
}

// ── Pro funnel (F2) ──────────────────────────────────────────────────────────
// INV-5 as always: no email, no Clerk ids, no Stripe ids in any event.

/**
 * The last Pro entry point or upsell the user went through, so the checkout
 * event can say WHERE the intent to pay came from. Module state, not storage:
 * the checkout starts in the same page.
 */
let lastProSource: string | null = null

/** A Pro/account entry point was clicked (which one, never who). */
export function trackProEntryClick(props: {
  source: 'toolbar' | 'export_modal' | 'profile_modal' | 'landing'
}): void {
  lastProSource = props.source
  track('pro_entry_click', props)
}

export function trackProUpsellShown(props: {
  trigger: 'api_keys' | 'rulesets' | 'history' | 'landing' | 'manual'
}): void {
  lastProSource = `upsell_${props.trigger}`
  track('pro_upsell_shown', props)
}

/** A call to action on /dashboard. `state` is the page variant the user saw
 *  (anonymous, free_empty, free_active, pro, team, past_due); no personal data. */
export function trackDashboardCta(props: {
  cta: 'sign_in' | 'open_viewer' | 'checkout' | 'compare_plans' | 'call' | 'feature_request' | 'billing_portal' | 'team_upsell' | 'locked_feature' | 'view_certificate'
  state: 'anonymous' | 'free_empty' | 'free_active' | 'pro' | 'team' | 'past_due'
}): void {
  if (props.cta === 'checkout' || props.cta === 'locked_feature' || props.cta === 'team_upsell') lastProSource = 'dashboard'
  track('dashboard_cta_clicked', props)
}

/** Where a signed-in user tapped "Reserve Pro" while billing is off. No email, no ids (INV-5). */
export type ProReserveSurface = 'account' | 'dashboard' | 'welcome' | 'honey'

export function trackProReserveClicked(props: { surface: ProReserveSurface }): void {
  track('pro_reserve_clicked', props)
}

/** A signed-in user hit Pro checkout while billing is off and joined the Pro waitlist. */
export function trackWaitlistJoined(props: { source: 'pro_checkout' }): void {
  track('waitlist_joined', props)
}

// The buy page (/billing/buy). Plan and billing period only: no email, company or ids.
export type CheckoutPlan = 'pro' | 'project' | 'report' | 'api'
/** 'once' = the certified report, which has no subscription. */
export type CheckoutInterval = 'month' | 'year' | 'once'
export type CheckoutBlockedReason = 'company_required' | 'conflict' | 'forbidden' | 'orgs_unavailable' | 'rate_limited' | 'claim_available'
  | 'payment_pending' | 'payment_processing' | 'contact_support' | 'error'

/** The buy page was opened from a paid notice (`from` in its URL). */
export function noteCheckoutSource(from: string | null): void {
  if (from && /^[a-z_]{1,24}$/.test(from)) lastProSource = `notice_${from}`
}

/** The buy page was seen, once per plan, when it is known whether there is a session. */
export function trackCheckoutPageViewed(props: { plan: CheckoutPlan; interval: CheckoutInterval; signed_in: boolean }): void {
  track('checkout_page_viewed', props)
}

/** The buyer wanted to continue and was sent to sign in first. */
export function trackCheckoutSigninRequired(props: { plan: CheckoutPlan }): void {
  track('checkout_signin_required', props)
}

/** The attempt did not reach Stripe. 'error' includes payments being switched off. */
export function trackCheckoutBlocked(props: { plan: CheckoutPlan; reason: CheckoutBlockedReason }): void {
  track('checkout_blocked', props)
}

/** `guest`: paying without an account. */
export function trackCheckoutStarted(props: { plan: CheckoutPlan; interval: CheckoutInterval; guest: boolean }): void {
  track('checkout_started', { ...props, source: lastProSource ?? 'unknown' })
}

/** Pro bought without an account was put on one. */
export function trackGuestClaimed(): void {
  track('guest_claimed')
}

export type GuestClaimFailure = 'different_email' | 'already_claimed' | 'conflict' | 'rate_limited' | 'signed_out' | 'error'

/** The purchase could not be put on this account. The reason only: no email, session or token. */
export function trackGuestClaimFailed(props: { reason: GuestClaimFailure }): void {
  track('guest_claim_failed', props)
}

/**
 * Fake door: a large file failed in the browser and the user asked for server
 * processing, which does not exist yet. Size only — never the file name.
 */
export type ServerProcessingSource = 'failure' | 'precheck'

export function trackServerProcessingInterest(props: { file_size_mb: number; source?: ServerProcessingSource; step?: 'email_left' }): void {
  noteFeedbackSignal('large_file')
  track('server_processing_interest', props)
}

/**
 * The performance monitor saw this device struggle with a model (low FPS,
 * slow load, heap near its limit, GPU context lost, memory failure). Numbers
 * only — never the file name. Fired once per trigger kind per session; it is
 * the demand signal for streamed loading, shown or not.
 */
export type PerfStruggleProps = {
  trigger: string
  fps: number | null; load_s: number | null; size_mb: number | null; heap_pct: number | null
  device_memory: number | null; cores: number | null; is_mobile: boolean
}

export function trackPerfStruggleDetected(props: PerfStruggleProps): void {
  noteFeedbackSignal('large_file')
  track('perf_struggle_detected', props)
}

/** The struggle notice was shown / dismissed / its early-access CTA used. */
export function trackPerfNotice(
  step: 'shown' | 'dismissed' | 'cta_clicked',
  props: { trigger: string; dont_show_again?: boolean; action?: 'email_focus' | 'email_left' | 'hide_categories' | 'section_box' },
): void {
  track(`perf_notice_${step}`, props)
}

/** The server-processing door was shown (exposure; no file name). */
export function trackServerProcessingOffered(props: { file_size_mb: number; source?: ServerProcessingSource }): void {
  track('server_processing_offered', props)
}

/** The "what would help you most" form opened. `source` = entry point, never PII. */
export function trackFeatureRequestOpened(props: { source: string; signed_in: boolean }): void {
  track('feature_request_opened', props)
}

/**
 * An anonymous visitor picked an answer and pressed Send, before signing in.
 * Counted even if they never sign in — the choice only, no text, no identity.
 */
export function trackFeatureRequestChosen(props: { feature: string; source: string; signed_in: boolean }): void {
  track('feature_request_chosen', props)
}

/**
 * A feature request was sent. The choice and the buying signals only — never
 * the free text, the tool name or anything that identifies the user.
 */
export function trackFeatureRequestSubmitted(props: {
  feature: string
  source: string
  detailed: boolean
  frequency: string
  today: string
  payer: string
  beta: boolean
  call: boolean
  /** They described a concrete last time (length only is never sent). */
  has_case: boolean
}): void {
  track('feature_request_submitted', props)
}

/**
 * Steps between "chosen" and "submitted", and after it, so the funnel shows
 * where people stop: the sign-in screen, its button, the draft coming back,
 * an answer to Joel's reply, the call booking link.
 */
export function trackFeatureRequestStep(props: {
  step: 'signin_shown' | 'signin_continue' | 'signin_later' | 'resumed' | 'answered' | 'booking_opened' | 'call_booked' | 'call_cancelled'
  feature?: string
  source?: string
}): void {
  track('feature_request_step', props)
}

/** The in-viewer "what would help you most?" card: shown, an option chosen, or dismissed. */
export function trackFeatureRequestNudge(props: { action: 'shown' | 'chosen' | 'dismissed'; options: string }): void {
  track('feature_request_nudge', props)
}

/** A signed-in user was told one of their requests moved (status or reply). */
export function trackFeatureRequestUpdateSeen(props: { count: number; opened: boolean }): void {
  track('feature_request_update', props)
}

/** Fired client-side when the post-checkout entitlement poll confirms the plan. */
export function trackCheckoutCompleted(props: { plan: string }): void {
  track('checkout_completed', props)
}

/** F5 COBie export — counts only, never file names or row content. */
export function trackCobieExported(props: {
  rows: number
  components: number
  spaces: number
}): void {
  noteFeedbackSignal('exported')
  track('cobie_exported', props)
}

/** F5-02 delivery report — counts only, never file names or issue content. */
export function trackDeliveryReportGenerated(props: {
  errors: number
  warnings: number
  rules_evaluated: number
}): void {
  noteFeedbackSignal('exported')
  track('delivery_report_generated', props)
}

/**
 * A /verify visitor deep-verified a certificate against the actual file
 * (F1.5): re-hash of the dropped bytes, or a full local engine re-run.
 * INV-5: level + outcome only — never the hash, never the file name.
 *
 * @param props.level   'hash' = bytes re-hashed; 'rerun' = engine re-executed
 * @param props.result  Whether the check matched the certified values
 */
export function trackCertificateDeepVerified(props: {
  level:  'hash' | 'rerun'
  result: 'match' | 'mismatch'
}): void {
  track('certificate_deep_verified', props)
}

// ── Blog discovery ────────────────────────────────────────────────────────────
// Which blog surfaces actually move readers deeper, measured rather than
// guessed. Search events never include the query itself: typed text can carry
// project or client names.

export type BlogSurface =
  | 'finder' | 'whats_new' | 'library' | 'continue'
  | 'topic_hub' | 'lab' | 'related_end' | 'related_inline' | 'footer'

export function trackBlogPostOpened(props: { from: BlogSurface; lang: string; position?: number }): void {
  track('blog_post_opened', props)
}

export function trackBlogTopicOpened(props: { topic: string; from: BlogSurface | 'breadcrumb'; lang: string }): void {
  track('blog_topic_opened', props)
}

/** A "what do you need to solve?" option picked on the blog index. `journey` is a fixed id. */
export function trackBlogFinderUsed(props: { journey: string; lang: string }): void {
  track('blog_finder_used', props)
}

export function trackBlogSearch(props: { query_length: number; results: number; lang: string }): void {
  track('blog_search', props)
}

/** Reader's answer to "was this article useful?" (BimoFeedback). Same opt-out gate as every event. */
/** Share, cite, print or AI from an article: `tool` is the button, never what was copied. */
export function trackBlogArticleTool(props: { tool: string; place: 'top' | 'end'; slug: string; lang: string }): void {
  track('blog_article_tool', props)
}

export function trackBlogFeedback(props: { slug: string; lang: string; vote: 'yes' | 'meh' | 'no' }): void {
  track('blog_feedback', props)
}

/** A topic CTA on a blog post scrolled into view, once per position per page. */
export function trackBlogCtaViewed(props: { topic: string; position: 'top' | 'mid' | 'end'; category: string; cta?: 'founder' }): void {
  track('blog_cta_viewed', props)
}

/** A topic CTA clicked: `target` is 'viewer' or 'plans'. */
export function trackBlogCtaClicked(props: { topic: string; position: 'top' | 'mid' | 'end'; category: string; target: 'viewer' | 'plans' | 'founder'; cta?: 'founder' }): void {
  track('blog_cta_clicked', props)
}

/**
 * A lead form accepted by the server (only after a successful response).
 * `surface` is the form family, `source` its placement. No name, no email.
 */
export function trackLeadSubmitted(props: {
  surface: 'blog' | 'msp_global' | 'feature_request' | 'email_capture' | 'delivery_control' | 'delivery_demo' | 'pain_validation' | 'perf_struggle' | 'pricing'
  source: string
  topic?: string; category?: string; role?: string; feature?: string
}): void {
  track('lead_submitted', props)
}

export function trackBlogToolClicked(props: { tool: string; from: BlogSurface | 'article'; lang: string }): void {
  track('blog_tool_clicked', props)
}

/** "Did it work on your device?" from the foldable article. Never a device name. */
export function trackFoldableReport(props: { verdict: string; works: boolean; segments: number; lang: string }): void {
  track('foldable_report', props)
}

/** A split actually in use, once per page load: the end of the foldable funnel. */
export function trackDualScreenActive(props: { source: string; posture: string }): void {
  track('dual_screen_active', props)
}

// ── Event page (/msp-global) ──────────────────────────────────────────────────
// Four events, enum-only. `entry` is where the visit came from (the printed QR,
// the event profile link, or neither) — never a name, address or form answer.

export type EventEntry = 'qr' | 'profile' | 'share' | 'direct'
/** Which role the visitor tapped on the page ('none' = did not pick). */
export type EventProfile = 'msp' | 'mssp' | 'logi' | 'imp' | 'isv' | 'ops' | 'none'

export function trackEventPageViewed(props: { event: string; entry: EventEntry }): void {
  track('event_page_viewed', props)
}

/** `feature`: which live feature opened ('demo' = the inline demo); an id, never content. */
export function trackEventDemoOpened(props: { event: string; entry: EventEntry; profile: EventProfile; feature: string }): void {
  track('event_demo_opened', props)
}

/** First element picked inside the event demo (session-once, guarded by the caller). */
export function trackEventDemoInteraction(props: { event: string; entry: EventEntry }): void {
  track('event_demo_interaction', props)
}

/** The contact was stored by the Worker (only fired on a confirmed 200). */
export function trackEventContactSent(props: { event: string; entry: EventEntry; profile: EventProfile; feature: string }): void {
  track('event_contact_sent', props)
}

// ── Requirements links (doc 17, M1) ──────────────────────────────────────────
// Never the title, issuer or IDS content: only which kinds of requirement the
// link carries and coarse outcomes.

/** A receiver built a requirements link. */
export function trackRequirementsLinkCreated(props: { has_score: boolean; has_ids: boolean; has_profile: boolean; has_naming?: boolean; managed?: boolean }): void {
  track('requirements_link_created', props)
}

/** A supplier opened a requirements link. */
// ── Delivery control (/delivery/) ─────────────────────────────────────────────
// Counts and booleans only: never file names, titles, issuers or IDS content.

/** A requirements package was exported as a file. */
export function trackRequirementsPackageCreated(props: { has_score: boolean; has_ids: boolean; has_naming: boolean; has_profile: boolean; source: 'builder' | 'imported_ids' | 'imported_package' }): void {
  track('requirements_package_created', props)
}

/** A submission link (/delivery/#r=…) was copied. */
export function trackSubmissionLinkCreated(props: { has_score: boolean; has_ids: boolean; has_naming: boolean }): void {
  track('submission_link_created', props)
}

/** One IFC file finished its check against a package. */
export function trackSubmissionChecked(props: { pass: boolean; role: 'supplier' | 'receiver'; batch_size: number; score_bucket: string | null; ids_pass?: boolean; naming_pass?: boolean; demo: boolean }): void {
  track('submission_checked', props)
}

/** A submission report or the receiver's summary left the browser as a file. */
export function trackSubmissionReportDownloaded(props: { format: 'html' | 'json' | 'csv' | 'pdf' | 'bcf'; scope: 'single' | 'summary'; pass?: boolean }): void {
  track('submission_report_downloaded', props)
}

/** IDS editor: a specification was added (blank, from the model, or from a template). */
export function trackIdsAuthoredSpec(props: { source: 'blank' | 'model' | 'template' | 'imported'; facet_count: number; spec_count: number }): void {
  track('ids_authored_spec', props)
}

/** IDS editor: the draft left the editor (.ids download or into the delivery package). */
export function trackIdsExported(props: { target: 'file' | 'package'; spec_count: number; facet_count: number }): void {
  track('ids_exported', props)
}

/** IDS editor: a starter template was applied. */
export function trackIdsTemplateUsed(props: { template: string }): void {
  track('ids_template_used', props)
}

export function trackRequirementsLinkOpened(props: { has_score: boolean; has_ids: boolean; valid: boolean }): void {
  track('requirements_link_opened', props)
}

/** The model got its verdict against a requirements link. */
export function trackRequirementsVerdict(props: { pass: boolean; score_bucket: string | null; naming_pass?: boolean; managed_version?: number; version_moved?: boolean }): void {
  track('requirements_verdict', props)
}

/**
 * A click in the home page's integrations section: which integration and what
 * the click did (open its docs/guide, ask to be notified, copy or switch the
 * code example). No URL, no text.
 */
export function trackLandingIntegrationClick(props: {
  integration: string
  action: 'open' | 'notify' | 'tab' | 'cta'
}): void {
  track('landing_integration_click', props)
}

// ── Revision compare (rc_*) ───────────────────────────────────────────────────
// Funnel of the guided demo link (/?compare=demo&tour=revision&ref=<code>) and
// of real use. Counts, buckets and enums only: never a file name, a GlobalId
// or an element name. `ref` is the opaque invite tag (already stripped from
// the URL and registered by attribution.ts).

export type RcSource = 'demo' | 'own' | 'link'

/** 0 · 1-10 · 11-50 · 51-200 · 201-1000 · 1001-10000 · 10000+ */
export function countBucket(n: number): string {
  if (n <= 0) return '0'
  if (n <= 10) return '1-10'
  if (n <= 50) return '11-50'
  if (n <= 200) return '51-200'
  if (n <= 1000) return '201-1000'
  if (n <= 10000) return '1001-10000'
  return '10000+'
}

/** <0.5s · 0.5-2s · 2-10s · 10-60s · 60s+ */
export function msBucket(ms: number): string {
  if (ms < 500) return '<0.5s'
  if (ms < 2000) return '0.5-2s'
  if (ms < 10000) return '2-10s'
  if (ms < 60000) return '10-60s'
  return '60s+'
}

/** The revision comparator was opened. */
export function trackRcOpened(props: { source: RcSource; ref?: string }): void {
  track('rc_opened', props.ref ? props : { source: props.source })
}

/** A diff finished: sizes as buckets, which change kinds appeared (sorted, comma-joined). */
export function trackRcDiffCompleted(props: {
  elements: number; changes: number; kinds: string[]; guid_regenerated: boolean; ms: number
}): void {
  track('rc_diff_completed', {
    elements_bucket: countBucket(props.elements),
    changes_bucket: countBucket(props.changes),
    kinds: [...new Set(props.kinds)].sort().join(','),
    guid_regenerated: props.guid_regenerated,
    ms_bucket: msBucket(props.ms),
  })
}

export function trackRcTourStarted(): void { track('rc_tour_started') }
/** `step`: the step id (fixed catalogue), never content. */
export function trackRcTourStep(props: { step: string }): void { track('rc_tour_step', props) }
export function trackRcTourCompleted(): void { track('rc_tour_completed') }
export function trackRcTourDismissed(props: { step: string }): void { track('rc_tour_dismissed', props) }
export function trackRcChangeReviewed(props: { state: 'pending' | 'reviewed' | 'affects_site' }): void { track('rc_change_reviewed', props) }
export function trackRcExport(props: { format: 'pdf' | 'xlsx' | 'bcf' }): void { track('rc_export', props) }
export function trackRcHelpClicked(props: { option: 'feedback' | 'tour' }): void { track('rc_help_clicked', props) }
export function trackRcFeedbackSent(): void { track('rc_feedback_sent') }
export function trackRcOwnFilesDropped(props: { after_demo: boolean }): void { track('rc_own_files_dropped', props) }

/**
 * Feature flag `revision-compare`. Only an explicit `false` from PostHog hides
 * the new comparator's general entry; no PostHog (blocked, opted out, local,
 * flag missing or not loaded yet) means on. The direct link ignores it.
 */
export function isRevisionCompareEnabled(): boolean {
  if (!_initialized || _optedOut) return true
  try {
    return posthog.isFeatureEnabled?.('revision-compare') !== false
  } catch {
    return true
  }
}

/** Calls back when PostHog's flags arrive (never if PostHog does not run). Returns an unsubscribe. */
export function onRevisionCompareFlag(cb: (enabled: boolean) => void): () => void {
  if (!_initialized || _optedOut || typeof posthog.onFeatureFlags !== 'function') return () => {}
  try {
    const off = posthog.onFeatureFlags(() => cb(isRevisionCompareEnabled()))
    return typeof off === 'function' ? off : () => {}
  } catch {
    return () => {}
  }
}

// ── Section views (home story) ──────────────────────────────────────────────
const _sectionsSeen = new Set<string>()

/**
 * A landing section scrolled into view. Once per section per page view (keyed
 * by path), and through the same per-session budget as every other event.
 */
export function trackSectionViewed(section: string, props?: Record<string, unknown>): void {
  const path = typeof location !== 'undefined' ? location.pathname : ''
  const key = `${path}#${section}`
  if (_sectionsSeen.has(key)) return
  _sectionsSeen.add(key)
  track('section_viewed', { section, ...props })
}

// ─── Paid ebook (T-403, D-400) ───────────────────────────────────────────────
/** Buy button on a paid ebook landing. `billing` says which path it took. */
export function trackEbookBuyClicked(props: { book: string; billing: 'on' | 'off' }): void {
  track('ebook_buy_clicked', props)
}

/** A code was redeemed. Never sends the code itself. */
export function trackEbookCodeRedeemed(props: { book: string; result: 'ok' | 'malformed' | 'invalid' | 'expired' | 'rate_limited' | 'unavailable' | 'network' }): void {
  track('ebook_code_redeemed', props)
}
