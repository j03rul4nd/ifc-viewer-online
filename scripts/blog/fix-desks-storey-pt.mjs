// Portuguese figure `ifc-desks-in-wrong-storey-pt`: its storey pills touched the
// headline. The scene that drew the ten figures is not in the repo, so this takes
// the picture as first published (from git, never its own output), clears the
// headline, sets it again further right and redraws the two pills it touched.
//   node scripts/blog/fix-desks-storey-pt.mjs
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { W, H, encode } from './closeups/card.mjs'

const OUT = 'public/blog/images/ifc-desks-in-wrong-storey-pt'
const original = execFileSync('git', ['show', `4375f6f75:${OUT}.jpg`], { maxBuffer: 1 << 24 }).toString('base64')
const font = readFileSync('public/fonts/geist-600.woff2').toString('base64')
// Box of the old headline: only paper above and below it. The new pills show only
// inside it, so left of it their old shadow is not drawn twice.
const BOX = { x: 1070, y: 300, w: 420, h: 306 }
const LEFT = 1124

const html = `<!doctype html><html lang="pt"><meta charset="utf-8"><style>
@font-face{font-family:Geist;font-weight:600;src:url(data:font/woff2;base64,${font})}
*{margin:0;box-sizing:border-box}body{width:${W}px;height:${H}px;position:relative;overflow:hidden;font:600 28px Geist;color:#1F1E1B}
canvas{position:absolute;inset:0}
h1{position:absolute;left:${LEFT}px;top:307px;font-weight:600;font-size:62px;line-height:72px;letter-spacing:-.02em;white-space:nowrap}h1 b{font-weight:600;color:#C92A2A}
.pill{position:absolute;height:46px;line-height:46px;padding:0 15px;border-radius:23px;background:#fff;font-size:27px;letter-spacing:-.01em;white-space:nowrap;box-shadow:0 6px 18px rgba(70,50,25,.2),0 1px 3px rgba(70,50,25,.12)}
.new{position:absolute;inset:0;clip-path:inset(0 0 0 ${BOX.x}px)}
</style><canvas width="${W}" height="${H}"></canvas>
<div class="new"><div class="pill" style="left:876px;top:327px">Pavimento 03</div><div class="pill" style="left:875px;top:482px">Pavimento 02</div></div>
<h1>Pavimento<br>errado,<br><b>quantitativos<br>errados</b></h1></html>`

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: W, height: H } })
await page.setContent(html)
const gap = await page.evaluate(async ({ src, BOX }) => {
  await document.fonts.ready
  const img = new Image(); img.src = src; await img.decode()
  const g = document.querySelector('canvas').getContext('2d')
  g.drawImage(img, 0, 0)
  // Paper colour, blended from the row above the box to the row below it.
  const row = (y) => g.getImageData(BOX.x, y, BOX.w, 1).data, top = row(BOX.y), low = row(BOX.y + BOX.h)
  const fill = g.createImageData(BOX.w, BOX.h)
  for (let y = 0; y < BOX.h; y++) for (let x = 0; x < BOX.w; x++) for (let c = 0; c < 4; c++) {
    const i = x * 4 + c; fill.data[y * BOX.w * 4 + i] = top[i] + ((low[i] - top[i]) * y) / BOX.h
  }
  g.putImageData(fill, BOX.x, BOX.y)
  const h = document.createRange(); h.selectNodeContents(document.querySelector('h1'))
  const r = h.getBoundingClientRect()
  return { pills: r.left - Math.max(...[...document.querySelectorAll('.pill')].map((p) => p.getBoundingClientRect().right)), edge: innerWidth - r.right }
}, { src: `data:image/jpeg;base64,${original}`, BOX })
if (gap.pills < 24 || gap.edge < 40) throw new Error(`headline too close: ${JSON.stringify(gap)}`)
for (const [ext, data] of Object.entries(await encode(browser, await page.screenshot()))) writeFileSync(OUT + ext, data)
await browser.close()
console.log('gap px', gap)
