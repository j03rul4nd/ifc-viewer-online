// One look for the share images (build-og.mjs) and the /fix covers
// (build-fix-covers.mjs): the light theme of the home, in Geist, with one teal.
// The logo of both lives here and nowhere else.

import { readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { PNG } from 'pngjs'

export const W = 1200, H = 630
export const CHROME = process.env.CHROME_EXE || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
export const SITE_LABEL = 'www.ifcvieweronline.eu'

/** The logo (docs/LOGO.md), `size` px high. Change it here to change it in every image. */
export const logo = (size) => `<img src="${dataUri('public/brand/logo-512.webp')}" width="${size}" height="${size}" alt="" style="flex-shrink:0;margin:-6px">`

/** `--bg` is the backdrop of the explainer figures, so a cropped figure has no visible edge. */
const TOKENS = `:root{--bg:#F5ECDD;--surface:#fff;--border:#D9CFBF;--text:#1C1B16;--dim:#4E4D48;--teal:#00696A;--danger:#AF2B25}`

/** Scripts Geist does not draw. */
const NOTO = { zh: 'Noto Sans SC', ja: 'Noto Sans JP', th: 'Noto Sans Thai' }

export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** Thai compounds the browser would break in two lines. */
const WHOLE = /ตรวจสอบ|ตรวจจับ|องค์ประกอบ|ผิดพลาด/g
/** Escaped running text whose words stay whole. */
export const words = (s) => esc(s).replace(WHOLE, '<span class="whole">$&</span>')
export const dataUri = (path) => {
  const type = path.endsWith('.woff2') ? 'font/woff2' : path.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
  return `data:${type};base64,${readFileSync(path).toString('base64')}`
}

let geist
const geistFaces = () => (geist ??= [
  ['Geist', 400, 'geist-400'], ['Geist', 500, 'geist-500'], ['Geist', 600, 'geist-600'], ['Geist Mono', 500, 'geist-mono-500'],
].map(([family, weight, file]) =>
  `@font-face{font-family:'${family}';font-weight:${weight};src:url(${dataUri(`public/fonts/${file}.woff2`)}) format('woff2')}`).join(''))

export function pageHtml(lang, css, body) {
  const noto = NOTO[lang]
  const link = noto
    ? `<link href="https://fonts.googleapis.com/css2?family=${noto.replace(/ /g, '+')}:wght@400;500;600&display=block" rel="stylesheet">`
    : ''
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">${link}<style>
${geistFaces()}${TOKENS}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden}
body{position:relative;background:var(--bg);color:var(--text);font-family:'Geist',${noto ? `'${noto}',` : ''}sans-serif;word-break:auto-phrase;line-break:strict}
.brand{display:flex;align-items:center;gap:14px;font-size:25px;font-weight:600;letter-spacing:-.02em;white-space:nowrap}
h1{font-weight:500;text-wrap:balance}
h1:lang(zh){word-break:keep-all}
.whole{white-space:nowrap}
.url{font-size:23px;font-weight:500;color:var(--teal)}
.mono{font-family:'Geist Mono',monospace;font-weight:500}
${css}</style></head><body>${body}</body></html>`
}

/** The same picture with a palette of at most 256 colours (median cut): about a third of the weight, no visible change. */
function palettePng(buffer, max) {
  const { width, height, data } = PNG.sync.read(buffer)
  const key = (i) => (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]
  const counts = new Map()
  for (let i = 0; i < data.length; i += 4) counts.set(key(i), (counts.get(key(i)) ?? 0) + 1)
  const channel = (c, k) => (c >> (16 - 8 * k)) & 255
  const measure = (colours) => {
    let range = -1, axis = 0, weight = 0
    for (let k = 0; k < 3; k++) {
      let lo = 255, hi = 0
      for (const c of colours) { const v = channel(c, k); if (v < lo) lo = v; if (v > hi) hi = v }
      if (hi - lo > range) { range = hi - lo; axis = k }
    }
    for (const c of colours) weight += counts.get(c)
    return { colours, axis, score: range * Math.sqrt(weight), weight }
  }
  const boxes = [measure([...counts.keys()])]
  while (boxes.length < max) {
    let at = 0
    boxes.forEach((b, i) => { if (b.score > boxes[at].score) at = i })
    const { colours, axis, score, weight } = boxes[at]
    if (score <= 0) break
    colours.sort((a, b) => channel(a, axis) - channel(b, axis))
    let cut = 0, seen = 0
    while (cut < colours.length - 1 && seen < weight / 2) seen += counts.get(colours[cut++])
    boxes.splice(at, 1, measure(colours.slice(0, cut)), measure(colours.slice(cut)))
  }
  const plte = Buffer.alloc(boxes.length * 3), index = new Map()
  boxes.forEach(({ colours, weight }, b) => {
    // The box's own most used colour when it dominates (flat areas stay exact), else the mean.
    const top = colours.reduce((a, c) => (counts.get(c) > counts.get(a) ? c : a))
    for (let k = 0; k < 3; k++) {
      plte[b * 3 + k] = counts.get(top) * 2 > weight ? channel(top, k)
        : Math.round(colours.reduce((sum, c) => sum + channel(c, k) * counts.get(c), 0) / weight)
    }
  })
  // Nearest palette colour, not the box's own: a wide box would put specks in the soft shadows.
  for (const c of counts.keys()) {
    let best = 0, least = Infinity
    for (let b = 0; b < boxes.length; b++) {
      const far = (channel(c, 0) - plte[b * 3]) ** 2 + (channel(c, 1) - plte[b * 3 + 1]) ** 2 + (channel(c, 2) - plte[b * 3 + 2]) ** 2
      if (far < least) { least = far; best = b }
    }
    index.set(c, best)
  }
  const rows = Buffer.alloc((width + 1) * height)
  for (let y = 0, i = 0, o = 0; y < height; y++) {
    rows[o++] = 0
    for (let x = 0; x < width; x++, i += 4) rows[o++] = index.get(key(i))
  }
  const chunk = (type, body) => {
    const named = Buffer.concat([Buffer.from(type), body]), size = Buffer.alloc(4), crc = Buffer.alloc(4)
    size.writeUInt32BE(body.length)
    crc.writeUInt32BE(crc32(named))
    return Buffer.concat([size, named, crc])
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head[8] = 8 // bits per pixel
  head[9] = 3 // palette
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head), chunk('PLTE', plte), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

/**
 * Render `html` to a PNG at `out`. Throws when a font did not load or when an
 * element marked data-fit overflows or a label leaves the image, instead of
 * writing a card with tofu or cut words.
 */
export async function renderCard(browser, { lang, html, out, scale, colours = 256 }) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: scale })
  try {
    const page = await ctx.newPage()
    await page.setContent(html, { waitUntil: 'networkidle' })
    const problem = await page.evaluate(async (noto) => {
      await document.fonts.ready
      if (![...document.fonts].some((f) => f.family.includes('Geist') && f.status === 'loaded')) return 'Geist did not load'
      if (noto && ![...document.fonts].some((f) => f.family.includes(noto) && f.status === 'loaded')) return `${noto} did not load`
      // data-lines: a heading takes the largest size that fits its column in that many lines.
      for (const el of document.querySelectorAll('[data-lines]')) {
        const fits = () => {
          const r = document.createRange()
          r.selectNodeContents(el)
          const t = r.getBoundingClientRect(), css = getComputedStyle(el)
          return t.width <= el.clientWidth && el.clientHeight <= parseFloat(css.lineHeight) * el.dataset.lines + 2
        }
        for (let size = parseFloat(getComputedStyle(el).fontSize); !fits() && size > 36; size -= 1) el.style.fontSize = `${size}px`
      }
      for (const el of document.querySelectorAll('[data-fit]')) {
        const box = el.getBoundingClientRect(), r = document.createRange()
        r.selectNodeContents(el)
        const text = r.getBoundingClientRect()
        if (text.right > box.right + 1 || text.bottom > box.bottom + 8 || box.bottom > innerHeight) return `does not fit: ${el.textContent.slice(0, 40)}`
      }
      // Labels stay inside the image, `edge` px from its border: the ones drawn here…
      const edge = 8, labels = [...document.querySelectorAll('[data-label], svg text')]
      const boxes = labels.map((el) => el.getBoundingClientRect())
      const out = boxes.findIndex((b) => b.left < edge || b.top < edge || b.right > innerWidth - edge || b.bottom > innerHeight - edge)
      if (out >= 0) return `label leaves the image: ${labels[out].textContent}`
      // …and the white ones inside a cropped figure: none may cross the edge of the visible part.
      for (const el of document.querySelectorAll('.crop')) {
        const box = el.getBoundingClientRect(), css = getComputedStyle(el)
        const img = new Image()
        img.src = css.backgroundImage.slice(5, -2)
        await img.decode()
        const k = parseFloat(css.backgroundSize) / img.width
        const [dx, dy] = css.backgroundPosition.split(' ').map(parseFloat)
        const c = document.createElement('canvas')
        c.width = img.width; c.height = img.height
        const g = c.getContext('2d')
        g.drawImage(img, 0, 0)
        const white = (px, py) => {
          if (boxes.some((b) => px >= b.left && px <= b.right && py >= b.top && py <= b.bottom)) return false
          const [r, gr, b] = g.getImageData(Math.round((px - box.left - dx) / k), Math.round((py - box.top - dy) / k), 1, 1).data
          return Math.min(r, gr, b) >= 248
        }
        const x0 = Math.max(box.left + 1, edge), x1 = Math.min(box.right - 1, innerWidth - edge)
        const y0 = Math.max(box.top + 1, edge), y1 = Math.min(box.bottom - 1, innerHeight - edge)
        let run = 0
        for (const x of [x0, x1]) for (let y = y0; y < y1; y++) if ((run = white(x, y) ? run + 1 : 0) > 5) return `figure label cut at x=${Math.round(x)}, y=${Math.round(y)}`
        run = 0
        for (const y of [y0, y1]) for (let x = x0; x < x1; x++) if ((run = white(x, y) ? run + 1 : 0) > 5) return `figure label cut at x=${Math.round(x)}, y=${Math.round(y)}`
      }
      return null
    }, NOTO[lang] ?? null)
    if (problem) throw new Error(problem)
    const raw = await page.screenshot({ clip: { x: 0, y: 0, width: W, height: H } })
    writeFileSync(out, palettePng(raw, colours))
  } finally {
    await ctx.close()
  }
}
