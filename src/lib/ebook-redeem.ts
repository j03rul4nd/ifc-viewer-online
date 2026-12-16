// ─── Paid ebook: code redemption + checkout (D-400, T-403) ───────────────────
// Talks to ifc-cloud-api (docs/EBOOK_GIFT.md):
//   POST /ebook/redeem {code}      → application/pdf, or 4xx {error: code_*}
//   POST /billing/ebook-checkout   → {url} (Stripe), only with billing on
// Pure apart from the injectable fetch, so the error mapping is unit-tested.

export type RedeemError =
  | 'empty'          // nothing typed
  | 'malformed'      // code_malformed / invalid_payload
  | 'invalid'        // code_invalid_signature
  | 'expired'        // code_expired
  | 'rate_limited'   // 429
  | 'unavailable'    // 404 not_found, 5xx, or no API configured
  | 'network'        // fetch threw

export type RedeemResult = { ok: true; blob: Blob } | { ok: false; error: RedeemError }

/** Normalise what a reader pasted: trim, upper-case, drop spaces. Dashes are kept. */
export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '')
}

/** Map the API's error body/status to the UI's error kinds. */
export function mapRedeemError(status: number, code: string | undefined): RedeemError {
  if (status === 429 || code === 'rate_limited') return 'rate_limited'
  switch (code) {
    case 'code_malformed':
    case 'invalid_payload':        return 'malformed'
    case 'code_invalid_signature': return 'invalid'
    case 'code_expired':           return 'expired'
  }
  if (status === 400) return 'invalid'
  return 'unavailable'
}

const apiBase = (): string =>
  ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/+$/, '')

export async function redeemEbookCode(
  raw: string,
  opts: { base?: string; fetchImpl?: typeof fetch } = {},
): Promise<RedeemResult> {
  const code = normalizeCode(raw)
  if (!code) return { ok: false, error: 'empty' }
  const base = opts.base ?? apiBase()
  if (!base) return { ok: false, error: 'unavailable' }
  const f = opts.fetchImpl ?? fetch
  let res: Response
  try {
    res = await f(`${base}/ebook/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    })
  } catch {
    return { ok: false, error: 'network' }
  }
  if (res.ok && (res.headers.get('content-type') ?? '').includes('application/pdf')) {
    return { ok: true, blob: await res.blob() }
  }
  let errCode: string | undefined
  try { errCode = ((await res.json()) as { error?: string })?.error } catch { /* not JSON */ }
  return { ok: false, error: mapRedeemError(res.status, errCode) }
}

/** Starts Stripe checkout for the book. Returns the URL or null on any failure. */
export async function startEbookCheckout(
  opts: { base?: string; fetchImpl?: typeof fetch } = {},
): Promise<string | null> {
  const base = opts.base ?? apiBase()
  if (!base) return null
  try {
    const res = await (opts.fetchImpl ?? fetch)(`${base}/billing/ebook-checkout`, { method: 'POST' })
    if (!res.ok) return null
    const body = (await res.json()) as { url?: string }
    return typeof body.url === 'string' && /^https:\/\//.test(body.url) ? body.url : null
  } catch {
    return null
  }
}

/** Saves a blob as a file through a temporary object URL. */
export function saveBlob(blob: Blob, filename: string): void {
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 10_000)
}
