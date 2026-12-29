// ─── The project's link, seen by whoever hands a file over ───────────────────
// No account. The link (`prj_…`) says what is asked for; the first time a file
// is sent, the name of the firm becomes a token of this browser (`dlv_…`) that
// sees only what was sent with it. Both live in the address after "#" and in
// this browser: neither reaches a server log or a Referer.

import { supplierRequest, type ApiFaults, type ApiSupplierHome, type ApiSupplierProject, type PaidResult } from './paid-client'

export const PROJECT_LINK = /^prj_[a-z0-9]{32}$/
export const projectLinkUrl = (origin: string, link: string): string => `${origin}/deliver#t=${link}`

export interface OpenedLink { receiver: string; max_file_mb: number; project: ApiSupplierProject }
export const openProjectLink = (link: string): Promise<PaidResult<OpenedLink>> => retry(() => supplierRequest<OpenedLink>(link, '/reception/link', undefined, 'GET'))
export const linkIds = (link: string): Promise<PaidResult<{ name: string | null; xml: string | null }>> => retry(() => supplierRequest(link, '/reception/supplier/ids', undefined, 'GET'))
export const joinProject = (link: string, name: string, contact: string): Promise<PaidResult<{ token: string; supplier: { name: string } }>> =>
  supplierRequest(link, '/reception/join', { name, ...(contact ? { contact } : {}) })
export const sentHome = (token: string): Promise<PaidResult<ApiSupplierHome>> => retry(() => supplierRequest<ApiSupplierHome>(token, '/reception/supplier', undefined, 'GET'))

/** Reads try again once: a phone on site loses its connection for a moment. */
async function retry<T>(f: () => Promise<PaidResult<T>>): Promise<PaidResult<T>> {
  const r = await f()
  return !r.ok && r.error.code === 'network' ? f() : r
}

// ── Who this browser is for each link ────────────────────────────────────────
export interface Sender { token: string; name: string; contact: string }
/** The end of the link: enough to tell two apart, and no use to anybody who finds it. */
const keyOf = (link: string): string => `ifc:deliver:${link.slice(-10)}`
const NAME = 'ifc:deliver:name'

export function readSender(link: string): Sender | null {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(link)) ?? 'null') as Partial<Sender> | null
    return v && typeof v.token === 'string' && v.token.startsWith('dlv_') && typeof v.name === 'string' ? { token: v.token, name: v.name, contact: typeof v.contact === 'string' ? v.contact : '' } : null
  } catch { return null }
}
export function keepSender(link: string, s: Sender): void {
  try { localStorage.setItem(keyOf(link), JSON.stringify(s)); localStorage.setItem(NAME, JSON.stringify({ name: s.name, contact: s.contact })) } catch { /* A private window: they are asked again the next time. */ }
}
export function dropSender(link: string): void { try { localStorage.removeItem(keyOf(link)) } catch { /* nothing kept */ } }
/** What they wrote for another project: written already for this one. */
export function lastName(): { name: string; contact: string } {
  try { const v = JSON.parse(localStorage.getItem(NAME) ?? 'null') as { name?: unknown; contact?: unknown } | null; return { name: typeof v?.name === 'string' ? v.name : '', contact: typeof v?.contact === 'string' ? v.contact : '' } } catch { return { name: '', contact: '' } }
}

// ── Sending ──────────────────────────────────────────────────────────────────
/** With its progress, which `fetch` does not tell: on a phone a model takes minutes. */
function put(url: string, file: Blob, onProgress: (pct: number) => void, signal?: AbortSignal): Promise<boolean> {
  return new Promise((done) => {
    const x = new XMLHttpRequest()
    x.open('PUT', url)
    x.upload.onprogress = (e) => { if (e.lengthComputable && e.total) onProgress(Math.min(99, Math.floor((e.loaded / e.total) * 100))) }
    x.onload = () => done(x.status >= 200 && x.status < 300)
    x.onerror = x.onabort = x.ontimeout = () => done(false)
    signal?.addEventListener('abort', () => x.abort(), { once: true })
    x.send(file)
  })
}

export interface Receipt { id: string; hash: string; at: string; replayed: boolean }
/** Registers it, sends it straight to the storage and says it is there. The same file twice is one delivery. */
export async function sendFile(token: string, slug: string, file: { file: File; sha256: string }, onProgress: (pct: number) => void, signal?: AbortSignal): Promise<PaidResult<Receipt>> {
  const reg = await retry(() => supplierRequest<{ delivery: { id: string }; upload: { url: string } | null; replayed: boolean }>(token, '/reception/deliveries', { requirement_slug: slug, file_name: file.file.name, file_hash: file.sha256, size_bytes: file.file.size, source: 'page' }))
  if (!reg.ok) return reg
  // A second try from the start before saying it failed: the address it goes to is good for an hour.
  if (reg.value.upload && !(await put(reg.value.upload.url, file.file, onProgress, signal)) && (signal?.aborted || !(await put(reg.value.upload.url, file.file, onProgress, signal)))) return { ok: false, error: { code: 'network' } }
  const done = await retry(() => supplierRequest<unknown>(token, `/reception/deliveries/${reg.value.delivery.id}/uploaded`))
  if (!done.ok) return done
  onProgress(100)
  return { ok: true, value: { id: reg.value.delivery.id, hash: file.sha256, at: new Date().toISOString(), replayed: reg.value.replayed } }
}

// ── How it went, for both sides ──────────────────────────────────────────────
export type Standing = 'sending' | 'checking' | 'not-checked' | 'broken' | 'meets' | 'fails' | 'accepted' | 'returned'
export interface Stood extends ApiFaults { verdict: 'pending' | 'accepted' | 'rejected'; score: number | null; file_status?: string; uploaded?: boolean; person: boolean }
/** One word for it. What a person decided goes before what the program found. */
export function standingOf(d: Stood): Standing {
  if (d.person) return d.verdict === 'accepted' ? 'accepted' : 'returned'
  if (d.uploaded === false) return 'sending'
  if (d.file_status === 'damaged' || d.file_status === 'not_ifc' || d.file_status === 'mismatch') return 'broken'
  if (d.not_checked) return 'not-checked'
  return d.score === null || d.verdict === 'pending' ? 'checking' : d.verdict === 'accepted' ? 'meets' : 'fails'
}
