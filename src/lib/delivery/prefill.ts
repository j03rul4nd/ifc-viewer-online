// Viewer → /delivery/ handoff. The IDS can be large, so it never rides in the
// URL: it waits in localStorage under a one-time token (the page opens in a new
// tab, which does not share sessionStorage). The URL carries only the token and
// the minimum score: `/delivery/?prefill=<token>&score=70`.

import { MAX_REQ_IDS_CHARS } from '../requirements/requirements-link'

export interface DeliveryPrefill {
  minScore?: number
  ids?: { xml: string; name: string }
}

const KEY = 'ifc.delivery.prefill.'
const TTL_MS = 10 * 60 * 1000

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const clampScore = (n: number): number => Math.min(100, Math.max(0, Math.round(n)))

/** Stores the handoff and returns the /delivery/ URL that picks it up. */
export function deliveryPrefillUrl(p: DeliveryPrefill, storage: Store | null = safeLocal(), now = Date.now()): string {
  const q = new URLSearchParams()
  if (typeof p.minScore === 'number' && Number.isFinite(p.minScore)) q.set('score', String(clampScore(p.minScore)))
  if (p.ids && p.ids.xml.length <= MAX_REQ_IDS_CHARS && storage) {
    const token = Math.random().toString(36).slice(2, 10) || 'x'
    try {
      storage.setItem(KEY + token, JSON.stringify({ at: now, ids: p.ids }))
      q.set('prefill', token)
    } catch { /* quota/private mode: the score still travels */ }
  }
  const s = q.toString()
  return `/delivery/${s ? `?${s}` : ''}`
}

/** Reads (and consumes) the handoff named by the page's query string. */
export function readDeliveryPrefill(search: string, storage: Store | null = safeLocal(), now = Date.now()): DeliveryPrefill | null {
  const q = new URLSearchParams(search)
  const out: DeliveryPrefill = {}
  const score = q.get('score')
  if (score !== null && score.trim() !== '' && Number.isFinite(Number(score))) out.minScore = clampScore(Number(score))
  const token = q.get('prefill')
  if (token && /^[a-z0-9]{1,16}$/.test(token) && storage) {
    try {
      const raw = storage.getItem(KEY + token)
      storage.removeItem(KEY + token)
      const v = raw ? (JSON.parse(raw) as { at?: number; ids?: { xml?: unknown; name?: unknown } }) : null
      const xml = v?.ids?.xml
      if (v && typeof v.at === 'number' && now - v.at <= TTL_MS && typeof xml === 'string'
        && xml.length <= MAX_REQ_IDS_CHARS && /<(\w+:)?ids[\s>]/i.test(xml)) {
        out.ids = { xml, name: typeof v.ids?.name === 'string' && v.ids.name ? v.ids.name : 'requirements.ids' }
      }
    } catch { /* corrupt entry: ignore */ }
  }
  return out.minScore === undefined && !out.ids ? null : out
}

function safeLocal(): Store | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}
