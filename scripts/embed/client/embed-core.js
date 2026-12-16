// ─── Embed builder, the part without a page ──────────────────────────────────
// What a pasted address is, the viewer URL it becomes and the code for each
// platform. No DOM: scripts/embed/embed-core.test.ts runs it as is.
// Copied to public/embed/ by build-embed-pages.mjs — edit it here.

/** Set by the form. Everything else a pasted link carries is kept untouched. */
export const FORM_KEYS = ['ui', 'validate', 'panel', 'accent', 'bg', 'lang', 'view', 'turntable', 'wheel']
const LAYOUTS = ['minimal', 'full', 'kiosk', 'client', 'article', 'embed']
const MODEL_KEYS = ['model', 'src', 'url']
export const DEFAULT_ACCENT = '0a8481'
/** One opening deep link at a time (docs/EMBED_URL_PARAMS.md). */
export const START_KEYS = ['drawings', 'map', 'analysis', 'flood']

function asUrl(s) {
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u : null
  } catch { return null }
}

/**
 * The address the browser can download, from the one people copy.
 * `fixed` names the host whose page link was turned into a file link; `blocked`
 * the one whose files no web page can read.
 */
export function fileUrl(raw) {
  const u = asUrl(raw.trim())
  if (!u) return { url: null }
  const host = u.hostname.toLowerCase()
  if (host === 'github.com') {
    const m = /^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/.exec(u.pathname)
    if (m) return { url: `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`, fixed: 'GitHub' }
  }
  if (host === 'www.dropbox.com' || host === 'dropbox.com') {
    u.hostname = 'dl.dropboxusercontent.com'
    u.searchParams.delete('dl')
    return { url: u.toString(), fixed: 'Dropbox' }
  }
  if (host === 'drive.google.com' || host === 'docs.google.com') return { url: u.toString(), blocked: 'Google Drive' }
  if (host === 'onedrive.live.com' || host === '1drv.ms') return { url: u.toString(), blocked: 'OneDrive' }
  if (host.endsWith('.sharepoint.com')) return { url: u.toString(), blocked: 'SharePoint' }
  if (host === 'wetransfer.com' || host === 'we.tl') return { url: u.toString(), blocked: 'WeTransfer' }
  return { url: u.toString() }
}

/**
 * Read whatever was pasted: an .ifc address (or several, separated by commas),
 * a .scene.json, or any link of the viewer itself — a deep link, a tour or a
 * digital-twin scene from its Share menu — whose settings come along.
 */
export function parseInput(raw, app) {
  const text = (raw || '').trim()
  const none = { kind: 'none', files: [], params: {}, hash: '' }
  if (!text) return none
  const whole = asUrl(text)
  const appHost = new URL(app).host
  const isApp = whole && (whole.host === appHost || /(^|\.)ifcvieweronline\.eu$/.test(whole.hostname))
  const isFile = whole && /\.(ifc|ifczip|ifcxml|json|frag)$/i.test(whole.pathname)
  if (isApp && !isFile) {
    const hash = /^#(tour|scene)=[A-Za-z0-9_\-+/=%]+$/.test(whole.hash) ? whole.hash.slice(1) : ''
    const params = {}
    let files = []
    for (const [k, v] of whole.searchParams) {
      if (MODEL_KEYS.includes(k)) files.push(...v.split(',').map((s) => s.trim()).filter(Boolean))
      else if (k !== 'embed') params[k] = v
    }
    files = files.map((f) => (f.startsWith('/') ? new URL(f, app).toString() : f)).filter(asUrl)
    const scene = params.scene
    delete params.scene
    if (scene && asUrl(new URL(scene, app).toString())) return { kind: 'scene', files: [new URL(scene, app).toString()], params, hash: '' }
    if (hash.startsWith('scene=')) return { kind: 'scene', files: [], params, hash }
    if (files.length) return { kind: hash ? 'tour' : 'model', files, params, hash }
    return { ...none, kind: 'invalid' }
  }
  const list = text.split(/[\s,]+/).filter(Boolean).map(fileUrl)
  if (list.some((f) => !f.url)) return { ...none, kind: 'invalid' }
  return {
    kind: /\.json$/i.test(new URL(list[0].url).pathname) ? 'scene' : 'model',
    files: list.map((f) => f.url), params: {}, hash: '',
    fixed: list.find((f) => f.fixed)?.fixed, blocked: list.find((f) => f.blocked)?.blocked,
  }
}

/** The query an embed runs with: only what differs from the viewer's defaults. */
export function embedParams(source, form) {
  const p = {}
  if (source.files.length) p[source.kind === 'scene' ? 'scene' : 'model'] = source.files.join(',')
  for (const [k, v] of Object.entries(source.params)) if (!FORM_KEYS.includes(k) && !START_KEYS.includes(k)) p[k] = v
  p.embed = '1'
  if (form.ui && form.ui !== 'minimal' && LAYOUTS.includes(form.ui)) p.ui = form.ui
  if (!form.validate) p.validate = '0'
  if (form.panel) p.panel = '1'
  const accent = (form.accent || '').replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{6}$/.test(accent) && accent !== DEFAULT_ACCENT) p.accent = accent
  for (const k of ['bg', 'lang', 'view']) if (form[k]) p[k] = form[k]
  if (form.turntable) p.turntable = '1'
  // Articles already leave the wheel to the page.
  if (form.wheel && form.ui !== 'article') p.wheel = 'ctrl'
  if (form.start) { const i = form.start.indexOf('='); p[form.start.slice(0, i)] = form.start.slice(i + 1) }
  return p
}

export function embedUrl(source, form, app) {
  if (source.kind === 'none' || source.kind === 'invalid') return null
  const u = new URL(app)
  for (const [k, v] of Object.entries(embedParams(source, form))) u.searchParams.set(k, v)
  if (source.hash) u.hash = source.hash
  return u.toString()
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export const clampHeight = (h) => Math.max(240, Math.min(2000, Math.round(Number(h)) || 520))

/**
 * A light cover inside the iframe itself: nothing is downloaded until the
 * visitor presses it, and there is no script for a CMS to strip.
 */
function coverDoc(url, label) {
  return '<style>html,body{height:100%;margin:0}a{display:flex;height:100%;align-items:center;justify-content:center;'
    + 'background:#1d2430;color:#fff;font:600 17px system-ui,sans-serif;text-decoration:none}</style>'
    + `<a href="${esc(url)}">&#9654;&nbsp; ${esc(label)}</a>`
}

export function iframeCode(url, form, label) {
  return [
    '<iframe',
    ...(form.click ? [`  srcdoc="${esc(coverDoc(url, label))}"`] : [`  src="${esc(url)}"`]),
    `  title="${esc(form.title || 'IFC model viewer')}"`,
    '  width="100%"',
    `  height="${clampHeight(form.height)}"`,
    '  style="border:0;border-radius:8px;max-width:100%"',
    '  loading="lazy"',
    '  allow="fullscreen"></iframe>',
  ].join('\n')
}

/** What the WordPress plugin passes on (ifcvo_param_rules in bimo-ifc-viewer.php). */
const WP_KEYS = ['view', 'wheel', 'validate', 'turntable', 'lang', 'accent', 'bg', 'map', 'look', 'solar', 'moon', 'analysis', 'site', 'drawings',
  'explore', 'toolbar', 'tools', 'panels', 'autoframe', 'grid', 'finish', 'fill', 'rule', 'flood', 'layers', 'scan', 'model', 'scene', 'name']

/** Null when the shortcode cannot say it: the iframe is the answer then. */
export function wordpressCode(source, form) {
  if (source.hash || form.ui === 'embed') return null
  const p = embedParams(source, form)
  const atts = { ...p, ui: form.ui || 'minimal', wheel: p.wheel || (form.ui === 'article' ? 'ctrl' : 'always') }
  const known = Object.keys(atts).filter((k) => k !== 'embed' && k !== 'ui')
  // `panel` has no shortcode attribute. Quotes and brackets would end the shortcode.
  if (known.some((k) => !WP_KEYS.includes(k)) || Object.values(atts).some((v) => /["[\]]/.test(v))) return null
  const order = ['model', 'scene', 'ui', ...known.filter((k) => k !== 'model' && k !== 'scene')].filter((k) => atts[k] !== undefined)
  const extra = [`height="${clampHeight(form.height)}"`, ...(form.title && !/["[\]]/.test(form.title) ? [`title="${form.title}"`] : []), ...(form.click ? ['load="click"'] : [])]
  return `[ifc_viewer ${[...order.map((k) => `${k}="${atts[k]}"`), ...extra].join(' ')}]`
}

export function reactCode(url, form) {
  return [
    'export function IfcModel() {',
    '  return (',
    '    <iframe',
    `      src=${JSON.stringify(url)}`,
    `      title={${JSON.stringify(form.title || 'IFC model viewer')}}`,
    `      style={{ width: '100%', height: ${clampHeight(form.height)}, border: 0, borderRadius: 8 }}`,
    '      loading="lazy"',
    '      allow="fullscreen"',
    '    />',
    '  )',
    '}',
  ].join('\n')
}

/** Attribute names of <ifc-viewer> where they differ from the URL's. */
const TAG_ATTR = { bg: 'background', scan: 'scans', autoframe: 'auto-frame' }
const TAG_KEYS = ['model', 'scene', 'ui', 'lang', 'accent', 'validate', 'panel', 'panels', 'toolbar', 'tools', 'autoframe', 'bg', 'map', 'solar', 'moon', 'scan',
  'layers', 'view', 'fill', 'wheel', 'turntable', 'rule', 'flood', 'analysis', 'site', 'explore', 'drawings']

export function tagCode(source, form, app) {
  const p = embedParams(source, form)
  delete p.embed
  if (source.hash || Object.keys(p).some((k) => !TAG_KEYS.includes(k))) return null
  return [
    `<script type="module" src="${new URL('sdk/ifc-viewer.es.js', app)}"></script>`,
    '',
    '<ifc-viewer',
    ...Object.entries({ ...p, ...(form.click ? { lazy: '1' } : {}) }).map(([k, v]) => `  ${TAG_ATTR[k] || k}="${esc(v)}"`),
    `  style="display:block;height:${clampHeight(form.height)}px"></ifc-viewer>`,
  ].join('\n')
}

/**
 * Can a visitor's browser read this file? Asks for it the way the viewer will,
 * and stops after the first bytes.
 * → ok | page (a web page, not a file) | http (status) | cors (or no such address) | mixed
 */
export async function checkFile(url, { fetch: get = fetch, secure = true, signal } = {}) {
  if (secure && url.startsWith('http:')) return { state: 'mixed' }
  const stop = new AbortController()
  signal?.addEventListener('abort', () => stop.abort())
  let res
  try {
    res = await get(url, { signal: stop.signal, credentials: 'omit' })
  } catch (e) {
    if (signal?.aborted) throw e
    // A wrong address and a missing permission look the same from here: the
    // browser hides which, and the site's isolation (COEP) rules out a no-cors probe.
    return { state: 'cors' }
  }
  if (!res.ok) { stop.abort(); return { state: 'http', status: res.status } }
  const size = Number(res.headers.get('content-length')) || 0
  const zipped = !!res.headers.get('content-encoding')
  let head = ''
  try {
    const reader = res.body.getReader()
    const { value } = await reader.read()
    head = new TextDecoder().decode((value || new Uint8Array()).slice(0, 512))
  } catch { /* the size and the status are enough */ }
  stop.abort()
  if (/^\s*(<!doctype html|<html)/i.test(head)) return { state: 'page' }
  // The length of a compressed answer is not the model's size.
  return { state: 'ok', size: zipped ? 0 : size }
}
