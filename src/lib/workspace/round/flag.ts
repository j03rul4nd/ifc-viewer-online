// ─── Is La Ronda on? ─────────────────────────────────────────────────────────
// Off for everybody. On when the build says so (`VITE_FEATURE_ROUND=true|1`) or
// for a tab opened once with `?round=1`, as the pricing preview does
// (lib/pricing/pricing-preview). `?round=0` turns it off again.

const STORAGE_KEY = 'ifc:round'

export function isRoundOn(search: string = typeof location !== 'undefined' ? location.search : ''): boolean {
  const v = import.meta.env.VITE_FEATURE_ROUND as string | undefined
  const param = new URLSearchParams(search).get('round')
  try {
    if (param === '1') sessionStorage.setItem(STORAGE_KEY, '1')
    else if (param === '0') sessionStorage.setItem(STORAGE_KEY, '0')
    const own = sessionStorage.getItem(STORAGE_KEY)
    if (own) return own === '1'
  } catch {
    // Storage blocked: the address alone decides.
    if (param) return param === '1'
  }
  return v === 'true' || v === '1'
}
