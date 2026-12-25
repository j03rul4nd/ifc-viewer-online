// ─── analytics-url ────────────────────────────────────────────────────────────
// What a URL may say to the analytics provider. The app's links carry content:
// `?model=<another site's file>`, `?layers=<url>`, `#scene=<a whole scene,
// packed>`, `#report=<the issues of a model>`. A pageview sent the full URL —
// so all of that reached PostHog, against the promise that model content never
// leaves the browser. Kept: the origin, the path, which parameters were there
// (what features a visit used), and the values of a few that are plain
// choices from a fixed list. Dropped: every other value, and the fragment's.
//
// Pure.

/** Parameters whose values are enum choices, safe to keep. */
const KEEP_VALUES = new Set([
  'map', 'ui', 'view', 'lang', 'look', 'theme', 'embed', 'fill', 'twin',
  'utm_source', 'utm_medium', 'utm_campaign', 'ref', 'tour',
])

/** Old links from shared deliverables named the share itself; it opens the files, so it is not kept. */
const SHARE_REF = /^rr-[\w-]{22}$/
const keeps = (k: string, v: string): boolean => KEEP_VALUES.has(k) && !(k === 'ref' && SHARE_REF.test(v))

/** The campaign tag of a link, without the share id that old links carried (`rr`, the group, stays). */
export const cleanRef = (ref: string): string => (SHARE_REF.test(ref) ? 'rr' : ref)

const SHARE_IN_TEXT: [RegExp, string][] = [
  [/(?<![\w-])rr-[\w-]{22}(?![\w-])/g, 'rr'],
  [/(\bfrag(?:=|%3D)|\/s\/)[\w-]{22}(?![\w-])/gi, '$1'],
]
/** Last check before an event leaves: no text in it, at any depth, names a share. */
export function dropShareIds<T>(value: T): T {
  if (typeof value === 'string') return SHARE_IN_TEXT.reduce<string>((s, [re, to]) => s.replace(re, to), value) as T
  if (Array.isArray(value)) return value.map(dropShareIds) as T
  if (value && Object.getPrototypeOf(value) === Object.prototype) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, dropShareIds(v)])) as T
  return value
}

export function sanitizeAnalyticsUrl(raw: string): string {
  if (raw === '$direct') return raw // PostHog's word for no referrer
  let u: URL
  try { u = new URL(raw) } catch { return '' }
  const params: string[] = []
  for (const [k, v] of u.searchParams) params.push(keeps(k, v) ? `${encodeURIComponent(k)}=${encodeURIComponent(v)}` : encodeURIComponent(k))
  // The fragment's keys only (`#scene=…` → `#scene`), the same way.
  const frag = u.hash.replace(/^#/, '')
  const fragKeys = frag ? [...new Set(frag.split('&').map((p) => p.split('=')[0]).filter(Boolean))] : []
  return `${u.origin}${u.pathname}${params.length ? `?${params.join('&')}` : ''}${fragKeys.length ? `#${fragKeys.join('&')}` : ''}`
}

/** The event properties that carry URLs. The SDK adds the $session_entry_ ones by itself. */
export const URL_PROPERTIES = [
  '$current_url', '$referrer', '$initial_current_url', '$initial_referrer', '$session_entry_url', '$session_entry_referrer',
] as const
