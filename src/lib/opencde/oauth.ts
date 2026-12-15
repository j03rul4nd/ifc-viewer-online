// ─── OAuth2 for the Foundation API (RFC 6749 §4.1 / §4.2) ────────────────────
// Authorization code with PKCE (S256) when the server lists
// `authorization_code_grant`; implicit grant otherwise. Password grant and
// dynamic client registration are deliberately not used.

import { OpenCdeError, type Fetch } from './client'
import type { AuthGet, TokenResponse } from './types'

export type GrantChoice = 'code' | 'implicit' | null

export function chooseGrant(auth: AuthGet): GrantChoice {
  if (!auth.oauth2_auth_url) return null
  const flows = auth.supported_oauth2_flows ?? []
  if (flows.includes('authorization_code_grant') && auth.oauth2_token_url) return 'code'
  if (flows.includes('implicit_grant')) return 'implicit'
  return null
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export function randomString(n = 32): string {
  const a = new Uint8Array(n)
  crypto.getRandomValues(a)
  return b64url(a)
}

export async function pkceChallenge(verifier: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return b64url(new Uint8Array(d))
}

export function authorizeUrl(auth: AuthGet, p: { grant: Exclude<GrantChoice, null>; clientId: string; redirectUri: string; state: string; challenge?: string }): string {
  const u = new URL(auth.oauth2_auth_url!)
  u.searchParams.set('response_type', p.grant === 'code' ? 'code' : 'token')
  u.searchParams.set('client_id', p.clientId)
  u.searchParams.set('redirect_uri', p.redirectUri)
  u.searchParams.set('state', p.state)
  if (p.grant === 'code' && p.challenge) { u.searchParams.set('code_challenge', p.challenge); u.searchParams.set('code_challenge_method', 'S256') }
  return u.toString()
}

export type CallbackResult =
  | { kind: 'code'; code: string; state: string | null }
  | { kind: 'token'; token: string; state: string | null; expiresIn?: number }
  | { kind: 'selected'; url: string }
  | { kind: 'upload'; url: string }
  | { kind: 'cancelled' }
  | { kind: 'error'; error: string }
  | { kind: 'none' }

/** Reads what a server put on our callback URL: OAuth answers and Documents API redirects. */
export function parseCallback(href: string): CallbackResult {
  const u = new URL(href)
  const q = u.searchParams, h = new URLSearchParams(u.hash.replace(/^#/, ''))
  const err = q.get('error') ?? h.get('error')
  if (err) return { kind: 'error', error: q.get('error_description') ?? h.get('error_description') ?? err }
  if (q.get('code')) return { kind: 'code', code: q.get('code')!, state: q.get('state') }
  if (h.get('access_token')) return { kind: 'token', token: h.get('access_token')!, state: h.get('state'), expiresIn: Number(h.get('expires_in')) || undefined }
  if (q.get('selected_documents_url')) return { kind: 'selected', url: q.get('selected_documents_url')! }
  if (q.get('upload_documents_url')) return { kind: 'upload', url: q.get('upload_documents_url')! }
  if (q.get('user_cancelled_selection') === 'true' || q.get('user_cancelled_upload') === 'true') return { kind: 'cancelled' }
  return { kind: 'none' }
}

/** Exchanges the code at `oauth2_token_url`. A client secret, when given, goes as HTTP Basic (OAuth2Examples.md). */
export async function exchangeCode(fetch: Fetch, auth: AuthGet, p: { code: string; clientId: string; clientSecret?: string; redirectUri: string; verifier: string }): Promise<TokenResponse> {
  const body = new URLSearchParams({ grant_type: 'authorization_code', code: p.code, redirect_uri: p.redirectUri, client_id: p.clientId, code_verifier: p.verifier })
  const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }
  if (p.clientSecret) headers.Authorization = `Basic ${btoa(`${p.clientId}:${p.clientSecret}`)}`
  let res: Response
  try { res = await fetch(auth.oauth2_token_url!, { method: 'POST', headers, body: body.toString() }) } catch {
    throw new OpenCdeError('cors', 'The token endpoint does not allow requests from this website (CORS), or could not be reached.')
  }
  if (!res.ok) throw new OpenCdeError(res.status === 400 || res.status === 401 ? 'auth' : 'http', `The token endpoint answered ${res.status}.`, res.status)
  const t = (await res.json().catch(() => null)) as TokenResponse | null
  if (!t?.access_token) throw new OpenCdeError('format', 'No access_token in the token response.')
  return t
}
