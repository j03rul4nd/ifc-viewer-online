// ── Is the shared workspace open? What the sale pages may promise ────────────
// Selling Pro and having the workspace open are two decisions. These pages speak
// of kept projects, files received by link, roles, approvals and client pages as
// usable only when the build opens all of them, with the app's own switches:
//
//   VITE_FEATURE_WORKSPACE + VITE_FEATURE_ROUND   the workspace and its history
//   VITE_FEATURE_SUPPLIER_UPLOAD                  files received by link (/deliver)
//   VITE_FEATURE_CLIENT_PAGES                     published client pages
//
// Off (the committed pages): what works while it is a preview, the rest marked as
// coming. Read from the shell only, like buy-online.ts:
//
//   npx tsx scripts/seo/sale-pages.ts on --workspace

import type { PricingLang } from '../../src/lib/pricing/pricing-paths'
import { READY_COPY, type ReadyCopy } from './pricing/workspace-ready-copy'

export const WORKSPACE_FLAGS = ['VITE_FEATURE_WORKSPACE', 'VITE_FEATURE_ROUND', 'VITE_FEATURE_SUPPLIER_UPLOAD', 'VITE_FEATURE_CLIENT_PAGES'] as const

/** All of them, written 'true': the app reads two of the four that strictly. */
export function workspaceReady(env: Record<string, unknown> = process.env): boolean {
  return WORKSPACE_FLAGS.every((f) => String(env[f] ?? '').trim() === 'true')
}

export const WORKSPACE_READY = workspaceReady()

/** Says in the page which texts it carries; the build reads it (sale-pages.ts). */
export const WORKSPACE_STAMP = `<meta name="x-workspace" content="${WORKSPACE_READY ? 'on' : 'off'}" />`

const COMING: Record<PricingLang, string> = {
  en: 'coming', es: 'próximamente', de: 'demnächst', fr: 'bientôt', pt: 'em breve', it: 'in arrivo', ca: 'aviat', zh: '即将推出', ja: '近日公開', th: 'เร็ว ๆ นี้',
}
/** Marked as coming: it never gets the tick of what a plan already gives. */
export const isComing = (lang: PricingLang, s: string): boolean => s.includes(COMING[lang])

/** `base` with the strings of `change`. An object patches an array by position; an array replaces it. */
export function patched<T>(base: T, change: unknown): T {
  if (change === undefined) return base
  if (typeof change !== 'object' || change === null || Array.isArray(change)) return change as T
  const by = change as Record<string, unknown>
  for (const k of Object.keys(by)) if (Array.isArray(base) && !(Number(k) < base.length)) throw new Error(`workspace copy: no item ${k}`)
  if (Array.isArray(base)) return base.map((x, i) => patched(x, by[i])) as T
  return { ...base, ...Object.fromEntries(Object.entries(by).map(([k, v]) => [k, patched((base as Record<string, unknown> | undefined)?.[k], v)])) } as T
}

/** The copy of every language, with the texts of an open workspace when it is open. */
export function whenReady<T>(copy: Record<PricingLang, T>, part: keyof ReadyCopy, ready = WORKSPACE_READY): Record<PricingLang, T> {
  if (!ready) return copy
  return Object.fromEntries((Object.keys(copy) as PricingLang[]).map((l) => [l, patched(copy[l], READY_COPY[l][part])])) as Record<PricingLang, T>
}
