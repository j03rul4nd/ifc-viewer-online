// ── Static shell for /sign-up/ ──────────────────────────────────────────────────
//
// The landings' "next steps" link the account page. As a SPA route it had no file,
// so a crawler got the root shell (canonical "/") from an unslashed URL. This writes
// dist/sign-up/index.html: the app shell with its own title and canonical, marked
// noindex (an account form is not a search result), no home hreflang or structured
// data. React mounts on it as on any route.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const SITE = (process.env.VITE_SITE_URL || 'https://www.ifcvieweronline.eu').replace(/\/$/, '')
export const SIGNUP_PATH = '/sign-up/'
const TITLE = 'Create a free account — IFC Viewer Online'
const DESCRIPTION = 'Create a free IFC Viewer Online account to keep your checks and share reports with your team or client.'

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function renderSignupShell(template: string): string {
  const canonical = `${SITE}${SIGNUP_PATH}`
  let html = template
  const set = (re: RegExp, v: string) => { html = html.replace(re, `$1${v}$2`) }
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(TITLE)}</title>`)
  set(/(<meta\s+name="description"\s+content=")[^"]*(")/, esc(DESCRIPTION))
  set(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, esc(canonical))
  set(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, esc(TITLE))
  set(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, esc(DESCRIPTION))
  set(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, esc(canonical))
  if (/<meta\s+name="robots"/.test(html)) set(/(<meta\s+name="robots"\s+content=")[^"]*(")/, 'noindex,follow')
  else html = html.replace('</head>', '  <meta name="robots" content="noindex,follow" />\n</head>')
  html = html.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/>\s*/g, '')
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '')
  return html
}

export function generateSignupPage(distDir: string): { pages: number; errors: number } {
  const indexPath = path.join(distDir, 'index.html')
  if (!existsSync(indexPath)) return { pages: 0, errors: 0 }
  const html = renderSignupShell(readFileSync(indexPath, 'utf-8'))
  const out = path.join(distDir, 'sign-up')
  mkdirSync(out, { recursive: true })
  writeFileSync(path.join(out, 'index.html'), html)
  return { pages: 1, errors: 0 }
}
