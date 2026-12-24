// The card of a product close-up: warm paper, crops as white cards, pills with
// leader lines. Same paper, pill, leader and font as the explainer figures.
import { readFileSync } from 'node:fs'

export const W = 1600, H = 900
const INK = '#1F1E1B'
const font = (w) => `@font-face{font-family:Geist;font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(`public/fonts/geist-${w}.woff2`).toString('base64')})}`
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

export function card(fig, lang, facts, crops) {
  const say = fig.text[lang]
  if (!say) throw new Error(`${fig.slug}: no text for "${lang}"`)
  if (!fig.claim[lang]) throw new Error(`${fig.slug}: no claim for "${lang}"`)
  const place = fig.place(crops, lang)
  const box = (n) => { const c = crops[n], p = place.crops[n], w = p.w, h = p.h ?? (w * c.css[1]) / c.css[0]; return { x: p.x, y: p.y, w, h } }
  const images = Object.keys(place.crops).map((n) => {
    const b = box(n), p = place.crops[n], style = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`
    // A 3D view sits straight on the paper it was rendered on; a panel is a card.
    return p.bare ? `<img class="bare" data-crop="${n}" style="${style};object-fit:cover;object-position:${p.pos ?? '50% 50%'}" src="${crops[n].src}">` : `<div class="panel" data-crop="${n}"${crops[n].clipped ? ' data-clipped="1"' : ''} data-min="${((crops[n].minFont ?? 12) * b.w) / crops[n].css[0]}" style="${style}${crops[n].radius ? `;border-radius:${(crops[n].radius * b.w) / crops[n].css[0]}px` : ''}${p.pad ? `;box-sizing:content-box;padding:${p.pad}px;margin:-${p.pad}px;background:${p.bg ?? '#fff'}` : ''}"><img src="${crops[n].src}"></div>`
  }).join('')
  const pills = say.map((s, i) => {
    const p = place.pills[i], b = box(p.crop), a = crops[p.crop].anchors[p.anchor]
    if (!a) throw new Error(`${fig.slug}/${lang}: no anchor ${p.crop}.${p.anchor}`)
    return `<div class="pill" data-ax="${b.x + a[0] * b.w}" data-ay="${b.y + a[1] * b.h}" style="${p.right != null ? `right:${W - p.right}px` : `left:${p.x}px`};top:${p.y}px">${p.dot ? `<i style="background:${p.dot}"></i>` : ''}${esc(typeof s === 'function' ? s(facts) : s)}</div>`
  }).join('')
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${[400, 500, 600].map(font).join('')}
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;overflow:hidden;position:relative;font-family:Geist,'Segoe UI',${lang === 'zh' ? "'Microsoft YaHei UI','Yu Gothic UI'" : "'Yu Gothic UI','Microsoft YaHei UI'"},'Leelawadee UI','Noto Sans',sans-serif;color:${INK};background:#F5EBDD}
.bare{position:absolute}
.panel{position:absolute;border-radius:20px;overflow:hidden;background:#fff;box-shadow:0 14px 40px rgba(70,50,25,.16),0 2px 6px rgba(70,50,25,.08)}
.panel img{display:block;width:100%;height:100%}
#l{position:absolute;inset:0;width:${W}px;height:${H}px}
.pill{position:absolute;height:54px;padding:0 21px;border-radius:27px;background:#fff;font-weight:600;font-size:31px;letter-spacing:-.01em;line-height:54px;white-space:nowrap;box-shadow:0 6px 18px rgba(70,50,25,.2),0 1px 3px rgba(70,50,25,.12)}
.pill i{display:inline-block;width:19px;height:19px;border-radius:50%;margin-right:12px;vertical-align:-1px}
.mark,.credit{position:absolute;bottom:18px;font-size:19px;color:#8B8478}.mark{right:31px}.credit{left:31px}
h1{position:absolute;left:72px;top:46px;font-weight:600;font-size:66px;line-height:82px;letter-spacing:-.025em;white-space:nowrap}h1 b{font-weight:600;color:${fig.accent}}
</style>${images}<svg id="l" viewBox="0 0 ${W} ${H}"></svg>${pills}<h1>${esc(typeof fig.claim[lang] === 'function' ? fig.claim[lang](facts) : fig.claim[lang]).replace(/\*(.+?)\*/g, '<b>$1</b>')}</h1>${fig.credit ? `<div class="credit">${esc(fig.credit)}</div>` : ''}<div class="mark">ifcvieweronline.eu</div></html>`
}

/** Draws the leaders and returns what is wrong with the layout. */
export const layout = () => {
  const W = 1600, H = 900, INK = '#1F1E1B'
  const box = (e) => { const r = e.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } }
  const hit = (a, b, m = 0) => a.x0 < b.x1 + m && b.x0 < a.x1 + m && a.y0 < b.y1 + m && b.y0 < a.y1 + m
  const pills = [...document.querySelectorAll('.pill')], panels = [...document.querySelectorAll('.panel')], bad = []
  let svg = ''
  for (const p of pills) {
    const r = box(p), ax = +p.dataset.ax, ay = +p.dataset.ay, h = (r.y1 - r.y0) / 2, cy = (r.y0 + r.y1) / 2
    const inX = ax > r.x0 + h && ax < r.x1 - h
    const sx = inX ? ax : ax <= r.x0 + h ? r.x0 + 2 : r.x1 - 2, sy = inX ? (ay < r.y0 ? r.y0 : r.y1) : cy
    svg += `<path d="M${sx} ${sy}L${ax} ${ay}" stroke="${INK}" stroke-width="2.4"/><circle cx="${ax}" cy="${ay}" r="6.5" fill="${INK}" stroke="#fff" stroke-width="2"/>`
    if (ax > r.x0 - 8 && ax < r.x1 + 8 && ay > r.y0 - 8 && ay < r.y1 + 8) bad.push(`"${p.textContent}" covers its own anchor`)
    if (Math.hypot(sx - ax, sy - ay) > 560) bad.push(`"${p.textContent}" is far from its anchor`)
  }
  document.querySelector('#l').innerHTML = svg
  const solid = [...pills.map((p) => [p.textContent, box(p)]), ...panels.map((p) => [p.dataset.crop, box(p)]), ['mark', box(document.querySelector('.mark'))], ['claim', box(document.querySelector('h1'))]]
  for (const [n, b] of solid) if (b.x0 < 20 || b.y0 < 14 || b.x1 > W - 20 || b.y1 > H - 12) bad.push(`"${n}" leaves the picture`)
  solid.forEach(([n, a], i) => solid.slice(i + 1).forEach(([m, b]) => { if (hit(a, b, 6)) bad.push(`"${n}" touches "${m}"`) }))
  // 13 px at the article's 720 px is 28.9 px here.
  for (const p of panels) if (+p.dataset.min < 28.8) bad.push(`"${p.dataset.crop}": text of ${(+p.dataset.min * 0.45).toFixed(1)} px at 720`)
  for (const i of document.querySelectorAll('.panel')) if (i.dataset.clipped) bad.push(`"${i.dataset.crop}": a name is cut in the app`)
  return bad
}

export async function encode(browser, png) {
  const page = await browser.newPage()
  const out = await page.evaluate(async ({ src, W, H, MAX }) => {
    const img = new Image(); img.src = src; await img.decode()
    const draw = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); return c }
    const fit = (c, type, q) => { for (;; q -= 0.04) { const d = c.toDataURL(type, q).split(',')[1]; if (d.length * 0.75 <= MAX || q < 0.5) return d } }
    const full = draw(W, H)
    return { '.jpg': fit(full, 'image/jpeg', 0.92), '.webp': fit(full, 'image/webp', 0.9), '-800.webp': fit(draw(W / 2, H / 2), 'image/webp', 0.88) }
  }, { src: `data:image/png;base64,${png.toString('base64')}`, W, H, MAX: 200 * 1024 })
  await page.close()
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Buffer.from(v, 'base64')]))
}
