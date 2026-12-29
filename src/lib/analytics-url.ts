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

const START = '(^|[^\\w-]|%(?:25)*[0-9a-f]{2})'
const DASH = '(?:-|%(?:25)*2D)'
const ID = '(?:[\\w-]|%(?:25)*(?:2D|5F)){22}(?![\\w-])'
const SHARE_IN_TEXT: [RegExp, string][] = [
  // `%(?:25)*` = an address inside another, encoded any number of times.
  [new RegExp(`${START}rr${DASH}${ID}`, 'gi'), '$1rr'],
  [new RegExp(`${START}(frag(?:=|%(?:25)*3D))${ID}`, 'gi'), '$1$2'],
  [new RegExp(`((?:/|%(?:25)*2F)s(?:/|%(?:25)*2F))${ID}`, 'gi'), '$1'],
]
const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype
/** Last check before anything leaves: no text in it, at any depth, names a share. Nor any key (heatmaps go by address). */
export function dropShareIds<T>(value: T): T {
  if (typeof value === 'string') return SHARE_IN_TEXT.reduce<string>((s, [re, to]) => s.replace(re, to), value) as T
  if (Array.isArray(value)) return value.map(dropShareIds) as T
  if (!isPlain(value)) return value
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value)) {
    const key = dropShareIds(k), clean = dropShareIds(v), same = out[key]
    // Two addresses that are now one keep the points of both.
    out[key] = Array.isArray(same) && Array.isArray(clean) ? [...same, ...clean] : clean
  }
  return out as T
}

/** A whole request of the provider's SDK: the addresses in it, at any depth, without their content. */
export function cleanRequestData<T>(value: T): T {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk)
    if (!isPlain(v)) return v
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' && (URL_PROPERTIES as readonly string[]).includes(k) ? sanitizeAnalyticsUrl(x) : walk(x)]))
  }
  return dropShareIds(walk(value)) as T
}

export function sanitizeAnalyticsUrl(raw: string): string {
  if (raw === '$direct') return raw // PostHog's word for no referrer
  let u: URL
  try { u = new URL(raw) } catch { return '' }
  const params: string[] = []
  for (const [k, v] of u.searchParams) params.push(keeps(k, v) ? `${encodeURIComponent(k)}=${encodeURIComponent(v)}` : encodeURIComponent(k))
  // The fragment's keys only (`#scene=…` → `#scene`), the same way. A piece too
  // long to be a key is content without one, and says nothing.
  const frag = u.hash.replace(/^#/, '')
  const fragKeys = frag ? [...new Set(frag.split('&').map((p) => p.split('=')[0]).filter((k) => k && k.length <= 40))] : []
  return `${u.origin}${u.pathname}${params.length ? `?${params.join('&')}` : ''}${fragKeys.length ? `#${fragKeys.join('&')}` : ''}`
}

/** The event properties that carry URLs. The SDK adds the $session_entry_ ones by itself. */
export const URL_PROPERTIES = [
  '$current_url', '$referrer', '$initial_current_url', '$initial_referrer', '$session_entry_url', '$session_entry_referrer',
] as const
