// Draws the HEIC photos that the browser cannot. The reader (libheif, LGPL-3.0)
// is not in this file nor in any of ours: it is brought from its own folder the
// first time, and nobody who does not need it downloads it.

import { decodeHeif, type Heif, type Pixels } from '../lib/photos/heif-decode'
import type { Asked, Told } from '../lib/photos/heic'

const post = (m: Told): void => (self as unknown as { postMessage(m: unknown): void }).postMessage(m)

/** Its file is for a <script>, for Node or for `define`. As a module only the last one gives it to us, and it stays as its authors made it. */
async function bring(base: string): Promise<Heif> {
  const w = self as unknown as { define?: unknown }
  let make: ((o: { wasmBinary: ArrayBuffer }) => Heif) | null = null
  const wasm = fetch(`${base}libheif.wasm`).then(async (r) => { const b = await r.arrayBuffer(); if (!r.ok || new Uint32Array(b.slice(0, 4))[0] !== 0x6d736100) throw new Error('not there'); return b })
  wasm.catch(() => undefined)
  w.define = Object.assign((_: unknown, f: () => typeof make) => { make = f() }, { amd: true })
  try { await import(/* @vite-ignore */ `${base}libheif.js`) } finally { delete w.define }
  if (!make) throw new Error('not there')
  return (make as (o: { wasmBinary: ArrayBuffer }) => Heif)({ wasmBinary: await wasm })
}
let reader: Promise<Heif> | null = null

async function jpeg(from: Pixels | OffscreenCanvas, px: number, quality: number): Promise<{ canvas: OffscreenCanvas; blob: Blob }> {
  const k = Math.min(1, px / Math.max(from.width, from.height)), canvas = new OffscreenCanvas(Math.max(1, Math.round(from.width * k)), Math.max(1, Math.round(from.height * k)))
  const x = canvas.getContext('2d', { willReadFrequently: true }); if (!x) throw new Error('no canvas')
  if ('data' in from) x.putImageData(new ImageData(from.data, from.width, from.height), 0, 0); else { x.imageSmoothingQuality = 'medium'; x.drawImage(from, 0, 0, canvas.width, canvas.height) }
  return { canvas, blob: await canvas.convertToBlob({ type: 'image/jpeg', quality }) }
}

self.onmessage = async (e: MessageEvent<Asked>) => {
  const { n, file, base, sizes, small } = e.data
  let m: Heif
  try { m = await (reader ??= bring(base)) } catch { reader = null; post({ n, no: 'reader' }); return }
  try {
    let last = 0
    // The biggest one is drawn as it comes out; the others are made from it.
    const p = decodeHeif(m, new Uint8Array(await file.arrayBuffer()), sizes[0].px, { small, step: (part) => { if (part - last >= 0.12) { last = part; post({ n, part }) } } })
    if (!p) { post({ n, no: 'none' }); return }
    const out: Blob[] = []; let from: Pixels | OffscreenCanvas = p
    for (const s of sizes) { const x = await jpeg(from, s.px, s.quality); out.push(x.blob); from = x.canvas }
    post({ n, out, full: p.full })
  } catch (err) {
    // It ended in the middle of itself: what it has in memory is not to be trusted any more.
    if (err instanceof WebAssembly.RuntimeError || /abort|memory/i.test(String(err))) reader = null
    post({ n, no: 'damaged' })
  }
}
