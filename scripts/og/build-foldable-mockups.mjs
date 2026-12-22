// Device mockups for the foldable article: real captures of the viewer
// (capture-foldable-shots.mjs) on a generic foldable drawn in CSS. No brand and
// no real product: it is an illustration, and the captions say so.
//
// Usage: node scripts/og/build-foldable-mockups.mjs   (every language that has a raw capture)
// Input: scripts/og/foldable-raw/<name>[-<lang>].jpg. Output: public/blog/images/<name>[-<lang>][-800].jpg

import { chromium } from 'playwright-core'
import { existsSync, readFileSync } from 'node:fs'

const EXE = process.env.CHROME_EXE || (process.platform === 'win32' ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : '/usr/bin/google-chrome')
const OUT = 'public/blog/images'
const raw = (name) => `data:image/jpeg;base64,${readFileSync(`scripts/og/foldable-raw/${name}.jpg`).toString('base64')}`

const BASE = `*{box-sizing:border-box;margin:0}html,body{width:100%;height:100%;overflow:hidden}
body{background:radial-gradient(90% 80% at 50% 30%,#f4f3f0,#d5d4d0);display:flex;align-items:center;justify-content:center;perspective:1500px}
.half{position:absolute;background:#17181d;border:1px solid #3a3c46;box-shadow:inset 0 0 0 1px #000}
.screen{position:absolute;inset:7px;border-radius:9px;background-repeat:no-repeat;overflow:hidden}
.screen::after{content:'';position:absolute;inset:0}`

// Two 540x720 screens, each half of the capture, opened like a book.
const book = (img) => `<style>${BASE}
.d{position:relative;width:1000px;height:640px;transform-style:preserve-3d;transform:scale(.84) rotateX(5deg)}
.half{top:0;width:500px;height:640px}
.l{left:0;border-radius:20px 4px 4px 20px;transform-origin:right center;transform:rotateY(22deg)}
.r{right:0;border-radius:4px 20px 20px 4px;transform-origin:left center;transform:rotateY(-22deg)}
.screen{background-image:url(${img});background-size:${486 * 1114 / 540}px auto}
.l .screen{background-position:left top}.r .screen{background-position:right top}
.l .screen::after{background:linear-gradient(90deg,transparent 70%,rgba(0,0,0,.28))}
.r .screen::after{background:linear-gradient(270deg,transparent 70%,rgba(255,255,255,.04))}
.shadow{position:absolute;left:6%;right:6%;bottom:-46px;height:46px;background:radial-gradient(closest-side,rgba(0,0,0,.4),transparent);transform:translateZ(-60px)}
</style><div class="d"><div class="half l"><div class="screen"></div></div><div class="half r"><div class="screen"></div></div><div class="shadow"></div></div>`

// Two 720x440 screens, the lower one lying on a table.
const tabletop = (img) => `<style>${BASE}
body{background:linear-gradient(#f4f3f0 0 52%,#dddbd6 52%);perspective:1300px}
.d{position:relative;width:600px;height:366px;transform-style:preserve-3d;margin-top:-250px;transform:scale(.82)}
.half{left:0;width:600px;height:366px}
.t{top:0;border-radius:20px 20px 4px 4px;transform-origin:center bottom;transform:rotateX(-6deg)}
.b{top:366px;border-radius:4px 4px 20px 20px;transform-origin:center top;transform:rotateX(52deg)}
.screen{background-image:url(${img});background-size:586px auto}
.t .screen{background-position:center top}.b .screen{background-position:center bottom}
.shadow{position:absolute;left:-3%;right:-3%;top:640px;height:70px;background:radial-gradient(closest-side,rgba(0,0,0,.4),transparent)}
</style><div class="d"><div class="half t"><div class="screen"></div></div><div class="half b"><div class="screen"></div></div><div class="shadow"></div></div>`

// A tall flip-format phone, half-folded.
const flip = (img) => `<style>${BASE}
body{background:linear-gradient(#f4f3f0 0 50%,#dddbd6 50%);perspective:1000px}
.d{position:relative;width:300px;height:340px;transform-style:preserve-3d;margin-top:-290px;transform:scale(.84)}
.half{left:0;width:300px;height:340px}
.t{top:0;border-radius:26px 26px 4px 4px;transform-origin:center bottom;transform:rotateX(-5deg)}
.b{top:340px;border-radius:4px 4px 26px 26px;transform-origin:center top;transform:rotateX(42deg)}
.screen{background-image:url(${img});background-size:286px auto}
.t .screen{background-position:center top}.b .screen{background-position:center bottom}
.shadow{position:absolute;left:-6%;right:-6%;top:610px;height:60px;background:radial-gradient(closest-side,rgba(0,0,0,.4),transparent)}
</style><div class="d"><div class="half t"><div class="screen"></div></div><div class="half b"><div class="screen"></div></div><div class="shadow"></div></div>`

const SHOTS = [
  { name: 'foldable-ifc-viewer-book-posture', width: 1114, height: 720, html: book },
  { name: 'foldable-ifc-viewer-federated-models', width: 1114, height: 720, html: book },
  { name: 'foldable-ifc-viewer-validation-second-screen', width: 1114, height: 720, html: book },
  { name: 'foldable-ifc-viewer-tabletop-posture', width: 720, height: 900, html: tabletop },
  { name: 'foldable-ifc-viewer-flip-format', width: 360, height: 840, html: flip },
]

const browser = await chromium.launch({ executablePath: EXE })
try {
  for (const s of SHOTS) for (const lang of ['', '-es', '-de', '-fr', '-pt', '-it', '-ca', '-zh', '-ja', '-th']) {
    const name = `${s.name}${lang}`
    if (!existsSync(`scripts/og/foldable-raw/${name}.jpg`)) continue
    for (const scale of [2, 800 / s.width]) {
      const page = await browser.newPage({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: scale })
      await page.setContent(s.html(raw(name)), { waitUntil: 'load' })
      await page.screenshot({ path: `${OUT}/${name}${scale === 2 ? '' : '-800'}.jpg`, type: 'jpeg', quality: 88 })
      await page.close()
    }
  }
} finally {
  await browser.close()
}
