// Writes the standalone explainer drawings to public/images/explainers/
// (<scene>.svg in English, <scene>.<lang>.svg for the other languages) and,
// with --preview <dir>, an HTML page with every figure for visual review.
//   npx tsx scripts/iso/build-explainers.ts [--preview <dir>]
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { explainerCss, explainerFigure, explainerFragment, explainerSvgFile } from './figure'
import { ISO_STRINGS } from './strings'
import type { SceneId } from './scenes'
import { VARIANTS } from './variants'
import { TOKEN_CSS } from '../seo/landing-chrome'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const EXPLAINER_DIR = join(ROOT, 'public', 'images', 'explainers')
export const SCENES: SceneId[] = ['clash', 'ids', 'bcf', 'flow', ...VARIANTS]

/** Scenes used by blog posts ({ type: 'explainer' }), written as HTML fragments ×10 languages. */
export const BLOG_SCENES: SceneId[] = ['clash-void', 'clash-reroute', 'ids-sieve', 'ids-inspector', 'ids-heatmap', 'bcf-viewpoints', 'bcf-lifecycle', 'flow-versions', 'flow-gate']
export const FRAGMENT_DIR = join(EXPLAINER_DIR, 'fig')

export function writeFragments(): { files: number; bytes: number } {
  mkdirSync(FRAGMENT_DIR, { recursive: true })
  let files = 0, bytes = 0
  for (const lang of Object.keys(ISO_STRINGS)) for (const id of BLOG_SCENES) {
    const html = explainerFragment(id, lang)
    writeFileSync(join(FRAGMENT_DIR, `${id}.${lang}.html`), html)
    files++; bytes += html.length
  }
  return { files, bytes }
}

export function writeExplainers(): { files: number; bytes: number } {
  mkdirSync(EXPLAINER_DIR, { recursive: true })
  let files = 0, bytes = 0
  for (const lang of ['en']) { // other languages are inline on the pages; files on request
    for (const id of SCENES) {
      const svg = explainerSvgFile(id, lang)
      writeFileSync(join(EXPLAINER_DIR, lang === 'en' ? `${id}.svg` : `${id}.${lang}.svg`), svg)
      files++; bytes += svg.length
    }
  }
  return { files, bytes }
}

const args = process.argv.slice(2)
if (process.argv[1] && fileURLToPath(import.meta.url).replace(/\\/g, '/').endsWith(process.argv[1].replace(/\\/g, '/').replace(/^.*scripts\//, 'scripts/'))) {
  const r = writeExplainers()
  console.log(`[explainers] ${r.files} files, ${(r.bytes / 1024).toFixed(0)} KB`)
  const fr = writeFragments()
  console.log(`[explainers] ${fr.files} blog fragments, ${(fr.bytes / 1024).toFixed(0)} KB`)
  const i = args.indexOf('--preview')
  if (i >= 0) {
    const dir = args[i + 1]
    const lang = args[args.indexOf('--lang') + 1] && args.includes('--lang') ? args[args.indexOf('--lang') + 1] : 'en'
    const theme = args.includes('--light') ? ' data-theme="light"' : args.includes('--dark') ? ' data-theme="dark"' : ''
    const figs = SCENES.map((id) => explainerFigure(id, lang))
    figs.forEach((f, k) => console.log(SCENES[k], (f.length / 1024).toFixed(1), 'KB'))
    const html = `<!doctype html><html lang="${lang}"${theme}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${TOKEN_CSS}body{margin:0;font-family:system-ui,sans-serif}main{max-width:1180px;margin:0 auto;padding:24px 16px}${explainerCss()}</style></head><body><main>${figs.map((f, k) => `<section id="s-${SCENES[k]}">${f}</section>`).join('')}</main></body></html>`
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, `preview-${lang}.html`), html)
  }
}
