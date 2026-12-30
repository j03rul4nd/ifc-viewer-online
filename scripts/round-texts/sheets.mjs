// Contact sheets of the pictures of ./run --shots, to be looked at by a person.
//   node scripts/round-texts/sheets.mjs --out <folder of run> --by width|lang [--only round*] [--lang es] [--width 320] [--mode plain] [--per 12] [--w 320]
// `width`: a screen in all its widths. `lang`: a screen at one width in all its languages.

import { mkdirSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { launch } from './stage.mjs'

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1] }
const out = arg('out', join(tmpdir(), 'round-texts')), by = arg('by', 'width'), per = Number(arg('per', 10)), wide = Number(arg('w', 320)), tall = Number(arg('h', 900)), only = arg('only', '*'), mode = arg('mode', 'plain')
const fits = (id) => only.split(',').some((x) => (x.endsWith('*') ? id.startsWith(x.slice(0, -1)) : id === x))
const all = readdirSync(join(out, 'shots')).filter((f) => f.endsWith('.jpg')).map((f) => { const [screen, lang, width, m] = f.slice(0, -4).split('__'); return { f, screen, lang, width: Number(width), mode: m } })
  .filter((x) => fits(x.screen) && x.mode === mode && (by === 'lang' ? x.width === Number(arg('width', 320)) : (arg('lang', 'es')).split(',').includes(x.lang)) && (!arg('widths') || arg('widths').split(',').map(Number).includes(x.width)))
  .sort((a, b) => a.screen.localeCompare(b.screen) || a.lang.localeCompare(b.lang) || a.width - b.width)
mkdirSync(join(out, 'sheets'), { recursive: true })
const browser = await launch(), page = await browser.newPage(), name = arg('name', `${only.replace(/\W+/g, '_')}-${by}-${mode}`)
await page.goto('file:///')
for (let i = 0, n = 1; i < all.length; i += per, n++) {
  const { writeFileSync } = await import('node:fs'), html = join(out, 'sheets', 'sheet.html')
  writeFileSync(html, `<!doctype html><meta charset=utf-8><style>body{margin:8px;background:#777;display:flex;flex-wrap:wrap;gap:10px;font:bold 14px sans-serif;color:#fff;align-items:flex-start}figure{margin:0}img{display:block;max-height:${tall}px;max-width:${wide}px}</style>${all.slice(i, i + per).map((x) => `<figure><figcaption>${x.screen} ${x.lang} ${x.width}</figcaption><img src="../shots/${x.f}"></figure>`).join('')}`)
  await page.setViewportSize({ width: Number(arg('sheet', 1700)), height: 400 }); await page.goto(`file://${html}`)
  const path = join(out, 'sheets', `${name}-${String(n).padStart(2, '0')}.jpg`)
  await page.screenshot({ path, type: 'jpeg', quality: 80, fullPage: true }); console.log(path)
}
await browser.close()
