// Pictures of the trains by themselves, in seconds and without the map.
//   node scripts/geo/train-studio.mjs --plan shots.json --out dir --tag name [--mesh other-train-mesh.ts] [--rail other-rail-detail.ts]
// A plan is { "name": { "kind", "light", "cam", "look", "fov"?, "platform"? } }, metres
// from the middle of the first car, z up from the rails.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []))
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../..'), plan = JSON.parse(readFileSync(args.plan, 'utf8'))
const { outputFiles } = await build({
  entryPoints: [join(here, 'train-studio.ts')], bundle: true, write: false, format: 'iife', logLevel: 'error', nodePaths: [join(root, 'node_modules')],
  define: { OLD: String(!!args.mesh) },
  alias: { '#mesh': resolve(args.mesh ?? join(root, 'src/lib/trains/train-mesh.ts')), '#rail': resolve(args.rail ?? join(root, 'src/lib/geo/rail-detail.ts')) },
})
const browser = await chromium.launch({ headless: true, channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => console.log('page error', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1500)) })
  await page.setContent('<body style="margin:0"></body>'); await page.addScriptTag({ content: outputFiles[0].text })
  for (const [name, shot] of Object.entries(plan)) {
    if (args.only && !name.match(args.only)) continue
    const url = await page.evaluate((s) => window.shoot(s), shot), file = join(args.out, `${args.tag}-${name}.png`)
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'))
    console.log(name, JSON.stringify(await page.evaluate((s) => window.cost(s), shot)))
  }
} finally { await browser.close() }
