// Explainer figures for the blog: the real geometry of an IFC, one idea lit up,
// a few labels and a short claim on warm paper.
//
//   node scripts/blog/explainer-figures.mjs                      # every figure, en + es
//   node scripts/blog/explainer-figures.mjs steel-tonnage-by-profile --langs=en,de
//   node scripts/blog/explainer-figures.mjs --words              # reuse the renders, redo the words
//   node scripts/blog/explainer-figures.mjs --draft              # fast, noisier render
//
// 1. web-ifc reads the file: facts for the texts, triangles per element → GLB.
// 2. Blender (BLENDER_EXE) renders it once, without words, on a transparent ground.
// 3. Chrome (CHROME_EXE) sets labels, leaders and claim in each language, in Geist.
//
//   public/blog/images/<slug>[-lang].jpg|.webp    1600x900
//   public/blog/images/<slug>[-lang]-800.webp      800x450
//
// A figure with `landing` goes to public/images/landings/ instead, under the file
// name its page gives it, as .jpg, -800.webp and -1600.webp.
//
// Figures live in explainer/figures.mjs. Renders and downloaded sample files go
// to a temp folder (EXPLAINER_CACHE), never into the repo.
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { openIfc, readElements, readOne, writeGlb } from './explainer/ifc-geometry.mjs'
import { FIGURES, INK, RED, formats } from './explainer/figures.mjs'
import { landingFile } from './explainer/figures-files.mjs'

const require = createRequire(join(process.cwd(), 'package.json'))
const { chromium } = require('playwright-core'), { build } = require('esbuild')
const CHROME = process.env.CHROME_EXE ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')
const BLENDER = process.env.BLENDER_EXE ?? 'C:/tools/blender-4.5.12-windows-x64/blender.exe'
const CACHE = resolve(process.env.EXPLAINER_CACHE ?? join(tmpdir(), 'ifc-explainer'))
const OUT = resolve('public/blog/images'), LANDINGS = resolve('public/images/landings')
const W = 1600, H = 900, MAX_BYTES = 200 * 1024
const args = process.argv.slice(2)
const flag = (n) => args.includes(`--${n}`)
const langs = (args.find((a) => a.startsWith('--langs='))?.slice(8) ?? 'en,es').split(',')
const only = args.filter((a) => !a.startsWith('--'))
const figures = FIGURES.filter((f) => !only.length || only.includes(f.slug))
if (!figures.length) throw new Error(`no such figure: ${only}`)
const log = (...a) => console.log('[explainer]', ...a)

async function modelPath(model) {
  if (typeof model === 'string') return model
  const dir = join(CACHE, 'models'), file = join(dir, model.file)
  if (!existsSync(file)) {
    mkdirSync(dir, { recursive: true })
    const r = await fetch(model.url)
    if (!r.ok) throw new Error(`${model.url}: ${r.status}`)
    writeFileSync(file, Buffer.from(await r.arrayBuffer()))
  }
  return file
}

globalThis.DOMParser ??= new (require('jsdom').JSDOM)('').window.DOMParser // the IDS parser reads XML with it

/** A module of the app, bundled for node: figures are checked with the product's own engines. */
async function appModule(entry) {
  const out = join(CACHE, 'app', `${entry.replace(/\W+/g, '-')}.mjs`)
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', external: ['web-ifc'], outfile: out, logLevel: 'error', define: { 'import.meta.env.DEV': 'false' } })
  writeFileSync(out, readFileSync(out, 'utf8').replace(/from "web-ifc"/g, `from ${JSON.stringify(pathToFileURL(resolve('node_modules/web-ifc/web-ifc-api-node.js')).href)}`))
  return import(pathToFileURL(out).href)
}

/** A figure is one picture, or several `panels` side by side. */
const panelsOf = (fig) => fig.panels ?? [{ camera: fig.camera, pills: fig.pills, size: [W, H], at: [0, 0] }]

/** Facts from the IFC and the wordless render. */
async function render(fig) {
  const dir = join(CACHE, fig.slug)
  mkdirSync(dir, { recursive: true })
  const ifcs = [], elements = []
  for (const m of [fig.model].flat()) {
    const ifc = await openIfc(await modelPath(m))
    for (const e of readElements(ifc)) elements.push({ ...e, model: ifcs.length, key: `m${ifcs.length}e${e.id}` })
    ifcs.push(ifc)
  }
  const facts = await fig.facts(ifcs[0], elements, { ifcs, appModule, readOne, root: process.cwd() })
  const shown = [], groups = Object.fromEntries(Object.entries(fig.groups).map(([k, g]) => [k, { ...g, keys: [] }]))
  for (const e of elements) for (let copy = 0; copy < (fig.copies ?? 1); copy++) {
    const g = fig.group(e, facts, copy)
    if (!g) continue
    const it = copy ? { ...e, key: `${e.key}c${copy}` } : e
    groups[g].keys.push(it.key)
    shown.push(it)
  }
  const mid = [0, 1, 2].map((i) => { let a = Infinity, b = -Infinity; for (const e of shown) { a = Math.min(a, e.min[i]); b = Math.max(b, e.max[i]) } return (a + b) / 2 })
  const glb = join(dir, 'model.glb'), t = Date.now(), metas = []
  writeGlb(glb, shown, mid)
  const scale = flag('draft') ? 1 : 1.5
  for (const [i, p] of panelsOf(fig).entries()) {
    const file = (n) => join(dir, `${n}${i}`), job = file('job') + '.json'
    writeFileSync(job, JSON.stringify({ glb, origin: mid, png: file('render') + '.png', xray: file('xray') + '.png', meta: file('meta') + '.json', width: p.size[0] * scale, height: p.size[1] * scale, samples: flag('draft') ? 32 : 144, groups, outlines: fig.outlines, camera: p.camera, light: fig.light, noGround: p.noGround, dims: fig.dims, anchors: p.pills.filter((q) => q.group).map(({ group, near }) => ({ group, near })) }))
    const run = spawnSync(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', resolve('scripts/blender/render-explainer.py'), '--', job], { encoding: 'utf8', maxBuffer: 1 << 28 })
    if (run.status !== 0) throw new Error(`blender: ${(run.stdout + run.stderr).slice(-1200)}`)
    metas.push(JSON.parse(readFileSync(file('meta') + '.json', 'utf8')))
  }
  const names = Object.fromEntries(metas.flatMap((m) => m.anchors).filter(Boolean).map((a) => { const e = shown.find((x) => x.key === a[2]); return [a[2], { id: e.id, name: e.name, type: e.type, ancestors: e.ancestors }] }))
  fig.checkAnchors?.(metas.map((m) => m.anchors.map((a) => a && names[a[2]])), facts)
  writeFileSync(join(dir, 'meta.json'), JSON.stringify({ panels: metas, facts, elements: shown.length, seconds: (Date.now() - t) / 1000 }))
  log(`${fig.slug}: ${shown.length} elements, ${metas[0].device}, ${((Date.now() - t) / 1000).toFixed(1)} s`)
}

/** Geist draws Latin only: its narrow full-width punctuation must not reach Chinese or Japanese. */
const font = (w) => `@font-face{font-family:Geist;font-weight:${w};unicode-range:U+0-24F,U+2000-206F,U+20AC,U+2190-22FF;src:url(data:font/woff2;base64,${readFileSync(`public/fonts/geist-${w}.woff2`).toString('base64')})}`
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** Fonts that own the script, before the general fallback; Geist has only Latin. */
const SCRIPT_FONT = { ja: "'Yu Gothic','Yu Gothic UI','Noto Sans JP',", zh: "'Microsoft YaHei UI','Microsoft YaHei','Noto Sans SC',", th: "'Leelawadee UI','Noto Sans Thai'," }
const mono = `@font-face{font-family:Mono;src:url(data:font/woff2;base64,${readFileSync('public/fonts/geist-mono-500.woff2').toString('base64')})}`
const url = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`

/** The page: paper, render, leaders, labels, claim, mark. */
function html(fig, lang, meta, dir) {
  const text = fig.text[lang]
  if (!text) throw new Error(`${fig.slug}: no text for "${lang}"`)
  const say = (x) => (typeof x === 'function' ? x(meta.facts, formats(lang)) : x)
  const labels = say(text.pills), panels = panelsOf(fig), accent = fig.accent ?? RED
  if (labels.length !== panels.reduce((n, p) => n + p.pills.length, 0)) throw new Error(`${fig.slug}/${lang}: ${labels.length} labels`)
  let n = 0
  const words = (x) => esc(x.replace(/ ([?:!])/g, '\u00a0$1').replace(/(\d) (?=(m²|mm|t|ตัน)(?!\p{L}))/gu, '$1\u00a0')).replace(/²/g, '<sup>2</sup>')
  const xray = Object.values(fig.groups).find((g) => g.xray)?.xray
  const body = panels.map((p, i) => {
    const box = `left:${p.at[0]}px;top:${p.at[1]}px;width:${p.size[0]}px;height:${p.size[1]}px`
    let k = 0
    const pills = p.pills.map((q) => {
      const m = meta.panels[i], a = q.group ? m.anchors[k++] : q.dim != null ? [0, 1].map((c) => (m.dims[q.dim][0][c] + m.dims[q.dim][1][c]) / 2) : null
      if (q.group && !a) throw new Error(`${fig.slug}: nothing of "${q.group}" is visible, no anchor`)
      const tone = q.dot ? INK : q.tone ?? INK
      return `<div class="pill" ${a ? `data-ax="${p.at[0] + a[0] * p.size[0]}" data-ay="${p.at[1] + a[1] * p.size[1]}"` : ''} ${q.dim != null ? 'data-dim="1"' : ''} data-tone="${tone}" style="left:${q.at[0]}px;top:${q.at[1]}px;color:${tone}${q.align ? `;transform:translateX(${q.align === 'right' ? -100 : -50}%)` : ''}">${q.dot ? `<i style="background:${q.dot}"></i>` : ''}${words(labels[n++])}</div>`
    }).join('')
    return `<div class="panel${fig.panels ? ' card' : ''}" style="${box}"><img src="${url(join(dir, `render${i}.png`))}">${xray && !p.solid ? `<img style="opacity:${xray}" src="${url(join(dir, `xray${i}.png`))}">` : ''}</div>${pills}`
  }).join('')
  // Cards quoting the file: what the line says in plain words, then the line itself.
  const says = say(text.code) ?? []
  if (says.length !== (fig.code ?? []).length) throw new Error(`${fig.slug}/${lang}: ${says.length} code cards`)
  const cards = (fig.code ?? []).map((c, i) => `<div class="code" style="left:${c.at[0]}px;top:${c.at[1]}px;width:${c.width}px;border-color:${c.tone}"><p>${words(says[i])}</p>${c.lines.map((l) => `<pre${/^[-+]/.test(l) ? ` class="${l[0] === '-' ? 'old' : 'new'}"` : ''}>${esc(l.replace(/^[-+]/, ''))}</pre>`).join('')}</div>`).join('')
  // `|` starts a new line, and so does a closing accent sentence; each line balances on its own.
  const claim = say(text.claim).replace(/([.。]) ?(\*\*[^*]+[.。?？]\*\*)$/, '$1|$2').split('|')
    .map((l) => `<span>${words(l.trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</span>`).join(''), c = fig.claim
  const note = [say(text.note), fig.credit].filter(Boolean).join(' · ')
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${[400, 500, 600].map(font).join('')}${mono}
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;overflow:hidden;position:relative;font-family:Geist,${SCRIPT_FONT[lang] ?? ''}'Segoe UI','Noto Sans',sans-serif;color:${INK};background:radial-gradient(ellipse 60% 55% at 34% 88%,#F1E3D2 0,#F5EBDD 100%)}
.panel{position:absolute;overflow:hidden}.card{border-radius:26px;background:#EFE3D2}
.panel img,svg{position:absolute;inset:0;width:100%;height:100%}
.pill{position:absolute;height:54px;padding:0 21px;border-radius:27px;background:#fff;font-weight:${lang === 'ja' ? 700 : 600};font-size:31px;letter-spacing:-.01em;line-height:54px;white-space:nowrap;box-shadow:0 6px 18px rgba(70,50,25,.13),0 1px 3px rgba(70,50,25,.08)}
.pill i{display:inline-block;width:19px;height:19px;border-radius:50%;margin-right:12px;vertical-align:-1px}
.claim{position:absolute;left:${c.at[0]}px;top:${c.at[1]}px;width:${c.width}px;${c.top ? '' : 'transform:translateY(-50%);'}font-weight:${lang === 'ja' ? 700 : 600};line-height:${lang === 'th' ? 1.32 : 1.12};letter-spacing:${['ja', 'zh', 'th'].includes(lang) ? 0 : '-.022em'};word-break:${lang === 'ja' ? 'auto-phrase' : 'normal'};line-break:strict}
.code{position:absolute;padding:13px 22px 14px;border-left:9px solid;border-radius:8px 16px 16px 8px;background:#fff;box-shadow:0 6px 18px rgba(70,50,25,.1)}
.code p{font-size:29px;font-weight:600;line-height:${lang === 'th' ? 1.45 : 1.3};white-space:nowrap}.code pre{font:29px/1.4 Mono,monospace;letter-spacing:-.02em;color:#5B5347}
.code .old{color:#9A9184;text-decoration:line-through}.code .new{color:${accent}}
.claim span{display:block;text-wrap:balance}
.claim sup,.pill sup{font-size:.62em;line-height:0;vertical-align:.52em}
.claim b{font-weight:inherit;color:${accent}}
.mark,.credit{position:absolute;bottom:18px;font-size:19px;color:#8B8478}.mark{right:31px}.credit{left:31px}
</style>${body}${cards}<svg id="l" viewBox="0 0 ${W} ${H}"></svg><svg viewBox="0 0 ${W} ${H}">${(meta.panels[0].dims ?? []).map(([a, b]) => { const [x0, y0, x1, y1] = [a[0] * W, a[1] * H, b[0] * W, b[1] * H]; return ['stroke="#fff" stroke-width="9"', `stroke="${INK}" stroke-width="4"`].map((st) => `<path ${st} stroke-linecap="round" d="M${x0} ${y0}L${x1} ${y1}M${x0 - 13} ${y0}h26M${x1 - 13} ${y1}h26"/>`).join('') }).join('')}</svg><div class="claim" data-h="${c.height}" data-size="${c.size ?? 66}">${claim}</div>${note ? `<div class="credit">${esc(note)}</div>` : ''}<div class="mark">ifcvieweronline.eu</div></html>`
}

/** Fits the claim, draws the leaders from the measured labels and returns what is wrong with the layout. */
const layout = ({ W, H }) => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } }
  const hit = (a, b, m = 0) => a.x0 < b.x1 + m && b.x0 < a.x1 + m && a.y0 < b.y1 + m && b.y0 < a.y1 + m
  const pills = [...document.querySelectorAll('.pill')], claim = document.querySelector('.claim'), bad = []
  let size = +claim.dataset.size
  for (; ; size--) { claim.style.fontSize = `${size}px`; if ((claim.offsetHeight <= +claim.dataset.h && claim.scrollWidth <= claim.clientWidth) || size < 40) break }
  if (size < 44) bad.push(`claim only fits at ${size}px`)
  const range = document.createRange(); range.selectNodeContents(claim)
  const extra = [['mark', '.mark'], ['credit', '.credit']].filter(([, q]) => document.querySelector(q)).map(([n, q]) => [n, box(document.querySelector(q))])
  const cards = [...document.querySelectorAll('.code')]
  for (const c of cards) if (c.scrollWidth > c.clientWidth) bad.push(`"${c.querySelector('p').textContent}" overflows its card`)
  const solid = [['claim', box(range)], ...extra, ...cards.map((c) => [c.querySelector('p').textContent, box(c)]), ...pills.map((p) => [p.textContent, box(p)])]
  document.querySelector('#l').innerHTML = ''
  let svg = ''
  for (const p of pills) {
    if (!p.dataset.ax) continue
    const r = box(p), ax = +p.dataset.ax, ay = +p.dataset.ay, h = (r.y1 - r.y0) / 2, cy = (r.y0 + r.y1) / 2
    const inX = ax > r.x0 + h && ax < r.x1 - h
    const sx = inX ? ax : ax <= r.x0 + h ? r.x0 + 2 : r.x1 - 2, sy = inX ? (ay < r.y0 ? r.y0 : r.y1) : cy
    svg += `<path d="M${sx} ${sy}L${ax} ${ay}" stroke="${p.dataset.tone}" stroke-width="2.4"/>${p.dataset.dim ? '' : `<circle cx="${ax}" cy="${ay}" r="6.5" fill="${p.dataset.tone}" stroke="#fff" stroke-width="2"/>`}`
    for (const q of pills) { const b = box(q); if (ax > b.x0 - 8 && ax < b.x1 + 8 && ay > b.y0 - 8 && ay < b.y1 + 8) bad.push(`"${q.textContent}" covers an anchor`) }
  }
  document.querySelector('#l').innerHTML = svg
  for (const [n, b] of solid) if (b.x0 < 24 || b.y0 < 14 || b.x1 > W - 24 || b.y1 > H - 12) bad.push(`"${n}" leaves the picture`)
  solid.forEach(([n, a], i) => solid.slice(i + 1).forEach(([m, b]) => { if (hit(a, b, 6)) bad.push(`"${n}" touches "${m}"`) }))
  return { bad, size }
}

/** Which real fonts drew the words: a missing glyph shows up as a stranger here. */
async function fontsUsed(page) {
  const cdp = await page.context().newCDPSession(page), seen = new Set()
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 })
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.pill,.claim,.claim b,.credit,.code p,.code pre' })
  for (const nodeId of nodeIds) for (const f of (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts) seen.add(f.familyName)
  return [...seen]
}

async function encode(browser, png) {
  const page = await browser.newPage()
  const out = await page.evaluate(async ({ src, W, H, MAX }) => {
    const img = new Image(); img.src = src; await img.decode()
    const draw = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); return c }
    const fit = (c, type, q) => { for (;; q -= 0.04) { const d = c.toDataURL(type, q).split(',')[1]; if (d.length * 0.75 <= MAX || q < 0.5) return d } }
    const full = draw(W, H)
    return { '.jpg': fit(full, 'image/jpeg', 0.9), '.webp': fit(full, 'image/webp', 0.88), '-800.webp': fit(draw(W / 2, H / 2), 'image/webp', 0.86) }
  }, { src: `data:image/png;base64,${png.toString('base64')}`, W, H, MAX: MAX_BYTES })
  await page.close()
  return out
}

const failed = new Set()
for (const fig of figures) if (!flag('words')) {
  try { await render(fig) } catch (e) { failed.add(fig); process.exitCode = 1; log(`FAILED ${fig.slug}: ${e.message}`) }
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb'] })
try {
  for (const fig of figures.filter((f) => !failed.has(f))) {
    const dir = join(CACHE, fig.slug), meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'))
    for (const lang of langs) {
      const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })
      await page.setContent(html(fig, lang, meta, dir))
      await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())) })
      const { bad, size } = await page.evaluate(layout, { W, H }), used = await fontsUsed(page)
      const files = await encode(browser, await page.screenshot({ type: 'png' }))
      await page.close()
      const name = fig.landing ? landingFile(fig.landing, lang) : `${fig.slug}${lang === 'en' ? '' : `-${lang}`}`
      for (const [kind, data] of Object.entries(files)) {
        const ext = fig.landing && kind === '.webp' ? `-${W}.webp` : kind
        const buf = Buffer.from(data, 'base64')
        if (buf.length > MAX_BYTES) bad.push(`${ext} is ${(buf.length / 1024) | 0} KB`)
        writeFileSync(join(fig.landing ? LANDINGS : OUT, name + ext), buf)
      }
      if (bad.length) process.exitCode = 1
      log(`${bad.length ? 'REJECT' : 'ok'} ${name} ${size}px ${used.join('+')}${bad.map((b) => `\n    ${b}`).join('')}`)
    }
  }
} finally {
  await browser.close()
}
