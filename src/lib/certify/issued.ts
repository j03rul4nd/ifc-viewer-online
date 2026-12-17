// ─── Certificates this browser knows ─────────────────────────────────────────
// The viewer issues a certificate and shows its link once. This keeps the link,
// the file name (the server never sees it) and the last status the server gave.
// The certificate itself stays on the server; this is only an address book.

import { useSyncExternalStore } from 'react'
import { getCertificate, type CertificateEntry, type CertifyResponse } from '../cloud/api-client'
import { computeCertHash } from './canonical'

export type IssuedStatus = 'valid' | 'revoked' | 'missing'

export interface IssuedCert {
  hash: string
  url: string
  /** Null when it was added by link: the server does not know the name. */
  file: string | null
  fileHash: string
  score: number
  /** When the file was checked, from the signed payload. */
  at: string
  status: IssuedStatus
}

const KEY = 'ifc:issued-certificates:v1'
export const MAX_CERTS = 500
const HEX = /^[0-9a-f]{64}$/

let cache: { raw: string | null; list: IssuedCert[] } | null = null
const subs = new Set<() => void>()

function valid(v: unknown): v is IssuedCert {
  const c = v as IssuedCert
  return !!c && typeof c === 'object' && typeof c.hash === 'string' && HEX.test(c.hash) && typeof c.fileHash === 'string'
    // Opened as a link: never anything but a web address.
    && typeof c.url === 'string' && /^https?:\/\//.test(c.url) && (c.file === null || typeof c.file === 'string')
    && Number.isFinite(c.score) && typeof c.at === 'string' && !Number.isNaN(Date.parse(c.at)) && ['valid', 'revoked', 'missing'].includes(c.status)
}

export function loadIssued(): IssuedCert[] {
  let raw: string | null = null
  try { raw = localStorage.getItem(KEY) } catch { return cache?.list ?? [] }
  if (cache && cache.raw === raw) return cache.list
  let list: IssuedCert[] = []
  try { const v = raw ? (JSON.parse(raw) as { certs?: unknown }).certs : []; list = Array.isArray(v) ? v.filter(valid) : [] } catch { /* unreadable: start empty */ }
  cache = { raw, list }
  return list
}

function change(f: (l: IssuedCert[]) => IssuedCert[]): boolean {
  const list = f(loadIssued()).slice(0, MAX_CERTS), raw = JSON.stringify({ v: 1, certs: list })
  try { localStorage.setItem(KEY, raw) } catch { return false }
  cache = { raw, list }
  subs.forEach((s) => s())
  return true
}

/** Newest first. Issuing the same result again gives the same certificate, so it is kept once. */
function put(c: IssuedCert): boolean {
  return change((l) => {
    const before = l.find((x) => x.hash === c.hash)
    return [{ ...c, file: c.file ?? before?.file ?? null }, ...l.filter((x) => x.hash !== c.hash)].sort((a, b) => b.at.localeCompare(a.at))
  })
}

export function recordIssued(r: CertifyResponse, fileName: string): boolean {
  const c: IssuedCert = { hash: r.cert_hash, url: r.verify_url, file: fileName, fileHash: r.payload.file_hash_sha256, score: r.payload.health_score, at: r.payload.validated_at, status: 'valid' }
  return valid(c) && put(c)
}

/** Takes it off this list only: the certificate stays valid for whoever has the link. */
export const forgetIssued = (hash: string): boolean => change((l) => l.filter((c) => c.hash !== hash))

/** The certificate's code, from its link or on its own. */
export function hashFrom(text: string): string | null {
  return /(?:^|[^0-9a-f])([0-9a-f]{64})(?![0-9a-f])/.exec(text.trim().toLowerCase())?.[1] ?? null
}

type Lookup = typeof getCertificate
export type Outcome = 'ok' | 'not-a-link' | 'missing' | 'offline' | 'no-room'

const statusOf = (e: CertificateEntry): IssuedStatus => (e.status === 'revoked' ? 'revoked' : 'valid')

async function entryFor(hash: string, lookup: Lookup): Promise<CertificateEntry | 'missing' | 'offline'> {
  const r = await lookup(hash)
  if (!r.ok) return r.error.code === 'not_found' ? 'missing' : 'offline'
  // A file's code also finds certificates; only the certificate's own code counts here.
  for (const e of r.value.certificates) if ((await computeCertHash(e.payload)) === hash) return e
  return 'missing'
}

export async function addByLink(text: string, origin: string, lookup: Lookup = getCertificate): Promise<Outcome> {
  const hash = hashFrom(text)
  if (!hash) return 'not-a-link'
  const e = await entryFor(hash, lookup)
  if (typeof e === 'string') return e
  const c: IssuedCert = { hash, url: `${origin}/verify/${hash}`, file: null, fileHash: e.payload.file_hash_sha256, score: e.payload.health_score, at: e.payload.validated_at, status: statusOf(e) }
  return valid(c) && put(c) ? 'ok' : 'no-room'
}

/** Asks the server for each one, in turn. Without an answer the last known status stays. */
export async function recheck(lookup: Lookup = getCertificate): Promise<{ checked: number; offline: number }> {
  let checked = 0, offline = 0
  for (const c of loadIssued()) {
    const e = await entryFor(c.hash, lookup)
    if (e === 'offline') { offline++; continue }
    checked++
    const status = e === 'missing' ? 'missing' : statusOf(e)
    if (status !== c.status) change((l) => l.map((x) => (x.hash === c.hash ? { ...x, status } : x)))
  }
  return { checked, offline }
}

/** The signed document, as the viewer gives it when issuing. */
export async function signedDocument(hash: string, lookup: Lookup = getCertificate): Promise<string | null> {
  const e = await entryFor(hash, lookup)
  return typeof e === 'string' ? null : JSON.stringify({ payload: e.payload, signature: e.signature, key_id: e.key_id }, null, 2)
}

function subscribe(cb: () => void): () => void {
  subs.add(cb)
  const other = (e: StorageEvent): void => { if (e.key === KEY || e.key === null) cb() }
  addEventListener('storage', other)
  return () => { subs.delete(cb); removeEventListener('storage', other) }
}

export const useIssued = (): IssuedCert[] => useSyncExternalStore(subscribe, loadIssued, loadIssued)
