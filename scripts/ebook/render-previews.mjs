// Sample-page previews for paid books (T-403): renders a few pages of the
// private PDF to PNG under public/ebook/<id>/ so the landing can show what the
// book looks like WITHOUT ever shipping the PDF itself.
//
//   node scripts/ebook/render-previews.mjs [pdf] [outDir] [pages...]
// Defaults: the ifc-export-fixes book, pages 3 (contents), 7 and 12.

import path from 'path'
import { readFileSync, writeFileSync, mkdirSync } from 'fs'
import { fileURLToPath } from 'url'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { createCanvas } from '@napi-rs/canvas'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const [pdfArg, outArg, ...pageArgs] = process.argv.slice(2)
const pdfPath = path.resolve(ROOT, pdfArg ?? 'private/ebook/ifc-export-fixes-handbook.pdf')
const outDir  = path.resolve(ROOT, outArg ?? 'public/ebook/ifc-export-fixes')
const pages   = pageArgs.length ? pageArgs.map(Number) : [3, 7, 12]
const WIDTH   = 900

const doc = await getDocument({ data: new Uint8Array(readFileSync(pdfPath)), isEvalSupported: false }).promise
mkdirSync(outDir, { recursive: true })
for (const [i, n] of pages.entries()) {
  const page  = await doc.getPage(n)
  const base  = page.getViewport({ scale: 1 })
  const view  = page.getViewport({ scale: WIDTH / base.width })
  const canvas = createCanvas(Math.round(view.width), Math.round(view.height))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: ctx, viewport: view }).promise
  const out = path.join(outDir, `sample-${i + 1}.png`)
  writeFileSync(out, canvas.toBuffer('image/png'))
  console.log(`[ebook-previews] p.${n} → ${path.relative(ROOT, out)}`)
}
