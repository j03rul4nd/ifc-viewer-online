// The shared site header and footer (src/lib/site-nav) for generators written in plain JavaScript.
//   const { css, header, script } = siteHeader('es', { path: '/es/tracking-globe/' })
import { buildSync } from 'esbuild'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const at = (p) => fileURLToPath(new URL(p, import.meta.url))
const { text } = buildSync({ stdin: { contents: "export * from './site-nav'; export * from './site-footer'", resolveDir: at('../src/lib/site-nav'), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'neutral' }).outputFiles[0]
const nav = await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`)

export const siteHeader = (lang, options = {}) => ({
  css: nav.SITE_HEADER_CSS,
  header: nav.siteHeaderHtml(lang, options),
  script: `<script>${nav.siteHeaderScript(readFileSync(at('../src/lib/site-nav/behaviour.js'), 'utf8'))}</script>`,
})

/** The shared site footer: const { css, footer } = siteFooter('es', { langs, related }) */
export const siteFooter = (lang, options = {}) => ({ css: nav.SITE_FOOTER_CSS, footer: nav.siteFooterHtml(lang, options) })
