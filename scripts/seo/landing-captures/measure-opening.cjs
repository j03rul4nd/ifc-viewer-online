// ─── Home page: how long the five files of the «speed» table take to open ────
// One command, about ten minutes, with nothing else running on the machine:
//
//   node scripts/seo/landing-captures/measure-opening.cjs
//        [--runs 6] [--only cathedral,vienna] [--base https://www.ifcvieweronline.eu]
//
// Each run starts a new Chrome with an empty profile, opens the home, drops the
// file on it and waits for the loading card to go: that is when the model is
// whole. It prints every run, the median and the spread. The medians go in
// SPEED (src/components/landing/home-open.ts), with the date and the machine.
//
// The files are copies of the shipped models with another second in the header
// date. The originals have geometry prepared in advance (public/models-frag,
// matched by content), and a reader's own file does not.

const fs = require('fs')
const os = require('os')
const path = require('path')
const { chromium } = require('playwright-core')

const ROOT = path.resolve(__dirname, '../../..')
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback }
const BASE = `${arg('base', 'https://www.ifcvieweronline.eu').replace(/\/$/, '')}/`
const RUNS = Number(arg('runs', '6'))
const FILES = {
  cathedral: ['helsinki/helsinki-cathedral.ifc', 'helsinki-cathedral.ifc'],
  station: ['helsinki/helsinki-central-station.ifc', 'helsinki-central-station.ifc'],
  vienna: ['tuwien-vienna/vienna-apartment-building.ifc', 'vienna-apartment-building.ifc'],
  cras: ['cras/model.ifc', 'cras-labs.ifc'],
  shanghai: ['shanghai-tower/SHA-IVO-SHANGHAI-TOWER-A-0001.ifc', 'shanghai-tower.ifc'],
}
const ONLY = arg('only', Object.keys(FILES).join(',')).split(',')
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ifc-opening-'))

/** The same model, one digit of its header date changed: same length, another fingerprint. */
function copyOf(id) {
  const [from, name] = FILES[id]
  const bytes = fs.readFileSync(path.join(ROOT, 'public/models', from))
  const m = /FILE_NAME\s*\([^;]*?T\d\d:\d\d:\d(\d)/.exec(bytes.subarray(0, 4096).toString('latin1'))
  if (!m) throw new Error(`${from}: no date in the header`)
  bytes[m.index + m[0].length - 1] = 48 + ((Number(m[1]) + 5) % 10)
  const file = path.join(DIR, name); fs.writeFileSync(file, bytes)
  return file
}

async function run(file) {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] })
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en' })
    await ctx.addInitScript(() => { try { localStorage.setItem('ifc.analytics.optout', '1') } catch { /* private */ } })
    const page = await ctx.newPage()
    await page.goto(BASE, { waitUntil: 'load' }); await page.waitForSelector('#compare'); await page.waitForTimeout(6000)
    await page.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = '__f'; i.style.display = 'none'; document.body.append(i) })
    await page.setInputFiles('#__f', file)
    const ms = await page.evaluate(async () => {
      const dt = new DataTransfer(); dt.items.add(document.querySelector('#__f').files[0])
      const el = document.querySelector('.landing-scroll'), t0 = performance.now()
      for (const e of ['dragenter', 'dragover', 'drop']) el.dispatchEvent(new DragEvent(e, { bubbles: true, cancelable: true, dataTransfer: dt }))
      let card = false, gone = 0
      while (performance.now() - t0 < 180000) {
        const t = document.body.innerText
        if (/Elapsed \d/.test(t)) { card = true; gone = 0 } else if (card && !gone) gone = performance.now() - t0
        if (gone && /loaded — [\d.,]+ elements/.test(t)) return gone
        await new Promise((r) => setTimeout(r, 30))
      }
      return NaN
    })
    if (!Number.isFinite(ms)) throw new Error('the model did not finish opening in 180 s')
    return ms / 1000
  } finally { await browser.close() }
}

const median = (a) => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2 }

async function main() {
  const times = Object.fromEntries(ONLY.map((id) => [id, []]))
  const files = Object.fromEntries(ONLY.map((id) => [id, copyOf(id)]))
  try {
    // One file after another in each round, so a slow minute does not fall on one file only.
    for (let i = 1; i <= RUNS; i++) for (const id of ONLY) {
      try { const s = await run(files[id]); times[id].push(s); console.log(`run ${i}  ${FILES[id][1].padEnd(32)} ${s.toFixed(1)} s`) } catch (e) { console.log(`run ${i}  ${id} FAILED ${String(e).slice(0, 200)}`); process.exitCode = 1 }
    }
    console.log('\nfile                              median   fastest  slowest  runs')
    for (const id of ONLY) { const t = times[id]; if (t.length) console.log(`${FILES[id][1].padEnd(32)} ${[median(t), Math.min(...t), Math.max(...t)].map((x) => x.toFixed(1).padStart(8)).join(' ')} ${String(t.length).padStart(5)}`) }
  } finally { fs.rmSync(DIR, { recursive: true, force: true }) }
}
main()
