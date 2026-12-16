// ─── OpenCDE client: the one place that speaks HTTP ──────────────────────────
// Typed requests for Foundation 1.1, BCF 3.0 and Documents 1.0. `fetch` is
// injected, so tests replay recorded fixtures and a future server-side
// version can pass its own. Nothing here touches the DOM or storage.

import type {
  ApiVersion, AuthGet, BcfExtensionsGet, BcfProjectGet, CommentGet, CommentPost, DocumentDiscovery, DocumentVersion,
  SelectDocumentsPost, SelectDocumentsResponse, TopicGet, TopicPost, UploadDocumentsPost, UploadDocumentsResponse,
  UploadFilePart, UploadInstructions, UploadInstructionsPost, UserGet, VersionsGet,
} from './types'

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>

/** Why a request failed, in words the UI can explain. */
export type OpenCdeErrorKind =
  | 'cors'        // the server answers, but not to this website (no Access-Control-Allow-Origin)
  | 'unreachable' // no answer at all: wrong address, offline, or blocked
  | 'auth'        // 401/403: sign in again
  | 'conflict'    // 409: already there
  | 'http'        // any other status
  | 'format'      // the answer is not the JSON the spec describes

export class OpenCdeError extends Error {
  constructor(readonly kind: OpenCdeErrorKind, message: string, readonly status?: number) { super(message) }
}

export interface Endpoints { foundation: string; bcf?: string; documents?: string; versions: ApiVersion[] }

const trim = (u: string) => u.replace(/\/+$/, '')

/** Normalises what a user types: adds https://, drops a trailing slash and a pasted /foundation/... path. */
export function normaliseServer(input: string): string {
  let s = input.trim()
  if (!s) return ''
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`
  s = s.replace(/\/foundation(\/.*)?$/i, '')
  return trim(s)
}

const numeric = (v: string) => v.split('.').map((n) => parseInt(n, 10) || 0)
const newer = (a: string, b: string) => { const x = numeric(a), y = numeric(b); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false }

/** Picks the base URL of each API we speak from `GET /foundation/versions`. */
export function resolveEndpoints(server: string, v: VersionsGet): Endpoints {
  const base = (api: string, accept: (ver: string) => boolean): string | undefined => {
    const hits = v.versions.filter((x) => x?.api_id?.toLowerCase() === api && accept(x.version_id))
    if (!hits.length) return undefined
    const best = hits.reduce((a, b) => (newer(b.version_id, a.version_id) ? b : a))
    return trim(best.api_base_url || `${server}/${api}/${best.version_id}`)
  }
  return {
    foundation: base('foundation', () => true) ?? `${server}/foundation/1.0`,
    bcf: base('bcf', (ver) => ver.startsWith('3.')),
    documents: base('documents', (ver) => ver.startsWith('1.')),
    versions: v.versions.filter(Boolean),
  }
}

export interface ClientOptions { fetch: Fetch; token?: string | null }

export function createOpenCdeClient(opts: ClientOptions) {
  const f = opts.fetch
  let token = opts.token ?? null

  async function send(url: string, init: RequestInit & { auth?: boolean } = {}): Promise<Response> {
    const headers = new Headers(init.headers)
    if (!headers.has('Accept')) headers.set('Accept', 'application/json')
    if (token && init.auth !== false) headers.set('Authorization', `Bearer ${token}`)
    let res: Response
    try {
      res = await f(url, { ...init, headers })
    } catch {
      throw await diagnose(url)
    }
    if (res.status === 401 || res.status === 403) throw new OpenCdeError('auth', `The server refused the request (${res.status}). Sign in again.`, res.status)
    if (res.status === 409) throw new OpenCdeError('conflict', 'Already on the server (409).', 409)
    if (!res.ok) throw new OpenCdeError('http', `The server answered ${res.status}.`, res.status)
    return res
  }

  /** A request failed before any status: tell CORS apart from an unreachable server. */
  async function diagnose(url: string): Promise<OpenCdeError> {
    try {
      await f(url, { mode: 'no-cors', method: 'GET' })
      return new OpenCdeError('cors', 'The server is reachable but does not allow requests from this website (CORS).')
    } catch {
      return new OpenCdeError('unreachable', 'The server could not be reached.')
    }
  }

  async function json<T>(url: string, init: RequestInit & { auth?: boolean } = {}): Promise<T> {
    const res = await send(url, init)
    const text = await res.text()
    try { return (text ? JSON.parse(text) : null) as T } catch { throw new OpenCdeError('format', 'The answer is not JSON.') }
  }
  const post = <T>(url: string, body?: unknown) =>
    json<T>(url, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body), headers: body === undefined ? undefined : { 'Content-Type': 'application/json' } })

  return {
    setToken(t: string | null) { token = t },

    // ── Foundation 1.1 ──
    async discover(server: string): Promise<Endpoints> {
      const v = await json<VersionsGet>(`${server}/foundation/versions`, { auth: false })
      if (!v || !Array.isArray(v.versions)) throw new OpenCdeError('format', 'No "versions" list in /foundation/versions.')
      return resolveEndpoints(server, v)
    },
    auth: (foundation: string) => json<AuthGet>(`${foundation}/auth`, { auth: false }),
    currentUser: (foundation: string) => json<UserGet>(`${foundation}/current-user`),

    // ── BCF 3.0 ──
    projects: (bcf: string) => json<BcfProjectGet[]>(`${bcf}/projects`),
    extensions: (bcf: string, project: string) => json<BcfExtensionsGet>(`${bcf}/projects/${encodeURIComponent(project)}/extensions`),
    topics: (bcf: string, project: string) => json<TopicGet[]>(`${bcf}/projects/${encodeURIComponent(project)}/topics`),
    createTopic: (bcf: string, project: string, t: TopicPost) => post<TopicGet>(`${bcf}/projects/${encodeURIComponent(project)}/topics`, t),
    comments: (bcf: string, project: string, topic: string) =>
      json<CommentGet[]>(`${bcf}/projects/${encodeURIComponent(project)}/topics/${encodeURIComponent(topic)}/comments`),
    createComment: (bcf: string, project: string, topic: string, c: CommentPost) =>
      post<CommentGet>(`${bcf}/projects/${encodeURIComponent(project)}/topics/${encodeURIComponent(topic)}/comments`, c),

    // ── Documents 1.0 ──
    selectDocuments: (documents: string, body: SelectDocumentsPost) => post<SelectDocumentsResponse>(`${documents}/select-documents`, body),
    selectedDocuments: (selectedUrl: string) => json<DocumentDiscovery>(selectedUrl),
    async download(doc: DocumentVersion): Promise<Blob> {
      const res = await send(doc.links.document_version_download.url, { headers: { Accept: '*/*' } })
      return res.blob()
    },
    uploadDocuments: (documents: string, body: UploadDocumentsPost) => post<UploadDocumentsResponse>(`${documents}/upload-documents`, body),
    uploadInstructions: (url: string, body: UploadInstructionsPost) => post<UploadInstructions>(url, body),
    async uploadPart(part: UploadFilePart, file: Blob): Promise<void> {
      const headers: Record<string, string> = {}
      for (const h of part.additional_headers?.values ?? []) {
        // Browsers set Content-Length themselves and refuse it as a header.
        if (h.name.toLowerCase() !== 'content-length') headers[h.name] = h.value
      }
      await send(part.url, { method: part.http_method, headers, body: partBody(part, file), auth: part.include_authorization })
    },
    completeUpload: (url: string) => post<DocumentVersion>(url),
    async cancelUpload(url: string): Promise<void> { await send(url, { method: 'POST' }) },
  }
}

export type OpenCdeClient = ReturnType<typeof createOpenCdeClient>

function b64(s: string): BlobPart {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out as BlobPart
}

/** Body of one upload part: prefix + bytes [start, end] (inclusive) + suffix (Documents API §3.3.2.2.5). */
export function partBody(part: UploadFilePart, file: Blob): Blob {
  const slice = file.slice(part.content_range_start, part.content_range_end + 1)
  const mp = part.multipart_form_data
  return mp ? new Blob([b64(mp.prefix), slice, b64(mp.suffix)]) : slice
}
