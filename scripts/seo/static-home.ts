// ── Home pages: the text as visible HTML, not only <noscript> ───────────────────
//
// The ten homes stated their content (h1, pictures, features, FAQ, links) inside
// <noscript>. A crawler that does not run JS got it, but nobody else could see it,
// and a page whose only body text is in <noscript> reads as thin. This moves that
// content into <div id="root">, where it is the real first paint. React's
// createRoot().render() replaces the children of #root on mount, so the app takes
// over exactly as before (same mechanism as the /delivery/ and /twin-builder/
// shells). Only the "JavaScript is required" note stays in <noscript>.
//
// Apply to a finished home document only: the blog, legal, delivery... shells
// use dist/index.html as their template and expect an empty #root.

import { SITE_HEADER_CSS, siteHeaderHtml } from '../../src/lib/site-nav/site-nav'
import { HOME_COPY, homeLang } from '../../src/components/landing/home-copy'
import { STORY } from '../../src/components/landing/home-story'
import { clip } from '../../src/components/landing/home-film'
import { HERO_IMAGE, HOME_IMAGE_DIR, SHOWCASE_COPY } from '../../src/components/landing/home-showcase'

export const STATIC_HOME_CLASS = 'static-home'

const JS_NOTE = /<p>\s*<strong>JavaScript is required[\s\S]*?<\/p>/i

const STYLE = `<style data-static-home>
.${STATIC_HOME_CLASS}{box-sizing:border-box;max-width:1256px;margin:0 auto;padding:32px 16px 64px;font:16px/1.6 Geist,system-ui,-apple-system,"Segoe UI",sans-serif;color:#ecebe7;height:100%;overflow:auto}
.${STATIC_HOME_CLASS} .top{display:flex;align-items:baseline;justify-content:space-between;gap:24px;font-size:16px;line-height:1.4}
.${STATIC_HOME_CLASS} h1{font-size:inherit;font-weight:500;letter-spacing:-.01em;margin:0}
.${STATIC_HOME_CLASS} .top p{display:none;margin:0;color:#94928d}
@media (min-width:640px){.${STATIC_HOME_CLASS}{padding:48px 28px 64px}.${STATIC_HOME_CLASS} .top{font-size:18px}.${STATIC_HOME_CLASS} .top p{display:block}}
.${STATIC_HOME_CLASS} h2{font-size:21px;margin:32px 0 8px}
.${STATIC_HOME_CLASS} .top+h2{font-size:clamp(42px,5.4vw,78px);line-height:.98;letter-spacing:-.05em;font-weight:500;margin:12px 0 20px -.05em;text-wrap:balance;word-break:auto-phrase;overflow-wrap:normal}
.${STATIC_HOME_CLASS} .top+h2:lang(zh),.${STATIC_HOME_CLASS} .top+h2:lang(ja){font-size:clamp(36px,4.6vw,66px);line-height:1.14;letter-spacing:-.02em}
.${STATIC_HOME_CLASS} .top+h2:lang(th){font-size:clamp(36px,4.6vw,66px);line-height:1.24;letter-spacing:-.01em}
@media (min-width:640px){.${STATIC_HOME_CLASS} .top+h2{margin:16px 0 24px -.05em}.${STATIC_HOME_CLASS} .top+h2+p{white-space:pre-line}}
.${STATIC_HOME_CLASS} h3{font-size:16px;margin:16px 0 4px}
.${STATIC_HOME_CLASS} p{max-width:620px}
.${STATIC_HOME_CLASS} .top+h2+p{max-width:620px;font-size:clamp(17px,2.9vw,19px);line-height:1.45;margin:0}
.${STATIC_HOME_CLASS} .first-picture{display:block;width:100%;aspect-ratio:9/16;object-fit:cover;margin:32px 0 24px;border-radius:16px}
@media (min-width:640px){.${STATIC_HOME_CLASS} .first-picture{aspect-ratio:16/9;margin-top:40px}}
.${STATIC_HOME_CLASS} p,.${STATIC_HOME_CLASS} li,.${STATIC_HOME_CLASS} td,.${STATIC_HOME_CLASS} th{color:#b2b1ab}
.${STATIC_HOME_CLASS} a{color:#55cac3}
.${STATIC_HOME_CLASS} img{max-width:100%;height:auto;border-radius:8px}
.${STATIC_HOME_CLASS} figure{margin:16px 0}
.${STATIC_HOME_CLASS}{overflow-wrap:anywhere}
.${STATIC_HOME_CLASS} table{border-collapse:collapse;width:100%;display:block;overflow-x:auto;max-width:100%}
.${STATIC_HOME_CLASS} pre{max-width:100%;overflow-x:auto}
.${STATIC_HOME_CLASS} td,.${STATIC_HOME_CLASS} th{color:#b2b1ab}
.${STATIC_HOME_CLASS} a{color:#55cac3}
.${STATIC_HOME_CLASS} img{max-width:100%;height:auto;border-radius:8px}
.${STATIC_HOME_CLASS} figure{margin:16px 0}
.${STATIC_HOME_CLASS}{overflow-wrap:anywhere}
.${STATIC_HOME_CLASS} table{border-collapse:collapse;width:100%;display:block;overflow-x:auto;max-width:100%}
.${STATIC_HOME_CLASS} pre{max-width:100%;overflow-x:auto}
.sh-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;position:relative;margin:-16px 0 16px}
.sh-nav>a{font-weight:600;text-decoration:none;color:inherit}
.sh-nav details{position:relative}
.sh-nav summary{cursor:pointer;list-style:none;padding:6px 12px;border:1px solid #34332e;border-radius:8px}
.sh-nav summary::-webkit-details-marker{display:none}
.sh-nav ul{position:absolute;right:0;top:100%;margin:4px 0 0;padding:8px;list-style:none;min-width:160px;background:#16150f;border:1px solid #34332e;border-radius:10px;z-index:2}
.sh-nav li a{display:block;padding:8px}
@media (min-width:768px){.sh-nav summary{display:none}.sh-nav details>ul{position:static;display:flex;gap:12px;background:none;border:0;margin:0;padding:0;min-width:0}.sh-nav li a{padding:0}}
.${STATIC_HOME_CLASS} td,.${STATIC_HOME_CLASS} th{border-bottom:1px solid #34332e;padding:6px 8px;text-align:left}
@media (prefers-color-scheme: light){.${STATIC_HOME_CLASS}{color:#1c1b16}.${STATIC_HOME_CLASS} p,.${STATIC_HOME_CLASS} li,.${STATIC_HOME_CLASS} td,.${STATIC_HOME_CLASS} th{color:#4e4d48}.${STATIC_HOME_CLASS} a{color:#00696a}.${STATIC_HOME_CLASS} .top p{color:#6b6a64}}
</style>`

/** Unwrap a block's single inline-styled wrapper <div>, if that is all it is. */
function unwrap(inner: string): string {
  const m = /^\s*<div style="[^"]*">([\s\S]*)<\/div>\s*$/.exec(inner)
  return m ? m[1] : inner
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * The first screen as the app will draw it: the h1 beside the IFC versions, the
 * large h2, one paragraph and the still of the film. So nothing jumps when React
 * takes over. A document without the home's two headings is left as it is.
 */
function likeTheApp(content: string, lang: string): string {
  const l = homeLang(lang)
  const { kicker, promise } = HOME_COPY[l]
  const heads = new RegExp(`<h1>${esc(kicker)}</h1>\\s*(<h2>[^<]*</h2>)`)
  const m = heads.exec(content)
  // index.html is written by hand, with plain spaces where the copy has no-break ones.
  if (!m || m[1] !== `<h2>${esc(promise).replace(/\u00a0/g, ' ')}</h2>` && m[1] !== `<h2>${esc(promise)}</h2>`) return content
  const small = clip('cover-tall', l)
  const picture = `<picture><source media="(max-width: 639px)" type="image/webp" srcset="${small.poster}"><img class="first-picture" src="/${HOME_IMAGE_DIR}${HERO_IMAGE.file}-${Math.max(...HERO_IMAGE.webp)}.webp" srcset="${HERO_IMAGE.webp.map((w) => `/${HOME_IMAGE_DIR}${HERO_IMAGE.file}-${w}.webp ${w}w`).join(', ')}" sizes="(max-width: 1240px) 100vw, 1200px" alt="${esc(SHOWCASE_COPY[l].heroAlt)}" width="${HERO_IMAGE.width}" height="${HERO_IMAGE.height}" decoding="async"></picture>`
  const from = m.index + m[0].length
  const end = content.indexOf('</p>', from) + 4
  const top = `<div class="top"><h1>${esc(kicker)}</h1><p>${esc(STORY[l].facts)}</p></div><h2>${esc(promise)}</h2>`
  return `${content.slice(0, m.index)}${top}${content.slice(from, end).trim()}${picture}${content.slice(end)}`
}

/**
 * Move every <noscript> block's content into #root, keeping a <noscript> with the
 * JavaScript note only. Idempotent; a document without an empty #root is returned
 * unchanged.
 */
export function moveNoscriptToRoot(html: string): string {
  if (html.includes(`class="${STATIC_HOME_CLASS}"`) || !html.includes('<div id="root"></div>')) return html
  const parts: string[] = []
  let note = ''
  const rest = html.replace(/<noscript>([\s\S]*?)<\/noscript>\s*/g, (_, inner: string) => {
    const js = JS_NOTE.exec(inner)
    if (js && !note) note = js[0]
    const content = unwrap(inner.replace(JS_NOTE, '')).trim()
    if (content) parts.push(content)
    return ''
  })
  if (!parts.length) return html
  const lang = /<html[^>]*\blang="([a-z]{2})/i.exec(rest)?.[1]?.toLowerCase() ?? 'en'
  const root = `<div id="root">${siteHeaderHtml(lang, { path: lang === 'en' ? '/' : `/${lang}/` })}<div class="${STATIC_HOME_CLASS}">\n${likeTheApp(parts.join('\n'), lang)}\n</div></div>`
  let out = rest.replace('<div id="root"></div>', `${note ? `<noscript>${note}</noscript>\n    ` : ''}${root}`)
  out = out.replace('</head>', `${STYLE}\n<style>${SITE_HEADER_CSS}</style>\n</head>`)
  return out
}
