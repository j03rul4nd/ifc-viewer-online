// ─── Embed builder, the page ─────────────────────────────────────────────────
// Copied to public/embed/ by build-embed-pages.mjs — edit it here.
import {
  START_KEYS, checkFile, embedParams, embedUrl, iframeCode, parseInput, reactCode, tagCode, wordpressCode,
} from './embed-core.js'

const root = document.getElementById('builder')
const S = JSON.parse(document.getElementById('builder-strings').textContent)
const APP = new URL(root.dataset.app, location.href).href
const $ = (id) => document.getElementById(id)
const input = $('source'), status = $('status'), frame = $('preview'), poster = $('poster')
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')

let source = parseInput('', APP)
let platform = 'html'
let started = false
let shownUrl = ''

// ── Form ─────────────────────────────────────────────────────────────────────
function form() {
  return {
    ui: root.querySelector('input[name="ui"]:checked').value,
    validate: $('validate').checked, panel: $('panel').checked, click: $('click').checked,
    turntable: $('turntable').checked, wheel: $('wheel').checked,
    accent: $('accent').value, bg: $('bg').value, lang: $('lang').value, view: $('view').value, start: $('start').value,
    height: $('height').value, title: $('title').value.trim(),
  }
}

/** Put the settings a pasted link carries into the form. */
function adopt(params) {
  const radio = params.ui && root.querySelector(`input[name="ui"][value="${CSS.escape(params.ui)}"]`)
  if (radio) radio.checked = true
  if (params.validate !== undefined) $('validate').checked = !/^(0|false|no)$/i.test(params.validate)
  if (params.panel !== undefined) $('panel').checked = /^(1|true|yes)$/i.test(params.panel)
  if (params.turntable !== undefined) $('turntable').checked = params.turntable !== '0'
  if (params.wheel !== undefined) $('wheel').checked = params.wheel === 'ctrl'
  if (/^#?[0-9a-f]{6}$/i.test(params.accent || '')) $('accent').value = '#' + params.accent.replace('#', '')
  for (const id of ['bg', 'lang', 'view']) if (params[id] !== undefined) pick($(id), params[id])
  const key = START_KEYS.find((k) => params[k] !== undefined)
  if (key) pick($('start'), `${key}=${params[key]}`)
}
/** Select a value, adding it when the link asks for something the list has not. */
function pick(select, value) {
  if (![...select.options].some((o) => o.value === value)) select.add(new Option(value, value))
  select.value = value
}

// ── Code ─────────────────────────────────────────────────────────────────────
function codeFor(url) {
  const f = form()
  switch (platform) {
    case 'wordpress': return wordpressCode(source, f) ?? iframeCode(url, f, S.openModel)
    case 'react': return reactCode(url, f)
    case 'component': return tagCode(source, f, APP) ?? iframeCode(url, f, S.openModel)
    case 'notion': case 'link': return url
    // These hosts take an iframe with a plain address, not one with a cover inside.
    case 'sharepoint': case 'powerbi': return iframeCode(url, { ...f, click: false }, S.openModel)
    default: return iframeCode(url, f, S.openModel)
  }
}

function render() {
  const url = embedUrl(source, form(), APP)
  $('code').textContent = url ? codeFor(url) : S.needUrl
  $('copy').disabled = !url
  $('open').hidden = !url
  if (url) $('open').href = url
  for (const p of root.querySelectorAll('[data-steps]')) p.hidden = p.dataset.steps !== platform
  saveState()
  return url
}

/** The form in this page's own address: reload, bookmark or send it to a colleague. */
function saveState() {
  const q = new URLSearchParams(source.files.length ? embedParams(source, form()) : {})
  q.delete('embed')
  const query = q.toString()
  try { history.replaceState(null, '', location.pathname + (query ? `?${query}` : '') + (source.hash ? `#${source.hash}` : '')) } catch { /* over the browser's limit */ }
}

// ── Preview ──────────────────────────────────────────────────────────────────
let timer = 0
function preview(now) {
  clearTimeout(timer)
  timer = setTimeout(() => {
    const url = embedUrl(source, form(), APP)
    if (!url || url === shownUrl) return
    shownUrl = url
    started = true
    poster.hidden = true
    frame.hidden = false
    // replace(), so previews do not pile up in the Back button.
    if (frame.contentWindow) frame.contentWindow.location.replace(url)
    else frame.src = url
  }, now ? 0 : 700)
}

// ── Source ───────────────────────────────────────────────────────────────────
let checking = null
function say(kind, text) { status.dataset.kind = kind; status.textContent = text }

async function check() {
  checking?.abort()
  if (source.kind === 'none') { say('', S.hint); return }
  if (source.kind === 'invalid') { say('bad', S.invalid); return }
  if (source.blocked) { say('bad', fill(S.blocked, { host: source.blocked })); return }
  if (!source.files.length) { say('ok', S.okScene); return }
  const mine = (checking = new AbortController())
  say('wait', S.checking)
  try {
    for (const file of source.files) {
      const r = await checkFile(file, { secure: location.protocol === 'https:', signal: mine.signal })
      if (mine.signal.aborted) return
      if (r.state !== 'ok') { say('bad', fill(S[r.state], { status: r.status })); return }
      if (file === source.files[source.files.length - 1]) {
        const size = r.size && source.files.length === 1 ? ` · ${(r.size / 1048576).toLocaleString(document.documentElement.lang, { maximumFractionDigits: 1 })} MB` : ''
        say('ok', (source.fixed ? fill(S.fixed, { host: source.fixed }) : source.kind === 'tour' ? S.okTour : source.kind === 'scene' ? S.okScene : S.ok) + size)
      }
    }
  } catch { /* replaced by a newer check */ }
}

function setSource(text, { fromUser = true } = {}) {
  source = parseInput(text, APP)
  adopt(source.params)
  for (const b of root.querySelectorAll('[data-sample]')) b.setAttribute('aria-pressed', String(new URL(b.dataset.sample, APP).href === input.value))
  render()
  void check()
  if (fromUser && !source.blocked) preview()
}

let typing = 0
input.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => setSource(input.value), 350) })
for (const b of root.querySelectorAll('[data-sample]')) {
  b.addEventListener('click', () => {
    input.value = new URL(b.dataset.sample, APP).href
    if (b.dataset.ui) root.querySelector(`input[name="ui"][value="${b.dataset.ui}"]`).checked = true
    setSource(input.value)
  })
}

$('options').addEventListener('change', () => { render(); preview() })
// Text and height change the code as they are typed; neither reloads the model.
for (const id of ['title', 'height']) $(id).addEventListener('input', render)

// ── Platform tabs ────────────────────────────────────────────────────────────
const tabs = [...root.querySelectorAll('[role="tab"]')]
function setPlatform(tab, focus) {
  platform = tab.dataset.platform
  for (const t of tabs) { t.setAttribute('aria-selected', String(t === tab)); t.tabIndex = t === tab ? 0 : -1 }
  $('codepanel').setAttribute('aria-labelledby', tab.id)
  if (focus) tab.focus()
  render()
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => setPlatform(tab))
  tab.addEventListener('keydown', (e) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    setPlatform(tabs[(to + tabs.length) % tabs.length], true)
  })
})
for (const a of document.querySelectorAll('[data-use]')) {
  a.addEventListener('click', () => setPlatform(tabs.find((t) => t.dataset.platform === a.dataset.use)))
}

// ── Preview width, copy ──────────────────────────────────────────────────────
for (const b of root.querySelectorAll('[data-width]')) {
  b.addEventListener('click', () => {
    $('stage').style.maxWidth = b.dataset.width
    for (const o of root.querySelectorAll('[data-width]')) o.setAttribute('aria-pressed', String(o === b))
  })
}
$('play').addEventListener('click', () => preview(true))
$('copy').addEventListener('click', async () => {
  const b = $('copy')
  try {
    await navigator.clipboard.writeText($('code').textContent)
    b.textContent = S.copied
    setTimeout(() => { b.textContent = S.copy }, 1600)
  } catch {
    // No clipboard permission: select the code so one keystroke copies it.
    getSelection().selectAllChildren($('code'))
  }
})

// ── Start: this page's own address, or the sample ────────────────────────────
const own = new URLSearchParams(location.search)
const given = own.get('model') || own.get('scene') || /^#scene=/.test(location.hash)
if (given) {
  const link = new URL(APP)
  link.search = location.search
  link.hash = location.hash
  source = parseInput(link.href, APP)
  input.value = source.files.length && !source.hash ? source.files.join(', ') : link.href
  adopt(source.params)
  render()
  void check()
} else {
  setSource(input.value, { fromUser: false })
}
