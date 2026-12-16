// ─── Delivery control: requirements package ──────────────────────────────────
// A receiver's requirements for one delivery (IDS + Health Score minimum +
// profile + ISO 19650 naming) as a file it can keep, mail or attach to a BEP,
// and as a link that opens /delivery/ in submission-check mode.
//
// The package wraps the same RequirementsPayload the requirements links use
// (lib/requirements/requirements-link), so one sanitiser guards both doors and
// a link made here also works in the viewer's banner, and vice versa.

import {
  encodeRequirements, decodeRequirements, hasRequirement, sanitizeRequirements,
  MAX_REQUIREMENTS_URL_LEN, REQUIREMENTS_HASH_PREFIX, REQUIREMENTS_LINK_VERSION,
  type RequirementsPayload,
} from '../requirements/requirements-link'
import { canonicalJson, sha256Hex } from '../certify/canonical'

export const DELIVERY_PACKAGE_FORMAT = 'ifc-delivery-requirements'
export const DELIVERY_PACKAGE_VERSION = 1
export const DELIVERY_PACKAGE_EXT = '.ifcreq.json'
export const DELIVERY_PATH = '/delivery/'

export interface DeliveryPackageFile {
  format: typeof DELIVERY_PACKAGE_FORMAT
  version: number
  /** ISO timestamp of export. */
  created: string
  requirements: RequirementsPayload
}

export function packageToJson(payload: RequirementsPayload, now: Date = new Date()): string {
  const file: DeliveryPackageFile = {
    format: DELIVERY_PACKAGE_FORMAT,
    version: DELIVERY_PACKAGE_VERSION,
    created: now.toISOString(),
    requirements: payload,
  }
  return JSON.stringify(file, null, 2)
}

/** File name for a package: the title, slugged, plus the package extension. */
export function packageFileName(title: string): string {
  const slug = title.normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
  return `${slug || 'requirements'}${DELIVERY_PACKAGE_EXT}`
}

export type ParsedPackage =
  | { ok: true; payload: RequirementsPayload; source: 'package' | 'ids' }
  | { ok: false; reason: 'empty' | 'unknown-format' | 'no-requirement' }

/**
 * Read what a receiver (or a supplier) drops on the package box: a package
 * file, or a bare .ids — which becomes a package that only asks for that IDS.
 */
export function parsePackageText(text: string, fileName = '', fallbackTitle = 'IDS'): ParsedPackage {
  const trimmed = text.replace(/^﻿/, '').trim()
  if (!trimmed) return { ok: false, reason: 'empty' }
  if (trimmed.startsWith('<')) {
    if (!/<ids[\s>]/i.test(trimmed)) return { ok: false, reason: 'unknown-format' }
    const titleMatch = trimmed.match(/<title>([^<]{1,200})<\/title>/i)
    const payload = sanitizeRequirements({
      v: REQUIREMENTS_LINK_VERSION,
      t: titleMatch?.[1]?.trim() || fileName.replace(/\.ids$/i, '') || fallbackTitle,
      x: trimmed,
      xn: fileName || undefined,
    })
    return payload ? { ok: true, payload, source: 'ids' } : { ok: false, reason: 'no-requirement' }
  }
  let raw: unknown
  try { raw = JSON.parse(trimmed) } catch { return { ok: false, reason: 'unknown-format' } }
  const obj = raw as Partial<DeliveryPackageFile> | null
  // A bare payload (what a link carries) is accepted too.
  const inner = obj && typeof obj === 'object' && obj.format === DELIVERY_PACKAGE_FORMAT ? obj.requirements : raw
  if (obj && typeof obj === 'object' && obj.format === DELIVERY_PACKAGE_FORMAT && obj.version !== DELIVERY_PACKAGE_VERSION) {
    return { ok: false, reason: 'unknown-format' }
  }
  const payload = sanitizeRequirements(inner)
  if (payload) return { ok: true, payload, source: 'package' }
  return { ok: false, reason: inner && typeof inner === 'object' && 'v' in (inner as object) ? 'no-requirement' : 'unknown-format' }
}

export type DeliveryUrlResult =
  | { ok: true; url: string }
  | { ok: false; reason: 'no-requirement' | 'too-long' }

/** `<origin>/delivery/#r=<payload>` — the fragment never reaches a server. */
export async function buildDeliveryUrl(origin: string, payload: RequirementsPayload): Promise<DeliveryUrlResult> {
  if (!hasRequirement(payload)) return { ok: false, reason: 'no-requirement' }
  const base = origin.replace(/\/$/, '')
  const url = `${base}${DELIVERY_PATH}${REQUIREMENTS_HASH_PREFIX}${await encodeRequirements(payload)}`
  return url.length > MAX_REQUIREMENTS_URL_LEN ? { ok: false, reason: 'too-long' } : { ok: true, url }
}

/** Payload of a `#r=` fragment, or null. */
export async function packageFromHash(hash: string): Promise<RequirementsPayload | null> {
  if (!hash.startsWith(REQUIREMENTS_HASH_PREFIX)) return null
  return decodeRequirements(hash.slice(REQUIREMENTS_HASH_PREFIX.length))
}

/** Short stable id of a package (for report cross-checks): sha-256 prefix of its canonical JSON. */
export async function packageId(payload: RequirementsPayload): Promise<string> {
  // The gate travels with the package but is not part of what is delivered:
  // receiver and supplier share one id, so they share the policy too.
  const { g: _gate, ...rest } = payload
  return (await sha256Hex(canonicalJson(rest))).slice(0, 16)
}
