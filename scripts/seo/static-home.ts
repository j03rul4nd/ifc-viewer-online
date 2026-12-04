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

export const STATIC_HOME_CLASS = 'static-home'

const JS_NOTE = /<p>\s*<strong>JavaScript is required[\s\S]*?<\/p>/i

const STYLE = `<style data-static-home>
.${STATIC_HOME_CLASS}{box-sizing:border-box;max-width:860px;margin:0 auto;padding:32px 16px 64px;font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;color:#ecebe7;height:100%;overflow:auto}
.${STATIC_HOME_CLASS} h1{font-size:28px;line-height:1.25;margin:0 0 12px}
.${STATIC_HOME_CLASS} h2{font-size:21px;margin:32px 0 8px}
.${STATIC_HOME_CLASS} h3{font-size:16px;margin:16px 0 4px}
.${STATIC_HOME_CLASS} p,.${STATIC_HOME_CLASS} li,.${STATIC_HOME_CLASS} td,.${STATIC_HOME_CLASS} th{color:#b2b1ab}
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
@media (prefers-color-scheme: light){.${STATIC_HOME_CLASS}{color:#1c1b16}.${STATIC_HOME_CLASS} p,.${STATIC_HOME_CLASS} li,.${STATIC_HOME_CLASS} td,.${STATIC_HOME_CLASS} th{color:#4e4d48}.${STATIC_HOME_CLASS} a{color:#00696a}.sh-nav ul{background:#fff}}
</style>`

const PRICING: Record<string, string> = {
  en: 'pricing', es: 'precios', de: 'preise', fr: 'tarifs', pt: 'precos',
  it: 'prezzi', ca: 'preus', zh: 'pricing', ja: 'pricing', th: 'pricing',
}

/**
 * Small nav for the static first paint: logo + one menu (<details>, native
 * keyboard + aria-expanded) so it fits 320px; on desktop the links sit inline.
 */
export function staticNav(lang: string): string {
  const l = lang in PRICING ? lang : 'en'
  const base = l === 'en' ? '/' : `/${l}/`
  return `<nav class="sh-nav" aria-label="Main navigation"><a href="${base}">IFC Viewer</a>` +
    `<details><summary>Menu</summary><ul>` +
    `<li><a href="${base}${PRICING[l]}/">Pricing</a></li>` +
    `<li><a href="${base}blog/">Blog</a></li>` +
    `<li><a href="https://github.com/j03rul4nd/ifc-viewer-online" rel="noopener">GitHub</a></li>` +
    `</ul></details></nav>`
}

/** Unwrap a block's single inline-styled wrapper <div>, if that is all it is. */
function unwrap(inner: string): string {
  const m = /^\s*<div style="[^"]*">([\s\S]*)<\/div>\s*$/.exec(inner)
  return m ? m[1] : inner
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
  const root = `<div id="root"><div class="${STATIC_HOME_CLASS}">\n${staticNav(lang)}\n${parts.join('\n')}\n</div></div>`
  let out = rest.replace('<div id="root"></div>', `${note ? `<noscript>${note}</noscript>\n    ` : ''}${root}`)
  out = out.replace('</head>', `${STYLE}\n</head>`)
  return out
}
