// The site evidence (docs/SITE_EVIDENCE.md), off for everybody. On when the
// build says so (`VITE_FEATURE_SITE`) or for a tab opened once with `?site=1`.

const KEY = 'ifc:site'
export function isSiteOn(search: string = typeof location !== 'undefined' ? location.search : ''): boolean {
  const v = import.meta.env.VITE_FEATURE_SITE as string | undefined, param = new URLSearchParams(search).get('site')
  try {
    if (param === '1' || param === '0') sessionStorage.setItem(KEY, param)
    const own = sessionStorage.getItem(KEY)
    if (own) return own === '1'
  } catch { if (param) return param === '1' }
  return v === 'true' || v === '1'
}
