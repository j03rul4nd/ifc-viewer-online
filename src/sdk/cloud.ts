// ─── IfcCloud: sign customers in and use their models (since v1.22.0) ────────
// OAuth 2.1 authorization code with PKCE, for pages: no secret, no password, no
// server of your own. Bundled into ifc-viewer.es.js; imports nothing from the app.
//
//   const cloud = new IfcCloud({ clientId: 'ifca_…' })
//   button.onclick = () => cloud.signIn()
//   const { models } = await cloud.listModels()
//   await cloud.open(viewer, models[0])
//
// The way back from the sign-in window is the page's OWN address, read by this
// same class, and handed over with a BroadcastChannel. Not `window.opener`: our
// site sends Cross-Origin-Opener-Policy, which cuts that link by design.

/** What an app may ask for. `models:write` includes reading. */
export type CloudScope = 'models:read' | 'models:write'

export interface IfcCloudOptions {
  /** The public id of your app (`ifca_…`), from Workspace → API. */
  clientId: string
  /** What to ask for. Default: `['models:read']`. Ask for the least you need. */
  scopes?: CloudScope[]
  /**
   * Where the customer comes back to. Must be registered, character by
   * character. Default: this page's address without its query and hash.
   */
  redirectUri?: string
  /**
   * `session` (default) keeps the sign-in for this tab, reloads included.
   * `memory` forgets it on reload. Nothing is ever kept in localStorage.
   */
  storage?: 'session' | 'memory'
  /** Address of the IFC Viewer Online app. Default: where this SDK was loaded from. */
  baseUrl?: string
}

/** One version of a model. `id` belongs to the version; `name` to the model. */
export interface CloudModel {
  id: string
  name: string
  /** 1, 2, 3… A new file under the same name is a new version. */
  version: number
  fileName: string
  /** SHA-256 of the file, lowercase hex. */
  fileHash: string
  sizeBytes: number
  state: 'wip' | 'shared' | 'published' | 'archived'
  /** Health Score measured on the server, or null when it was not validated there. */
  score: number | null
  createdAt: Date
}

export interface CloudAccount {
  plan: string
  /** The person's role in the workspace. */
  role: 'owner' | 'admin' | 'editor' | 'reviewer' | 'viewer' | 'guest'
  /** What this app may do now: the smaller of what was granted and what the role allows. */
  scopes: CloudScope[]
  workspace: { id: string; name: string; type: 'personal' | 'company' }
  storage: { usedBytes: number; limitBytes: number }
  maxFileBytes: number
}

export type CloudErrorCode =
  /** Connected apps are not open yet, or are paused. */
  | 'service_disabled'
  /** No session, or it ended (plan, company or permission removed): call signIn(). */
  | 'signed_out'
  /** The customer said no, or closed the window. */
  | 'access_denied' | 'cancelled'
  /** Call signIn() directly inside the click, or use `{ mode: 'redirect' }`. */
  | 'popup_blocked'
  | 'plan_required' | 'approval_required' | 'insufficient_scope' | 'forbidden'
  | 'storage_full' | 'file_too_large' | 'upload_missing' | 'upload_mismatch' | 'corrupt_download'
  | 'not_found' | 'invalid_payload' | 'rate_limited' | 'network' | 'internal'

/** Every failure of IfcCloud. Branch on `code`; `message` is for the console. */
export class IfcCloudError extends Error {
  readonly code: CloudErrorCode
  /** HTTP status, when there was an answer. */
  readonly status?: number
  /** Seconds to wait, with `rate_limited`. */
  readonly retryAfter?: number
  constructor(code: CloudErrorCode, message: string, status?: number, retryAfter?: number) {
    super(message)
    this.name = 'IfcCloudError'
    this.code = code
    this.status = status
    this.retryAfter = retryAfter
  }
}

export interface CloudProgress { loaded: number; total: number; percent: number }
export interface CloudRequestOptions { signal?: AbortSignal; onProgress?: (p: CloudProgress) => void }

interface Session { access: string; refresh: string; expires: number }
interface Pending { state: string; verifier: string; redirectUri: string }
interface Service { open: boolean; api: string; authorize: string }

const KEY = 'ifc-connect:'
const POPUP_LIMIT = 10 * 60_000

const b64url = (b: Uint8Array): string => btoa(String.fromCharCode(...Array.from(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const random = (bytes: number): string => b64url(crypto.getRandomValues(new Uint8Array(bytes)))
const sha256 = async (bytes: BufferSource): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
const hex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
const abortError = (): Error => new DOMException('The operation was aborted', 'AbortError')
const progress = (loaded: number, total: number): CloudProgress => ({ loaded, total, percent: total ? Math.min(100, (loaded / total) * 100) : 0 })

type Json = Record<string, unknown>
const toModel = (m: Json): CloudModel => ({
  id: String(m.id), name: String(m.name), version: Number(m.version), fileName: String(m.file_name), fileHash: String(m.file_hash),
  sizeBytes: Number(m.size_bytes), state: m.state as CloudModel['state'], score: (m.score as number | null) ?? null, createdAt: new Date(String(m.created_at)),
})

/** Anything with IfcViewer's `add`: the viewer itself or an `<ifc-viewer>` element. */
export interface ModelTarget<T = unknown> { add(name: string, bytes: ArrayBuffer): Promise<T> }

export class IfcCloud {
  /** Settles once a sign-in that came back to this page has been finished. Await it before reading `isSignedIn`. */
  readonly ready: Promise<void>
  private readonly clientId: string
  private readonly scopes: CloudScope[]
  private readonly redirectUri: string
  private readonly baseUrl: string
  private readonly keep: boolean
  private session: Session | null = null
  private service: Promise<Service> | null = null
  private renewing: Promise<void> | null = null
  private stopWaiting: (() => void) | null = null
  private listeners = new Set<(signedIn: boolean) => void>()

  constructor(options: IfcCloudOptions, defaultBaseUrl = 'https://www.ifcvieweronline.eu/') {
    if (!/^ifca_[A-Za-z0-9_-]{24}$/.test(options?.clientId ?? '')) throw new Error('IfcCloud: clientId must be the "ifca_…" id of your registered app')
    this.clientId = options.clientId
    this.scopes = options.scopes?.length ? [...options.scopes] : ['models:read']
    this.redirectUri = options.redirectUri ?? location.origin + location.pathname
    this.baseUrl = (options.baseUrl ?? defaultBaseUrl).replace(/\/*$/, '/')
    this.keep = options.storage !== 'memory'
    this.session = this.keep ? this.load<Session>('') : null
    this.ready = this.comeBack()
    // A page that never awaits `ready` must not get an unhandled rejection; signIn() and calls report it.
    this.ready.catch(() => {})
  }

  /** Whether there is a session. It may still turn out to have ended on the next call (`signed_out`). */
  get isSignedIn(): boolean { return this.session !== null }

  /** Called with `true` or `false` when the customer signs in or out, or the session ends. Returns a function that stops it. */
  onChange(listener: (signedIn: boolean) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /**
   * Ask the customer to sign in and approve. Call it directly inside a click,
   * or the browser blocks the window. Resolves once signed in.
   *
   * `mode: 'redirect'` leaves this page and comes back to it: safer on phones
   * and in embedded browsers. The promise then never settles; use `ready` on return.
   */
  async signIn(options: { mode?: 'popup' | 'redirect' } = {}): Promise<void> {
    const redirect = options.mode === 'redirect'
    // Opened before anything asynchronous, while the click still counts.
    const popup = redirect ? null : window.open('', `ifc-connect-${this.clientId}`, 'popup,width=480,height=760')
    if (!redirect && !popup) throw new IfcCloudError('popup_blocked', 'The browser blocked the sign-in window. Call signIn() directly inside a click, or use { mode: "redirect" }.')
    try {
      const service = await this.discover()
      const pending: Pending = { state: `${redirect ? 'r' : 'p'}.${random(24)}`, verifier: random(32), redirectUri: this.redirectUri }
      const url = new URL(service.authorize)
      const challenge = b64url(await sha256(new TextEncoder().encode(pending.verifier)))
      for (const [k, v] of Object.entries({
        response_type: 'code', client_id: this.clientId, redirect_uri: pending.redirectUri, scope: this.scopes.join(' '),
        state: pending.state, code_challenge: challenge, code_challenge_method: 'S256',
      })) url.searchParams.set(k, v)
      if (!popup) {
        this.save(':pending', pending)
        location.assign(url.href)
        return await new Promise<void>(() => {})
      }
      const answer = this.waitForPopup(popup, pending)
      popup.location.href = url.href
      await this.exchange(await answer, pending)
    } catch (e) {
      try { popup?.close() } catch { /* already gone */ }
      throw e
    }
  }

  /** End the connection here and on the server. Never fails: the session is gone from this page either way. */
  async signOut(): Promise<void> {
    const s = this.session
    this.setSession(null)
    if (!s) return
    try {
      const { api } = await this.discover()
      await fetch(`${api}/oauth/revoke`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: s.refresh }) })
    } catch { /* it expires on its own */ }
  }

  /** Who is connected: plan, role, permissions, workspace and space left. */
  async getAccount(): Promise<CloudAccount> {
    const r = await this.call('GET', '/v1/me')
    const storage = r.storage as { used_bytes: number; limit_bytes: number }
    return {
      plan: String(r.plan), role: r.role as CloudAccount['role'], scopes: r.scopes as CloudScope[], workspace: r.workspace as CloudAccount['workspace'],
      storage: { usedBytes: storage.used_bytes, limitBytes: storage.limit_bytes }, maxFileBytes: Number(r.max_file_bytes),
    }
  }

  /** The newest version of each model, by name. Pass `next` back as `after` for the following page. */
  async listModels(options: { search?: string; limit?: number; after?: string } & Pick<CloudRequestOptions, 'signal'> = {}): Promise<{ models: CloudModel[]; next: string | null }> {
    const q = new URLSearchParams()
    if (options.search) q.set('q', options.search)
    if (options.limit) q.set('limit', String(options.limit))
    if (options.after) q.set('after', options.after)
    const r = await this.call('GET', `/v1/models${String(q) ? `?${q}` : ''}`, undefined, options.signal)
    return { models: (r.models as Json[]).map(toModel), next: (r.next as string | null) ?? null }
  }

  /** Every version of a model, newest first. */
  async getVersions(model: CloudModel | string): Promise<CloudModel[]> {
    const r = await this.call('GET', `/v1/models/${encodeURIComponent(idOf(model))}/versions`)
    return (r.versions as Json[]).map(toModel)
  }

  /** The bytes of a model, checked against its SHA-256. */
  async download(model: CloudModel | string, options: CloudRequestOptions = {}): Promise<{ name: string; bytes: ArrayBuffer }> {
    const f = await this.call('GET', `/v1/models/${encodeURIComponent(idOf(model))}/file`, undefined, options.signal)
    let bytes: ArrayBuffer
    try {
      const res = await fetch(String(f.url), { signal: options.signal })
      if (!res.ok) throw new IfcCloudError('network', `The file could not be downloaded (${res.status})`, res.status)
      bytes = await readAll(res, Number(f.size_bytes), options.onProgress)
    } catch (e) { throw asNetwork(e, 'The file could not be downloaded') }
    if (hex(await sha256(bytes)) !== f.file_hash) throw new IfcCloudError('corrupt_download', 'The file that arrived is not the one that was stored')
    return { name: String(f.file_name), bytes }
  }

  /**
   * Store an IFC in the customer's workspace (needs `models:write`). A file with
   * the `name` of an existing model becomes its next version; the very same file
   * is not uploaded again.
   */
  async upload(file: File | { name: string; bytes: ArrayBuffer | Uint8Array | Blob }, options: { name?: string } & CloudRequestOptions = {}): Promise<CloudModel> {
    const raw = 'bytes' in file && !(file instanceof Blob) ? file.bytes : file as File
    // Without a type, so the signed address gets no header it does not expect.
    const blob = new Blob([raw as BlobPart])
    const declared = await this.call('POST', '/v1/models', {
      file_name: file.name, file_hash: hex(await sha256(await blob.arrayBuffer())), size_bytes: blob.size, ...(options.name ? { name: options.name } : {}),
    }, options.signal)
    const target = declared.upload as { url: string } | null
    if (!target) return toModel(declared.model as Json)
    await put(target.url, blob, options)
    return toModel((await this.call('POST', `/v1/models/${String((declared.model as Json).id)}/uploaded`, {}, options.signal)).model as Json)
  }

  /** Download a model and show it: `cloud.open(viewer, model)`. Resolves with what `viewer.add()` does. */
  async open<T>(viewer: ModelTarget<T>, model: CloudModel | string, options: CloudRequestOptions = {}): Promise<T> {
    const { name, bytes } = await this.download(model, options)
    return viewer.add(name, bytes)
  }

  // ── Session ────────────────────────────────────────────────────────────────

  private load<T>(suffix: string): T | null {
    try { return JSON.parse(sessionStorage.getItem(KEY + this.clientId + suffix) ?? 'null') as T | null } catch { return null }
  }

  private save(suffix: string, value: unknown): void {
    try {
      if (value === null) sessionStorage.removeItem(KEY + this.clientId + suffix)
      else sessionStorage.setItem(KEY + this.clientId + suffix, JSON.stringify(value))
    } catch { /* storage off: the session lives in memory */ }
  }

  private setSession(s: Session | null): void {
    const was = this.session !== null
    this.session = s
    if (this.keep) this.save('', s)
    if (was !== (s !== null)) this.listeners.forEach((fn) => { try { fn(s !== null) } catch (e) { console.error(e) } })
  }

  /** If this page load is the return from the sign-in, take the answer out of the address and use it. */
  private async comeBack(): Promise<void> {
    const here = new URL(location.href), q = here.searchParams, state = q.get('state') ?? ''
    const code = q.get('code'), error = q.get('error')
    if (!/^[pr]\.[A-Za-z0-9_-]{32}$/.test(state) || (!code && !error)) return
    const pending = this.load<Pending>(':pending')
    if (state[0] === 'r' && pending?.state !== state) return
    for (const k of ['code', 'state', 'error']) q.delete(k)
    history.replaceState(history.state, '', here.href)
    if (state[0] === 'p') {
      // This is the small window: pass the answer to the page that opened it.
      const channel = new BroadcastChannel(KEY + this.clientId)
      channel.postMessage({ state, code, error })
      channel.close()
      window.close()
      return
    }
    this.save(':pending', null)
    if (!code) throw new IfcCloudError('access_denied', 'The customer did not give access')
    await this.exchange(code, pending!)
  }

  /**
   * The answer of the sign-in window. Closing it rejects with `cancelled`, but
   * that is a guess (see below), so a late answer still signs the customer in:
   * the app hears it through onChange().
   */
  private waitForPopup(popup: Window, pending: Pending): Promise<string> {
    this.stopWaiting?.()
    return new Promise((resolve, reject) => {
      const channel = new BroadcastChannel(KEY + this.clientId)
      const started = Date.now()
      let away = 0, settled = false
      const stop = this.stopWaiting = (): void => { clearInterval(timer); channel.close(); if (!settled) { settled = true; reject(cancelled()) } }
      const timer = setInterval(() => {
        if (Date.now() - started > POPUP_LIMIT) { stop(); return }
        // `closed` is also true while the window is on our site (COOP), so it
        // only counts once the customer is back on this page for a moment.
        away = popup.closed && document.hasFocus() ? away + 1 : 0
        if (away >= 4 && !settled) { settled = true; reject(cancelled()) }
      }, 500)
      channel.onmessage = (e: MessageEvent<{ state?: string; code?: string | null }>) => {
        if (e.data?.state !== pending.state) return
        const { code } = e.data, late = settled
        settled = true
        stop()
        if (!code) { if (!late) reject(new IfcCloudError('access_denied', 'The customer did not give access')) }
        else if (late) this.exchange(code, pending).catch(() => {})
        else resolve(code)
      }
    })
  }

  private async exchange(code: string, p: Pending): Promise<void> {
    await this.token({ grant_type: 'authorization_code', code, redirect_uri: p.redirectUri, code_verifier: p.verifier })
  }

  private async token(fields: Record<string, string>): Promise<void> {
    const { api } = await this.discover()
    const r = await send(`${api}/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ...fields, client_id: this.clientId }) })
    this.setSession({ access: String(r.access_token), refresh: String(r.refresh_token), expires: Date.now() + Number(r.expires_in) * 1000 })
  }

  /** One renewal at a time: calls made together share it. */
  private renew(): Promise<void> {
    return this.renewing ??= (async () => {
      const s = this.session
      if (!s) throw signedOut()
      try { await this.token({ grant_type: 'refresh_token', refresh_token: s.refresh }) } catch (e) {
        if (!(e instanceof IfcCloudError) || e.status !== 400) throw e
        this.setSession(null)
        throw signedOut()
      }
    })().finally(() => { this.renewing = null })
  }

  /** Where the service is, asked once. Kept out of the SDK file, so a pinned SDK follows it if it moves. */
  private discover(): Promise<Service> {
    return this.service ??= send(`${this.baseUrl}.well-known/ifc-connect.json`, {}).then((s) => {
      if (!s.open) throw new IfcCloudError('service_disabled', 'Sign-in for apps is not open yet')
      return s as unknown as Service
    }).catch((e: unknown) => { this.service = null; throw e })
  }

  private async call(method: string, path: string, body?: Json, signal?: AbortSignal): Promise<Json> {
    await this.ready
    if (!this.session) throw signedOut()
    const { api } = await this.discover()
    if (this.session.expires - Date.now() < 60_000) await this.renew()
    const once = (): Promise<Json> => send(`${api}${path}`, {
      method, signal, headers: { Authorization: `Bearer ${this.session?.access ?? ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body),
    })
    try { return await once() } catch (e) {
      if (!(e instanceof IfcCloudError) || e.status !== 401) throw e
      await this.renew()
      try { return await once() } catch (again) {
        if (again instanceof IfcCloudError && again.status === 401) { this.setSession(null); throw signedOut() }
        throw again
      }
    }
  }
}

const cancelled = (): IfcCloudError => new IfcCloudError('cancelled', 'The sign-in window was closed')
const signedOut = (): IfcCloudError => new IfcCloudError('signed_out', 'Not signed in, or the connection has ended: call signIn()', 401)
const idOf = (m: CloudModel | string): string => (typeof m === 'string' ? m : m.id)

function asNetwork(e: unknown, message: string): unknown {
  if (e instanceof IfcCloudError || (e as Error)?.name === 'AbortError') return e
  return new IfcCloudError('network', `${message}: ${e instanceof Error ? e.message : String(e)}`)
}

async function send(url: string, init: RequestInit): Promise<Json> {
  let res: Response, body: Json | null
  try { res = await fetch(url, { ...init, cache: 'no-store', credentials: 'omit' }) } catch (e) { throw asNetwork(e, 'No answer from IFC Viewer Online') }
  try { body = await res.json() as Json } catch { body = null }
  if (res.ok && body) return body
  const error = body?.error as { code?: string; message?: string } | undefined
  const retry = Number(res.headers.get('Retry-After'))
  throw new IfcCloudError((error?.code as CloudErrorCode) ?? 'internal', error?.message ?? `Unexpected answer (${res.status})`, res.status, retry > 0 ? retry : undefined)
}

async function readAll(res: Response, total: number, onProgress?: (p: CloudProgress) => void): Promise<ArrayBuffer> {
  if (!onProgress || !res.body) return res.arrayBuffer()
  const reader = res.body.getReader(), out = new Uint8Array(total)
  let at = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (at + value.length > total) throw new IfcCloudError('corrupt_download', 'The file is larger than the stored one')
    out.set(value, at); at += value.length
    onProgress(progress(at, total))
  }
  return at === total ? out.buffer : out.buffer.slice(0, at)
}

/** XMLHttpRequest because fetch cannot report upload progress. */
function put(url: string, blob: Blob, { signal, onProgress }: CloudRequestOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(abortError()); return }
    const x = new XMLHttpRequest()
    const stop = (): void => x.abort()
    const end = (fn: () => void) => (): void => { signal?.removeEventListener('abort', stop); fn() }
    const failed = (): void => reject(new IfcCloudError('network', `The file could not be uploaded${x.status ? ` (${x.status})` : ''}`, x.status || undefined))
    x.open('PUT', url)
    if (onProgress) x.upload.onprogress = (e) => onProgress(progress(e.loaded, blob.size))
    x.onload = end(() => (x.status >= 200 && x.status < 300 ? resolve() : failed()))
    x.onerror = end(failed)
    x.onabort = end(() => reject(abortError()))
    signal?.addEventListener('abort', stop, { once: true })
    x.send(blob)
  })
}
