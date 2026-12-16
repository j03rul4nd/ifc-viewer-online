// ─── What has been verified, said plainly in the UI ──────────────────────────
// Flip an entry to 'server' only after trying it against a real OpenCDE
// server, and note which one in docs/OPENCDE.md.

export type Verified = 'server' | 'spec'

export const VERIFIED: Record<'discovery' | 'oauth' | 'bcf' | 'documents' | 'offline', Verified> = {
  discovery: 'spec', oauth: 'spec', bcf: 'spec', documents: 'spec', offline: 'spec',
}

/** Where connection details live. The token is kept for this tab only. */
export const CONNECTION_KEY = 'ifc-opencde-connection'
export const TOKEN_KEY = 'ifc-opencde-token'
export const LAST_SYNC_KEY = 'ifc-opencde-last-sync'
export const CALLBACK_PATH = '/opencde-callback.html'
/** Cloudflare Pages serves the page without `.html` (308, query kept); the dev server keeps it. */
export const isCallbackPath = (p: string): boolean => p === CALLBACK_PATH || p === CALLBACK_PATH.replace(/\.html$/, '')
