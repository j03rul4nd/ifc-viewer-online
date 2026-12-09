// Server-side Cloudflare Turnstile check for the public write routes
// (/subscribe, /lead). Runs before any KV write or outgoing mail.

export const TURNSTILE_ROUTES: readonly string[] = ['/subscribe', '/lead']
export const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

/**
 * True when the token is valid. No secret configured (local dev) → true.
 * Missing token, network error or a rejected token → false (fails closed).
 */
export async function verifyTurnstile(
  secret: string | undefined,
  token: unknown,
  remoteip: string | null,
  fetchFn: FetchLike = fetch,
): Promise<boolean> {
  if (!secret) return true
  if (typeof token !== 'string' || !token || token.length > 2048) return false
  const form = new URLSearchParams({ secret, response: token })
  if (remoteip) form.set('remoteip', remoteip)
  try {
    const res = await fetchFn(SITEVERIFY_URL, { method: 'POST', body: form })
    if (!res.ok) return false
    const data = (await res.json()) as { success?: boolean }
    return data.success === true
  } catch {
    return false
  }
}

/** Reads `turnstileToken` from a JSON request without consuming the original body. */
export async function tokenFromRequest(request: Request): Promise<unknown> {
  try {
    const body = (await request.clone().json()) as { turnstileToken?: unknown }
    return body?.turnstileToken
  } catch {
    return undefined
  }
}
