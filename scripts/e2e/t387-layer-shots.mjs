// Layer controls in the properties panel + where each reality example lands.
//   node scripts/e2e/t387-layer-shots.mjs [baseUrl] [outDir]
// Env: ONLY=desktop|mobile, CASES=noifc,ifc,map, EXAMPLES=comma list of ids.
// Needs a DEV server (window.__layerQA is dev-only).
import { chromium, webkit } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const [BASE = 'http://localhost:5187', OUT = 'C:/repo/ifc/.orchestra/tasks/T-387-shots'] = process.argv.slice(2)
const MODEL = '/tests/fixtures/lidar/glories-test.ifc'
const ALL = {
  glories: 'C:/data/reality-capture/examples/barcelona-glories/desktop.copc.laz',
  sagrada: 'C:/data/reality-capture/examples/barcelona-sagrada-familia/mobile.copc.laz',
  hospital: 'C:/data/reality-capture/examples/drone-hospital/splat.sog',
  silos: 'C:/data/reality-capture/examples/drone-silos/splat-mobile.sog',
  pontdugard: 'C:/data/reality-capture/examples2/ign-pont-du-gard/mobile.copc.laz',
}
const pick = (process.env.EXAMPLES ?? Object.keys(ALL).join(',')).split(',')
const cases = (process.env.CASES ?? 'noifc,ifc,map').split(',')
fs.mkdirSync(OUT, { recursive: true })
const results = []

async function dropFile(page, file) {
  // A real File from disk, handed to the viewer's global drop handler.
  await page.evaluate(() => {
    if (document.getElementById('qa-in')) return
    const i = document.createElement('input'); i.type = 'file'; i.id = 'qa-in'; i.style.display = 'none'; document.body.appendChild(i)
  })
  await page.setInputFiles('#qa-in', file)
  await page.evaluate(() => {
    const f = document.getElementById('qa-in').files[0]
    const dt = new DataTransfer(); dt.items.add(f)
    window.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, bubbles: true, cancelable: true }))
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
  })
}

async function openEmpty(page, file) {
  // No IFC: the landing's upload door opens an empty viewer; close it and drop the scan.
  await page.getByRole('button', { name: /open an ifc file/i }).first().click()
  await page.waitForTimeout(2000)
  await page.locator('[role="dialog"] button[aria-label]').first().click().catch(() => page.keyboard.press('Escape'))
  await page.waitForTimeout(1500)
  await dropFile(page, file)
}

async function run(browserType, label, viewport, mobile) {
  const browser = await browserType.launch({ headless: true, args: browserType === chromium ? ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] : [] })
  for (const c of cases) {
    for (const ex of pick) {
      const file = ALL[ex]
      if (!fs.existsSync(file)) { console.log('skip missing', file); continue }
      const ctx = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile && browserType !== webkit ? true : undefined, hasTouch: mobile })
      const page = await ctx.newPage()
      page.on('pageerror', (e) => console.log(label, 'pageerror:', e.message.slice(0, 200)))
      await page.route('**/__rc/**', (route) => {
        const f = decodeURIComponent(new URL(route.request().url()).pathname.replace('/__rc/', ''))
        route.fulfill({ body: fs.readFileSync(f), contentType: 'application/octet-stream' })
      })
      const q = c === 'noifc' ? '/?lang=en' : `/?model=${encodeURIComponent(MODEL)}&lang=en&validate=0${c === 'map' ? '&map=terrain' : ''}`
      await page.goto(BASE + q, { timeout: 240_000 })
      await page.waitForFunction(() => !!window.__layerQA, null, { timeout: 120_000 })
      if (c === 'map') {
        // The map asks for consent before loading tiles.
        const ok = page.locator('button:has-text("Enable map")')
        await ok.waitFor({ timeout: 60_000 }).then(() => ok.click()).catch(() => console.log(label, 'no map consent prompt'))
        await page.waitForTimeout(30_000)
      } else if (c !== 'noifc') await page.waitForTimeout(12_000)
      else await page.waitForTimeout(3000)
      if (c === 'noifc') await openEmpty(page, file)
      else await dropFile(page, file)
      const isSplat = file.endsWith('.sog')
      await page.waitForFunction((s) => s ? window.__layerQA.splats().length > 0 : window.__layerQA.clouds().some((x) => x.status === 'ready'), isSplat, { timeout: 300_000 }).catch(() => console.log(label, c, ex, 'load timeout'))
      await page.waitForTimeout(isSplat ? 6000 : c === 'map' ? 20_000 : 9000)
      const tag = `${label}-${c}-${ex}`
      if (c === 'map') {
        // The consent prompt may come up only once there is something to place on the map.
        const ok = page.locator('button:has-text("Enable map")')
        if (await ok.count()) { await ok.first().click(); await page.waitForTimeout(45_000) }
        await page.screenshot({ path: path.join(OUT, `${tag}-before-fit.png`) }).catch(() => {})
        await page.waitForTimeout(5000)
      }
      const measure = await page.evaluate(() => window.__layerQA.measure())
      const fit = await page.evaluate(() => window.__terrainFitLog ?? [])
      results.push({ tag, measure, fit })
      console.log(tag, JSON.stringify({ measure, fit }))
      await page.screenshot({ path: path.join(OUT, `${tag}-placed.png`) }).catch((e) => console.log('shot failed', e.message.slice(0, 80)))
      if (c === 'map') {
        const undo = page.getByRole('button', { name: /^undo$/i })
        if (await undo.count()) {
          await undo.first().click()
          await page.waitForTimeout(3000)
          const undone = await page.evaluate(() => window.__layerQA.measure())
          console.log(tag, 'after undo (= before fit)', JSON.stringify(undone))
          results.push({ tag: tag + '-undo', measure: undone })
          await page.screenshot({ path: path.join(OUT, `${tag}-before-fit-undone.png`) }).catch(() => {})
        }
      }
      // Open the layer panel from the scene tree (the "Edit" route opens it for clouds; splat row name for splats).
      const opened = await page.evaluate((s) => {
        const id = s ? window.__layerQA.splats()[0]?.id : window.__layerQA.clouds()[0]?.id
        if (!id) return false
        window.dispatchEvent(new CustomEvent('qa:open-layer', { detail: { kind: s ? 'splat' : 'cloud', id } }))
        return true
      }, isSplat)
      if (opened && (c === 'ifc' || c === 'noifc')) {
        const panel = page.locator('[data-testid="layer-inspector"]').first()
        await panel.waitFor({ timeout: 15_000 }).catch(() => console.log(tag, 'panel not shown'))
        if (await panel.count()) {
          const slider = panel.locator('input[type="range"]').first()
          await slider.fill('0.5').catch(() => {})
          if (c === 'ifc') await panel.locator('[data-testid="layer-beside"]').click().catch(() => {})
          await page.waitForTimeout(1500)
          await page.screenshot({ path: path.join(OUT, `${tag}-panel.png`) }).catch((e) => console.log('shot failed', e.message.slice(0, 80)))
          await panel.locator('[data-testid="layer-frame"]').click().catch(() => {})
          await page.waitForTimeout(2500)
          await page.screenshot({ path: path.join(OUT, `${tag}-framed.png`) }).catch((e) => console.log('shot failed', e.message.slice(0, 80)))
          if (isSplat) {
            const sw = panel.locator('[role="switch"]').nth(1)
            await sw.click().catch(() => {})
            await page.waitForTimeout(1500)
            await page.screenshot({ path: path.join(OUT, `${tag}-crop.png`) }).catch((e) => console.log('shot failed', e.message.slice(0, 80)))
          }
          // Replace file with itself: placement must survive.
          const before = await page.evaluate((s) => s ? window.__layerQA.splats()[0] : window.__layerQA.clouds()[0], isSplat)
          await panel.locator('[data-testid="layer-replace-input"]').setInputFiles(file).catch((e) => console.log('replace', e.message))
          await page.waitForTimeout(isSplat ? 12_000 : 20_000)
          const after = await page.evaluate((s) => s ? window.__layerQA.splats() : window.__layerQA.clouds(), isSplat)
          console.log(tag, 'replace before', JSON.stringify(before), 'after', JSON.stringify(after))
          results.push({ tag: tag + '-replace', before, after })
          await page.screenshot({ path: path.join(OUT, `${tag}-replaced.png`) }).catch((e) => console.log('shot failed', e.message.slice(0, 80)))
        }
      }
      await ctx.close()
    }
  }
  await browser.close()
}

if (process.env.ONLY !== 'mobile') await run(chromium, 'desktop', { width: 1440, height: 900 }, false)
if (process.env.ONLY !== 'desktop') await run(webkit, 'mobile', { width: 390, height: 844 }, true)
fs.writeFileSync(path.join(OUT, `results-${process.env.ONLY ?? 'all'}-${process.env.CASES ?? 'all'}.json`), JSON.stringify(results, null, 2))
