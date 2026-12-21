// ─── Is there probably an account on this browser? ────────────────────────────
// The static pages never load Clerk, so they cannot ask it. The app leaves one
// flag in this browser when it knows the answer, and every header reads it before
// first paint: "Sign in" or "My dashboard", with no flash. It is only a hint for
// which link to show and holds no identity; /dashboard checks the real session.

export const ACCOUNT_KEY = 'ifc-account'
export type AccountHint = 'in' | 'out' | 'off'

export function showAccount(hint: AccountHint): void {
  document.documentElement.dataset.acct = hint
}

/** status comes from cloudAccountStore. While Clerk loads, the last answer stands. */
export function rememberAccount(status: 'disabled' | 'loading' | 'anonymous' | 'signed-in'): void {
  if (typeof document === 'undefined') return
  if (status === 'disabled') { showAccount('off'); return }
  let known = false
  try {
    if (status === 'signed-in') localStorage.setItem(ACCOUNT_KEY, '1')
    else if (status === 'anonymous') localStorage.removeItem(ACCOUNT_KEY)
    known = localStorage.getItem(ACCOUNT_KEY) === '1'
  } catch { known = status === 'signed-in' }
  showAccount(known ? 'in' : 'out')
}

/** Same reading, inline, for the static pages. */
export const ACCOUNT_SCRIPT = `try{if(localStorage.getItem('${ACCOUNT_KEY}')==='1')document.documentElement.dataset.acct='in'}catch(e){}`

/** Where to go after signing in: ?redirect_url= when it is a page of this site, else the welcome. */
export function afterSignIn(search: string, origin: string): string {
  const to = new URLSearchParams(search).get('redirect_url')
  if (!to) return '/welcome'
  try {
    const u = new URL(to, origin)
    if (u.origin !== origin || /^\/sign-(in|up)(\/|$)/.test(u.pathname)) return '/welcome'
    return u.pathname + u.search + u.hash
  } catch { return '/welcome' }
}

const PENDING = 'ifc-after-sign-in'
/** afterSignIn for this page load. Signing in with Google or Microsoft leaves the site and
 *  comes back to #/sso-callback without the query, so the destination waits in this tab. */
export function signInDestination(): string {
  const { search, hash, origin } = window.location
  try {
    if (hash.includes('sso-callback') && !new URLSearchParams(search).has('redirect_url')) return sessionStorage.getItem(PENDING) ?? '/welcome'
    const to = afterSignIn(search, origin)
    sessionStorage.setItem(PENDING, to)
    return to
  } catch { return afterSignIn(search, origin) }
}
