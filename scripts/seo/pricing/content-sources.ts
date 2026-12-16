// ─── Where public copy lives, and how to read its strings ────────────────────
// Shared by the price guard (src/lib/pricing/plans-guard.test.ts) and the
// tokenizer (tokenize-prices.ts). Generated HTML is not listed: it is rebuilt
// from these sources.
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

function walk(dir: string, keep: (f: string) => boolean): string[] {
  const out: string[] = []
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...walk(p, keep))
    else if (keep(p)) out.push(p)
  }
  return out
}
const notTest = (f: string) => !/\.test\.|\.spec\./.test(f)

/** Content whose strings go through resolvePriceTokens (placeholders allowed, literal plan prices not). */
export function CONTENT_SOURCES(): string[] {
  const r = (p: string) => join(ROOT, p)
  return [
    ...walk(r('src/lib'), (f) => /[\/]blog-[^\/]+\.ts$/.test(f) && notTest(f) && !/blog-i18n[\/]index\.ts$/.test(f)),
    ...walk(r('src/lib/blog-i18n'), (f) => f.endsWith('.ts') && notTest(f)),
    ...walk(r('src/lib/leads/mail-copy'), (f) => f.endsWith('.ts') && notTest(f)),
    ...['core-landings', 'offer-landings', 'solution-landings'].flatMap((d) =>
      walk(r(`scripts/seo/${d}`), (f) => /copy-[a-z]{2}\.ts$/.test(f))),
  ].filter((f, i, a) => a.indexOf(f) === i)
}

/** Other public copy with no placeholder pass: must carry no plan price at all, only links to /pricing/. */
export function PLAIN_SOURCES(): string[] {
  const r = (p: string) => join(ROOT, p)
  return [
    ...walk(r('scripts/seo/help'), (f) => f.endsWith('.ts') && notTest(f)),
    ...walk(r('scripts/seo/integrations'), (f) => f.endsWith('.ts') && notTest(f)),
    // workspace.json is keyed by the catalogue's English strings (built from PRICES), so it is skipped.
    ...walk(r('src/locales'), (f) => f.endsWith('.json') && !/[\\/]workspace\.json$/.test(f)),
    ...walk(r('content'), (f) => /\.(md|txt|html)$/.test(f)),
    r('README.md'),
  ].filter((f) => existsSync(f))
}

export interface Literal { start: number; end: number; body: string }

/** Every quoted string in a TS or JSON source (body = between the quotes); MD/HTML files are one literal each. */
export function stringLiterals(src: string, file = '.ts'): Literal[] {
  if (!/\.(ts|json)$/.test(file)) return [{ start: 0, end: src.length, body: src }]
  const out: Literal[] = []
  const re = file.endsWith('.json') ? /(")((?:\\[\s\S]|(?!\1)[^\\])*)\1/g : /(["'`])((?:\\[\s\S]|(?!\1)[^\\])*)\1/g
  let m: RegExpExecArray | null
  while ((m = re.exec(src))) {
    if (m[1] !== '`' && m[2].includes('\n')) { re.lastIndex = m.index + 1; continue }
    out.push({ start: m.index + 1, end: m.index + 1 + m[2].length, body: m[2] })
  }
  return out
}
