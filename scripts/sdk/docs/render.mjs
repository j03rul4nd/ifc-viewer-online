// The pages of the SDK documentation. Content comes in from build-sdk-docs.mjs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { resolve } from 'node:path'
import { siteFooter, siteHeader } from '../../site-header.mjs'
import { ACCOUNT_SAMPLES, CLOUD_EXAMPLES, EXAMPLES } from './examples.mjs'
import { readSurface } from './surface.mjs'

const SITE = 'https://www.ifcvieweronline.eu', REPO = 'https://github.com/j03rul4nd/ifc-viewer-online'
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const slug = (s) => String(s).replace(/[^a-zA-Z0-9]+/g, '-').replace(/(^-|-$)/g, '').toLowerCase()
const PAGES = [['start', '', 'nStart'], ['accounts', 'accounts/', 'nAccounts'], ['guides', 'guides/', 'nGuides'], ['reference', 'reference/', 'nRef'], ['versions', 'versions/', 'nVer']]
const DATA_KINDS = [
  ['grpLoading', '.ifc', ['add', 'addFromUrl']],
  ['grpPointClouds', '.las .laz .e57 .ply .pcd .xyz .pts .asc .txt', ['addPointCloud', 'addPointCloudFromUrl']],
  ['grpMeshes', '.glb .gltf .obj + .bin .mtl .png .jpg', ['addMesh', 'addMeshFromUrl']],
  ['grpData', '.geojson .json', ['addLayer']],
  ['grpIds', '.ids', ['checkIds']],
]
const CLOUD_ERRORS = [['service_disabled'], ['signed_out'], ['access_denied'], ['cancelled'], ['popup_blocked'], ['plan_required'], ['approval_required'], ['insufficient_scope · forbidden', 'scope'], ['storage_full · file_too_large', 'storage'], ['upload_missing · upload_mismatch · corrupt_download', 'transfer'], ['not_found'], ['rate_limited'], ['network · internal', 'network']]
const SAMPLE_CALLS = [
  ['add', 'viewer.add("house.ifc", bytes)'], ['getStats', 'viewer.getStats()'], ['findElements', 'viewer.findElements({ ifcClass: "IfcDoor", limit: 3 })'],
  ['addSection', 'viewer.addSection({ level: "Level 1" })'], ['isolate', 'viewer.isolate("IfcWall")'], ['showAll', 'viewer.showAll()'], ['frame', 'viewer.frame({ view: "top" })'], ['validate', 'viewer.validate()'],
]

export function renderDocs(c) {
  const { ROOT, OUT, LANGS, T, VERSION, API_GROUPS, OPTIONS, EVENTS, HOSTED_PINNED } = c
  const surface = readSurface(resolve(OUT, 'ifc-viewer.es.d.ts'), resolve(ROOT, 'src/sdk/ifc-viewer-sdk.ts'))
  const KB = Math.round(gzipSync(readFileSync(resolve(OUT, 'ifc-viewer.es.js'))).length / 1024)
  const ledger = JSON.parse(read('./since.json'))
  const since = (kind, name) => Object.entries(ledger[kind]).find(([, names]) => names.includes(name))?.[0]
  const CSS = read('./style.css'), JS = read('./client.js')
  const connect = JSON.parse(readFileSync(resolve(ROOT, 'public/.well-known/ifc-connect.json'), 'utf8'))
  const CSP = `Content-Security-Policy:\n  script-src ${SITE};\n  frame-src ${SITE};`
  const CSP_CLOUD = `Content-Security-Policy:\n  script-src ${SITE};\n  frame-src ${SITE};\n  connect-src ${SITE} ${new URL(connect.api).origin} https://*.r2.cloudflarestorage.com;`

  // The reference as data: every entry with its overloads, types and example.
  const shown = new Set(), seen = new Map(), used = new Set()
  const entries = API_GROUPS.map(([gid, title, rows]) => ({ gid, title, items: rows.map(([sig, , key]) => {
    const names = sig.startsWith('new IfcViewer') ? ['IfcViewer'] : sig.split('·').map((s) => s.trim().match(/^(?:IfcViewer\.)?(\w+)/)[1])
    const nth = (seen.get(names[0]) ?? 0) + 1; seen.set(names[0], nth)
    const found = names.map((n) => {
      const all = surface.viewer.get(n === 'IfcViewer' ? 'constructor' : n)
      if (!all) throw new Error(`SDK docs: ${n}() is not in the SDK`)
      return all[nth - 1]
    })
    const id = nth === 1 ? names[0] : `${names[0]}-${nth}`
    if (!EXAMPLES[id]) throw new Error(`SDK docs: ${id} has no example`)
    used.add(id)
    return { id, names, key, anchor: `m-${slug(names[0])}${nth > 1 ? `-${nth}` : ''}`, signatures: found.map((f) => f.signature), example: EXAMPLES[id], since: names[0] === 'frame' && nth === 2 ? '1.18' : since('methods', names[0]), limit: ['add', 'addFromUrl'].includes(names[0]) ? 120_000 : surface.limits.get(names[0]), refs: [...new Set(found.flatMap((f) => f.refs))] }
  }) }))
  const idle = Object.keys(EXAMPLES).filter((k) => !used.has(k))
  if (idle.length) throw new Error(`SDK docs: examples of nothing: ${idle}`)
  // A type is printed next to the first thing that uses it; later uses link to it.
  const claim = (refs) => {
    const mine = []
    const take = (name) => { if (shown.has(name)) return; shown.add(name); mine.push(name); surface.refs(name).forEach(take) }
    refs.forEach(take)
    return mine
  }
  for (const g of entries) for (const m of g.items) m.types = claim(m.refs)
  const eventTypes = claim(EVENTS.map(([name]) => surface.events[name]).filter(surface.hasType))
  const cloudShown = new Set()
  const cloud = [['IfcCloud', 'c_ctor'], ...['ready', 'isSignedIn', 'onChange', 'signIn', 'signOut', 'getAccount', 'listModels', 'getVersions', 'download', 'upload', 'open'].map((n) => [n, `c_${n}`])].map(([name, key]) => {
    const [f] = surface.cloud.get(name === 'IfcCloud' ? 'constructor' : name), types = []
    const take = (t) => { if (cloudShown.has(t)) return; cloudShown.add(t); types.push(t); surface.refs(t).forEach(take) }
    f.refs.forEach(take)
    return { id: name, names: [name], key, anchor: `c-${slug(name)}`, signatures: [f.signature], example: CLOUD_EXAMPLES[name], since: '1.22', refs: f.refs, types }
  })

  for (const lang of LANGS) {
    const base = `/sdk/${lang === 'en' ? '' : `${lang}/`}`, url = (l, path) => `/sdk/${l === 'en' ? '' : `${l}/`}${path}`
    const raw = (k) => { const v = T[lang][k] ?? T.en[k]; if (v == null) throw new Error(`SDK docs: no text "${k}"`); return v.replace('{kb}', KB).replace('{v}', VERSION) }
    // `code` in a text becomes code; names of calls too.
    const t = (k) => esc(raw(k)).replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\{ mode: &quot;redirect&quot; \}|(?:mode|storage): &quot;\w+&quot;|analytics: false|models:(?:read|write)|localStorage|\b(?:service_disabled|model-error)\b|\bifca_/g, '<code>$&</code>').replace(/(?<![\w.>])((?:cloud\.|viewer\.)?[a-z]\w*\(\))(?!\w*<\/code>)/g, '<code>$1</code>')
    const { hlJs, hlMarkup } = c
    const code = (src, mode = 'js', label) => `<figure class="code"><figcaption><span>${label ?? (mode === 'html' ? 'HTML' : mode === 'text' ? 'HTTP' : 'JavaScript')}</span><button type="button" data-copy="${t('copied')}">${t('copy')}</button></figcaption><pre tabindex="0"><code>${mode === 'html' ? hlMarkup(src) : mode === 'text' ? esc(src) : hlJs(src)}</code></pre></figure>`
    const h2 = (id, text) => `<h2 id="${id}"><a href="#${id}">${text}</a></h2>`
    const table = (head, rows) => `<div class="tw"><table class="stack"><thead><tr>${head.map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    const limit = (ms) => ms >= 60_000 && ms % 60_000 === 0 ? new Intl.NumberFormat(lang, { style: 'unit', unit: 'minute', unitDisplay: 'long' }).format(ms / 60_000) : new Intl.NumberFormat(lang, { style: 'unit', unit: 'second', unitDisplay: 'long' }).format(ms / 1000)
    const links = (names, prefix) => names.map((x) => `<a href="#${prefix}-${x}"><code>${x}</code></a>`).join(', ')
    const typeBox = (types, prefix = 't', others = []) => types.length ? `<details class="ty-box"><summary>${t('rTypes')}: ${types.slice(0, 4).map((x) => `<code>${x}</code>`).join(', ')}${types.length > 4 ? ` +${types.length - 4}` : ''}</summary>${others.length ? `<p class="uses">${links(others, prefix)}</p>` : ''}${types.map((x) => `<pre id="${prefix}-${x}" tabindex="0"><code>${hlJs(surface.typeSource(x))}</code></pre>`).join('')}</details>` : ''
    const entry = (m, prefix = 't') => {
      const others = m.refs.filter((x) => !m.types.includes(x))
      const meta = [m.since && `${t('rSince')} ${m.since}`, m.limit && `${t('rLimit')}: ${limit(m.limit)}`].filter(Boolean)
      return `<section class="m" id="${m.anchor}"><div><h3><a class="hash" href="#${m.anchor}">${m.names.map((n, i) => i ? `<span id="m-${slug(n)}">${n}</span>` : n).join(' · ')}</a></h3>
<pre class="sig"><code>${m.signatures.map(hlJs).join('\n')}</code></pre>
<p>${t(m.key)}</p>${meta.length ? `<p class="meta">${meta.map((x) => `<span>${x}</span>`).join('')}</p>` : ''}
${typeBox(m.types, prefix, others)}${others.length && !m.types.length ? `<p class="uses">${t('rTypes')}: ${links(others, prefix)}</p>` : ''}</div>
${code(m.example)}</section>`
    }
    const methodLink = (n) => `<a href="${base}reference/#m-${slug(n)}"><code>${n}()</code></a>`
    const soon = connect.open ? '' : `<div class="note" role="note"><p><b>${t('soonT')}</b>${t('soonB')} <a href="mailto:joelbenitezdonari@gmail.com?subject=IfcCloud">${t('footContact')}</a></p></div>`

    const body = {
      start: () => [raw('h1'), raw('desc'), `
<h1>${t('h1')}</h1><p class="lede">${t('lede')}</p>
<div class="acts"><a class="go" href="#quickstart">${t('ctaStart')}</a><a class="go2" href="${base}reference/">${t('apiTitle')}</a></div>
<dl class="facts">${['Size', 'Install', 'Types', 'Price'].map((k) => `<div><dt>${t(`fact${k}`)}</dt><dd>${t(`fact${k}V`)}${k === 'Types' ? ` <a href="/sdk/ifc-viewer.es.d.ts">ifc-viewer.es.d.ts</a>` : k === 'Price' ? ` <a href="${REPO}">${t('srcLink')}</a>` : ''}</dd></div>`).join('')}</dl>
${h2('quickstart', t('quickStart'))}<p>${t('qsLede')}</p>
<div role="tablist" aria-label="${t('quickStart')}">${c.QUICK.map(([k], i) => `<button role="tab" type="button" id="qs-t${i}" aria-controls="qs-p${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${t(k)}</button>`).join('')}</div>
${c.QUICK.map(([k, note, src, mode], i) => `<div role="tabpanel" id="qs-p${i}" aria-labelledby="qs-t${i}"${i ? ' hidden' : ''}>${note ? `<p>${t(note)}</p>` : ''}${code(src, mode, raw(k))}</div>`).join('')}
<h3>${t('qsSelfHostT')}</h3><p>${t('qsSelfHost')}</p>
${h2('demo', t('demo'))}<p>${t('demoLazy')}</p>
<div class="demo"><ol>${SAMPLE_CALLS.map(([k, call]) => `<li><button type="button" data-call="${k}" disabled>${hlJs(call)}</button></li>`).join('')}</ol>
<div class="stage"><div id="demo-view"></div><div class="poster"><img src="/sdk/demo.webp" alt="" loading="lazy" decoding="async" width="1200" height="750"><button type="button" class="go" id="demo-run">${t('demoStart')}</button></div></div>
<figure hidden><figcaption>${t('demoAnswer')}</figcaption><pre id="demo-out" role="status" tabindex="0"></pre></figure></div>
${h2('how', t('howTitle'))}<p>${t('howLede')}</p>
<div class="how"><div><b>${t('dgApp')}</b><span>SDK · ${KB} KB</span></div><i>${t('dgBytes')} · ${t('dgPost')}</i><div><b>${t('dgIframe')}</b><span>${t('dgEngine')}</span></div></div>
${h2('security', t('secT'))}<p>${t('secL')}</p>
${table([t('secWhat'), t('secWhere')], ['A', 'B', 'C', 'D', 'E'].map((k) => [t(`sec${k}`), t(`sec${k}v`)]))}
<h3>${t('cspT')}</h3><p>${t('cspB')}</p>${code(CSP, 'text')}
<h3>${t('vulnT')}</h3><p>${t('vulnB').replace('privacy@ifcvieweronline.eu', '<a href="mailto:privacy@ifcvieweronline.eu?subject=SECURITY">privacy@ifcvieweronline.eu</a>').replace(/GitHub/, `<a href="${REPO}/security/advisories/new">GitHub</a>`)}</p>
${h2('build', t('recTitle'))}<p>${t('recLede')}</p>
<ul class="links"><li><a href="${base}accounts/">${t('nAccounts')}</a></li><li><a href="${base}guides/#files">${t('filesT')}</a></li>${c.RECIPES.slice(0, 10).map(([k]) => `<li><a href="${base}guides/#${k}">${t(`${k}T`)}</a></li>`).join('')}</ul>`,
        [['quickstart', 'quickStart'], ['demo', 'demo'], ['how', 'howTitle'], ['security', 'secT'], ['build', 'recTitle']]],
      accounts: () => [raw('nAccounts'), raw('aL'), `
<h1>${t('nAccounts')}</h1><p class="lede">${t('aL')}</p>${soon}
${['a1', 'a2', 'a3', 'a4', 'a5'].map((k, i) => `${h2(k, t(`${k}T`))}<p>${t(`${k}B`)}</p>${i ? code(ACCOUNT_SAMPLES[['', 'sign', 'list', 'save', 'session'][i]].replace('URL', HOSTED_PINNED)) : ''}`).join('')}
${h2('protection', t('aSecT'))}<ul class="checks">${['aS1', 'aS2', 'aS3', 'aS4'].map((k) => `<li>${t(k)}</li>`).join('')}</ul>${code(CSP_CLOUD, 'text')}
${h2('errors', t('aErrT'))}<p>${t('aErrB')}</p>${table(['code', t('aErrCol')], CLOUD_ERRORS.map(([codes, k]) => [codes.split(' · ').map((x) => `<code>${x}</code>`).join('<br>'), t(`e_${k ?? codes}`)]))}
${h2('ifccloud', 'IfcCloud')}${cloud.map((m) => entry(m, 'ct')).join('')}`,
        [...['a1', 'a2', 'a3', 'a4', 'a5'].map((k) => [k, `${k}T`]), ['protection', 'aSecT'], ['errors', 'aErrT'], ['ifccloud', null, 'IfcCloud']]],
      guides: () => [raw('nGuides'), raw('gL'), `
<h1>${t('nGuides')}</h1><p class="lede">${t('gL')}</p>
${h2('files', t('filesT'))}<p>${t('filesB')}</p>${code(EXAMPLES.addFiles)}
${table([t('fKind'), t('fExt'), t('fHow')], DATA_KINDS.map(([k, ext, how]) => [t(k), ext.split(' ').map((x) => x === '+' ? x : `<code>${x}</code>`).join(' '), how.map(methodLink).join('<br>')]))}
${h2('concepts', t('conTitle'))}<p>${t('conLede')}</p>${c.CONCEPTS.map(([k, src]) => `<h3>${t(`${k}T`)}</h3><p>${t(`${k}B`)}</p>${code(src)}`).join('')}
${h2('recipes', t('recTitle'))}<p>${t('recLede')}</p>${c.RECIPES.map(([k, src]) => `<div class="recipe"><h3 id="${k}"><a class="hash" href="#${k}">${t(`${k}T`)}</a></h3><p>${t(`${k}B`)}</p>${code(src)}</div>`).join('')}
${h2('validation', t('valTitle'))}<p>${t('valLede')}</p>${table([t('valColWhen'), t('valColReturns')], ['Before', 'First', 'After', 'Rerun', 'Failed'].map((k) => [t(`val${k}`), t(`val${k}R`)]))}
${h2('faq', t('faqTitle'))}<p>${t('faqLede')}</p>${['Nothing', 'Cors', 'Frame', 'Detach', 'Timeout', 'Browser', 'Dev'].map((k) => `<details class="q"><summary>${t(`faq${k}Q`)}</summary><p>${t(`faq${k}A`)}</p></details>`).join('')}`,
        [['files', 'filesT'], ['concepts', 'conTitle'], ['recipes', 'recTitle'], ['validation', 'valTitle'], ['faq', 'faqTitle']]],
      reference: () => [raw('apiTitle'), raw('apiLede'), `
<h1>${t('apiTitle')}</h1><p class="lede">${t('refL')}</p>
${entries.map((g) => `${h2(`grp-${g.gid}`, t(g.title))}${g.items.map((m) => entry(m)).join('')}`).join('')}
${h2('grp-options', t('grpOptions'))}${table([t('colOption'), t('colType'), t('colDefault'), t('colDesc')], OPTIONS.map(([n, ty, def, k]) => [`<span id="o-${slug(n)}">${n.split(' · ').map((x) => `<code>${esc(x)}</code>`).join(' ')}</span>`, `<code class="ty">${esc(ty)}</code>`, `<code class="ty">${esc(def)}</code>`, `${t(k)}${since('options', n) ? ` <span class="uses">${t('rSince')} ${since('options', n)}</span>` : ''}`]))}
${h2('grp-events', t('events'))}${code(EXAMPLES.on)}${table([t('colEvent'), t('colPayload'), t('colDesc')], EVENTS.map(([n, , k]) => [`<code id="e-${n}">${n}</code>`, surface.hasType(surface.events[n]) ? `<a href="#t-${surface.events[n]}"><code class="ty">${surface.events[n]}</code></a>` : `<code class="ty">${esc(surface.events[n].replace(/\s+/g, ' '))}</code>`, t(k)]))}${typeBox(eventTypes)}
${h2('grp-wc', t('grpWc'))}<p>${t('qsWcNote')}</p><p>${t('wcEventsB')}</p>${code(c.WC_EXAMPLE)}
<h3>${t('wcAttrsT')}</h3><p>${['model', 'ui', 'lang', 'accent', 'background', 'validate', 'panel', 'panels', 'toolbar', 'tools', 'auto-frame', 'map', 'solar', 'moon', 'scans', 'layers', 'scene', 'base-url'].map((x) => `<code>${x}</code>`).join(' ')}</p>
<h3>${t('staticsT')}</h3><p>${t('staticsB')}</p>
${h2('failures', t('rErrT'))}<p>${t('rErrB')}</p><p>${t('faqTimeoutA')}</p><p>${t('serializedNote')}</p>`,
        [...entries.map((g) => [`grp-${g.gid}`, g.title]), ['grp-options', 'grpOptions'], ['grp-events', 'events'], ['grp-wc', 'grpWc'], ['failures', 'rErrT']]],
      versions: () => [raw('nVer'), raw('verLede'), `
<h1>${t('verTitle')}</h1><p class="lede">${t('verLede')}</p>${code(c.VER_PIN, 'html')}
${table([t('verColPath'), t('verColCache'), t('verColUse')], [['/sdk/ifc-viewer.es.js', 'verMoving'], [`/sdk/${VERSION}/ifc-viewer.es.js`, 'verPinned']].map(([p, k]) => [`<code>${p}</code>`, t(`${k}Cache`), t(`${k}Use`)]))}
${h2('compat', t('verCompatT'))}<p>${t('verCompatB')}</p>
${c.PINNED_SRI ? `${h2('integrity', t('verSriT'))}<p>${t('verSriB')} <a href="/sdk/versions.json">versions.json</a></p>${code(`<script type="module" src="${HOSTED_PINNED}"\n        integrity="${c.PINNED_SRI}" crossorigin="anonymous"></${'script'}>`, 'html')}` : ''}
${h2('changelog', t('chgTitle'))}<ul class="log">${['chg123', 'chg122', 'chg121', 'chg120', 'chg119', 'chg118'].map((k) => `<li>${t(k).replace(/^([\d.]+) — /, '<b>$1</b><br>')}${k === 'chg118' ? ` ${t('chgEn14351')}` : ''}</li>`).join('')}</ul>`,
        [['compat', 'verCompatT'], ...(c.PINNED_SRI ? [['integrity', 'verSriT']] : []), ['changelog', 'chgTitle']]],
    }

    for (const [i, [id, path, navKey]] of PAGES.entries()) {
      const [title, desc, html, parts] = body[id]()
      const chrome = siteHeader(lang, { path: base }), foot = siteFooter(lang, { langs: LANGS.map((l) => ({ code: l, href: url(l, path) })) })
      const full = id === 'start' ? raw('title') : `${title} — IFC Viewer SDK`
      const short = desc.length > 158 ? `${desc.slice(0, 155).replace(/\s+\S*$/, '')}…` : desc
      const side = `<aside class="side"><p class="ver">IFC Viewer SDK<a href="${base}versions/">${VERSION}</a></p>
<div class="find"><input id="q" type="search" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="q-list" aria-label="${t('sPh')}" placeholder="${t('sPh')}" data-index="/sdk/search/${lang}.json" data-none="${t('sNone')}"><kbd aria-hidden="true">/</kbd><ul id="q-list" role="listbox" aria-label="${t('sPh')}" hidden></ul></div>
<details open><summary>${t('nMenu')}</summary><script>if(!matchMedia('(min-width:1000px)').matches)document.currentScript.parentNode.open=false</script><nav aria-label="IFC Viewer SDK"><ul>${PAGES.map(([p, pp, k]) => `<li><a href="${base}${pp}"${p === id ? ' aria-current="page"' : ''}>${t(k)}</a>${p === id ? `<ul>${parts.map(([a, key, text]) => `<li><a href="#${a}">${text ?? t(key)}</a></li>`).join('')}</ul>` : ''}</li>`).join('')}</ul></nav>
<ul class="side-end"><li><a href="/sdk/sdk.md">${t('mdLink')}</a></li><li><a href="${REPO}">${t('srcLink')}</a></li></ul></details></aside>`
      const next = PAGES[i + 1]
      const page = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(full)}</title>
<meta name="description" content="${esc(short)}" />
<link rel="canonical" href="${SITE}${url(lang, path)}" />
${LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE}${url(l, path)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${SITE}${url('en', path)}" />
<link rel="alternate" type="text/markdown" href="/sdk/sdk.md" />
<meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(short)}"><meta property="og:type" content="website"><meta property="og:url" content="${SITE}${url(lang, path)}" />
<script>try{document.documentElement.dataset.theme=localStorage.getItem('lp-theme')||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')}catch(e){document.documentElement.dataset.theme='light'}</script>
<link rel="stylesheet" href="/fonts.css" />
<style>${chrome.css}${foot.css}${CSS}</style>
</head>
<body data-page="${id}" data-base="${base}">
<a class="skip" href="#main">${t('skip')}</a>
${chrome.header}
<div class="docs">${side}
<main id="main" tabindex="-1">${html}
${next ? `<p class="nextp"><span>${t('next')}</span><a href="${base}${next[1]}">${t(next[2])}</a></p>` : ''}</main></div>
${foot.footer}
${chrome.script}
<script>${JS}</script>
</body>
</html>
`.replace(/[ \t]+\n/g, '\n')
      const dir = resolve(OUT, lang === 'en' ? '.' : lang, path)
      mkdirSync(dir, { recursive: true }); writeFileSync(resolve(dir, 'index.html'), page)
    }

    // Search: [name, kind, address, description]
    const index = [
      ...entries.flatMap((g) => g.items.flatMap((m) => m.names.map((n, i) => [n, raw(g.title), `reference/#${i ? `m-${slug(n)}` : m.anchor}`, raw(m.key)]))),
      ...cloud.map((m) => [m.id === 'IfcCloud' ? 'IfcCloud' : `cloud.${m.id}`, 'IfcCloud', `accounts/#${m.anchor}`, raw(m.key)]),
      ...OPTIONS.map(([n, , , k]) => [n, raw('grpOptions'), `reference/#o-${slug(n)}`, raw(k)]),
      ...EVENTS.map(([n, , k]) => [n, raw('events'), `reference/#e-${n}`, raw(k)]),
      ...CLOUD_ERRORS.map(([n, k]) => [n, raw('aErrT'), 'accounts/#errors', raw(`e_${k ?? n}`)]),
      [raw('filesT'), raw('nGuides'), 'guides/#files', raw('filesB')], [raw('secT'), raw('nStart'), '#security', raw('secL')], ['Content Security Policy (CSP)', raw('nStart'), '#security', raw('cspB')],
      ...['a1', 'a2', 'a3', 'a4', 'a5'].map((k) => [raw(`${k}T`), raw('nAccounts'), `accounts/#${k}`, raw(`${k}B`)]),
      ...c.RECIPES.map(([k]) => [raw(`${k}T`), raw('recTitle'), `guides/#${k}`, raw(`${k}B`)]), ...c.CONCEPTS.map(([k]) => [raw(`${k}T`), raw('conTitle'), 'guides/#concepts', raw(`${k}B`)]),
      ...['Nothing', 'Cors', 'Frame', 'Detach', 'Timeout', 'Browser', 'Dev'].map((k) => [raw(`faq${k}Q`), raw('faqTitle'), 'guides/#faq', raw(`faq${k}A`)]),
    ]
    mkdirSync(resolve(OUT, 'search'), { recursive: true }); writeFileSync(resolve(OUT, 'search', `${lang}.json`), JSON.stringify(index))
  }

  // One Markdown file with everything, for people who work with an AI assistant.
  const e = (k) => T.en[k].replace('{kb}', KB).replace('{v}', VERSION), js = (s) => `\`\`\`js\n${s}\n\`\`\``, cell = (s) => s.replace(/\|/g, '\\|')
  const mdEntry = (m) => `### ${m.names.join(' · ')}\n\n\`\`\`ts\n${m.signatures.join('\n')}\n\`\`\`\n\n${e(m.key)}${m.since ? ` Since ${m.since}.` : ''}${m.limit ? ` Time limit: ${m.limit / 1000} s.` : ''}\n\n${js(m.example)}\n`
  const md = `# IFC Viewer SDK ${VERSION}\n\n${e('lede')}\n\n- Module: ${c.HOSTED}\n- Pinned: ${HOSTED_PINNED}${c.PINNED_SRI ? ` (integrity ${c.PINNED_SRI})` : ''}\n- Types, with a comment on every field: ${SITE}/sdk/ifc-viewer.es.d.ts\n- Documentation: ${SITE}/sdk/\n\n## ${e('quickStart')}\n\n${c.QUICK.map(([k, , src, mode]) => `### ${e(k)}\n\n\`\`\`${mode === 'html' ? 'html' : 'jsx'}\n${src}\n\`\`\`\n`).join('\n')}
## ${e('secT')}\n\n${['A', 'B', 'C', 'D', 'E'].map((k) => `- **${e(`sec${k}`)}**: ${e(`sec${k}v`)}`).join('\n')}\n\n${e('cspB')}\n\n\`\`\`\n${CSP}\n\`\`\`\n
## ${e('filesT')}\n\n${e('filesB')}\n\n| Data | Files | Methods |\n|---|---|---|\n${DATA_KINDS.map(([k, x, h]) => `| ${e(k)} | ${x} | ${h.join(', ')} |`).join('\n')}\n
## ${e('nAccounts')}\n\n${e('aL')}\n\n${connect.open ? '' : `**${e('soonT')}.** ${e('soonB')}\n\n`}${['a1', 'a2', 'a3', 'a4', 'a5'].map((k, i) => `### ${e(`${k}T`)}\n\n${e(`${k}B`)}\n${i ? `\n${js(ACCOUNT_SAMPLES[['', 'sign', 'list', 'save', 'session'][i]].replace('URL', HOSTED_PINNED))}\n` : ''}`).join('\n')}\n### ${e('aErrT')}\n\n${CLOUD_ERRORS.map(([n, k]) => `- \`${n}\`: ${e(`e_${k ?? n}`)}`).join('\n')}\n\n${cloud.map(mdEntry).join('\n')}
## ${e('recTitle')}\n\n${[...c.CONCEPTS, ...c.RECIPES].map(([k, src]) => `### ${e(`${k}T`)}\n\n${e(`${k}B`)}\n\n${js(src)}\n`).join('\n')}
## ${e('apiTitle')}\n\n${entries.map((g) => `## ${e(g.title)}\n\n${g.items.map(mdEntry).join('\n')}`).join('\n')}
## ${e('grpOptions')}\n\n| Option | Type | Default | |\n|---|---|---|---|\n${OPTIONS.map(([n, ty, d, k]) => `| ${n} | ${cell(ty)} | ${cell(d)} | ${cell(e(k))} |`).join('\n')}\n
## Events\n\n| Event | Payload | |\n|---|---|---|\n${EVENTS.map(([n, p, k]) => `| ${n} | ${cell(p)} | ${cell(e(k))} |`).join('\n')}\n
## ${e('faqTitle')}\n\n${['Nothing', 'Cors', 'Frame', 'Detach', 'Timeout', 'Browser', 'Dev'].map((k) => `**${e(`faq${k}Q`)}**\n\n${e(`faq${k}A`)}\n`).join('\n')}`
  writeFileSync(resolve(OUT, 'sdk.md'), md)
  if (!existsSync(resolve(OUT, 'demo.webp'))) console.warn('  ! public/sdk/demo.webp is missing')
  console.log(`  ✓ SDK docs: ${PAGES.length} pages in ${LANGS.length} languages → public/sdk/ (v${VERSION}, ${KB} KB, ${entries.reduce((n, g) => n + g.items.length, 0)} entries, ${shown.size} types)`)
}
