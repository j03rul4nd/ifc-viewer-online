// Keeping the brand, and saying when it could not be kept: a full browser is no
// reason to say "Saved". The one of before is given back, to undo.

import { COMPANY_BRAND_EVENT, COMPANY_BRAND_KEY, normalizeBrand, type CompanyBrand } from './company-brand'

export type Kept = { ok: true; before: string | null } | { ok: false; why: 'full' | 'closed' }
const tell = (): void => { window.dispatchEvent(new Event(COMPANY_BRAND_EVENT)) }
export function keepBrand(b: Partial<CompanyBrand> | null): Kept {
  const clean = b && normalizeBrand(b)
  try {
    const before = localStorage.getItem(COMPANY_BRAND_KEY)
    if (clean) localStorage.setItem(COMPANY_BRAND_KEY, JSON.stringify(clean)); else localStorage.removeItem(COMPANY_BRAND_KEY)
    tell(); return { ok: true, before }
  } catch (e) { return { ok: false, why: /quota/i.test((e as Error)?.name ?? '') ? 'full' : 'closed' } }
}
/** As it was, letter by letter. */
export function putBack(before: string | null): boolean { try { if (before === null) localStorage.removeItem(COMPANY_BRAND_KEY); else localStorage.setItem(COMPANY_BRAND_KEY, before); tell(); return true } catch { return false } }

const LAST = 'ifc-company-brand-last-v1'
/** The one that was taken off, whole: with the texts that somebody wrote. */
export const lastBrand = (): string | null => { try { return localStorage.getItem(LAST) } catch { return null } }
export function takeOff(): Kept {
  try {
    const before = localStorage.getItem(COMPANY_BRAND_KEY); localStorage.removeItem(COMPANY_BRAND_KEY)
    try { if (before) localStorage.setItem(LAST, before) } catch { /* it can still be undone from the screen */ }
    tell(); return { ok: true, before }
  } catch { return { ok: false, why: 'closed' } }
}
