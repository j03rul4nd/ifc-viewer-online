/**
 * Cloudflare Turnstile token for the email/lead forms.
 *
 * The script is loaded on demand — only when a form is submitted — never on
 * page load. The widget renders with `appearance: 'interaction-only'` in a
 * small fixed container: invisible unless Cloudflare asks for a click.
 */

export const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
export const DEFAULT_SITE_KEY = '0x4AAAAAAGmxXZAWIAP6Utnk'
const TIMEOUT_MS = 8_000

interface TurnstileApi {
  render(el: HTMLElement, opts: Record<string, unknown>): string
  execute(id: string): void
  remove(id: string): void
}

export interface TurnstileDeps {
  doc?: Document
  win?: { turnstile?: TurnstileApi }
  siteKey?: string
  timeoutMs?: number
}

let scriptPromise: Promise<TurnstileApi> | null = null

/** Test hook: forget the cached script load. */
export function resetTurnstileForTests(): void { scriptPromise = null }

export function turnstileSiteKey(): string {
  const k = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim()
  return k || DEFAULT_SITE_KEY
}

function loadScript(doc: Document, win: { turnstile?: TurnstileApi }): Promise<TurnstileApi> {
  if (win.turnstile) return Promise.resolve(win.turnstile)
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const s = doc.createElement('script')
    s.src = TURNSTILE_SCRIPT
    s.async = true
    s.onload = () => (win.turnstile ? resolve(win.turnstile) : reject(new Error('turnstile missing')))
    s.onerror = () => reject(new Error('turnstile load failed'))
    doc.head.appendChild(s)
  }).catch((e) => { scriptPromise = null; throw e })
  return scriptPromise
}

/** Resolves to a token, or null if the check could not run (the server then refuses). */
export async function getTurnstileToken(deps: TurnstileDeps = {}): Promise<string | null> {
  const doc = deps.doc ?? (typeof document !== 'undefined' ? document : undefined)
  const win = deps.win ?? (typeof window !== 'undefined' ? (window as unknown as { turnstile?: TurnstileApi }) : undefined)
  if (!doc || !win) return null
  // Cross-origin isolated pages (COEP, needed by the WASM viewer) block the
  // Turnstile iframe, so the widget never answers there: skip it.
  if ((win as unknown as { crossOriginIsolated?: boolean }).crossOriginIsolated) return null
  let api: TurnstileApi
  try { api = await loadScript(doc, win) } catch { return null }

  const box = doc.createElement('div')
  box.setAttribute('data-turnstile', '')
  box.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:2147483647'
  doc.body.appendChild(box)

  return new Promise<string | null>((resolve) => {
    let id = ''
    let done = false
    const finish = (token: string | null) => {
      if (done) return
      done = true
      clearTimeout(timer)
      try { if (id) api.remove(id) } catch { /* already gone */ }
      box.remove()
      resolve(token)
    }
    const timer = setTimeout(() => finish(null), deps.timeoutMs ?? TIMEOUT_MS)
    try {
      id = api.render(box, {
        sitekey: deps.siteKey ?? turnstileSiteKey(),
        execution: 'execute',
        appearance: 'interaction-only',
        callback: (t: string) => finish(t),
        'error-callback': () => finish(null),
        'expired-callback': () => finish(null),
        'timeout-callback': () => finish(null),
      })
      api.execute(id)
    } catch {
      finish(null)
    }
  })
}
