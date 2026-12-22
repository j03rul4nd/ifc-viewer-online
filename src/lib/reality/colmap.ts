// ─── COLMAP sparse model: text + binary readers (and writers for tests) ──────
// Format reference: https://colmap.github.io/format.html
// PURE: strings / ArrayBuffers in, plain records out.

import type { CameraIntrinsics, ColmapImage, ColmapModel, ColmapPoint } from './types'

/**
 * COLMAP camera models: id → [name, number of params]. Ids follow
 * `CameraModelId` in colmap/src/colmap/sensor/models/base.h (COLMAP 4.x).
 */
export const CAMERA_MODELS: ReadonlyArray<readonly [string, number]> = [
  ['SIMPLE_PINHOLE', 3], ['PINHOLE', 4], ['SIMPLE_RADIAL', 4], ['RADIAL', 5],
  ['OPENCV', 8], ['OPENCV_FISHEYE', 8], ['FULL_OPENCV', 12], ['FOV', 5],
  ['SIMPLE_RADIAL_FISHEYE', 4], ['RADIAL_FISHEYE', 5], ['THIN_PRISM_FISHEYE', 12],
  ['RAD_TAN_THIN_PRISM_FISHEYE', 16], ['SIMPLE_DIVISION', 4], ['DIVISION', 5],
  ['SIMPLE_FISHEYE', 3], ['FISHEYE', 4], ['EUCM', 6], ['EQUIRECTANGULAR', 2],
  ['SKEWED_PINHOLE', 5],
]

const TWO_FOCALS = new Set([
  'PINHOLE', 'OPENCV', 'OPENCV_FISHEYE', 'FULL_OPENCV', 'FOV', 'THIN_PRISM_FISHEYE',
  'RAD_TAN_THIN_PRISM_FISHEYE', 'DIVISION', 'FISHEYE', 'EUCM', 'SKEWED_PINHOLE',
])

export function makeIntrinsics(id: number, model: string, width: number, height: number, params: number[]): CameraIntrinsics {
  // Spherical model: params are (w, h) metadata, not a focal length.
  if (model === 'EQUIRECTANGULAR') {
    const f = width / (2 * Math.PI)
    return { id, model, width, height, fx: f, fy: f, cx: width / 2, cy: height / 2, params }
  }
  const two = TWO_FOCALS.has(model)
  const fx = params[0] ?? Math.max(width, height)
  const fy = two ? (params[1] ?? fx) : fx
  const cx = two ? (params[2] ?? width / 2) : (params[1] ?? width / 2)
  const cy = two ? (params[3] ?? height / 2) : (params[2] ?? height / 2)
  return { id, model, width, height, fx, fy, cx, cy, params }
}

// ── Text ──────────────────────────────────────────────────────────────────────

function dataLines(text: string): string[] {
  return text.split(/\r?\n/).filter((l) => !l.startsWith('#'))
}

export function parseCamerasText(text: string): CameraIntrinsics[] {
  const out: CameraIntrinsics[] = []
  for (const line of dataLines(text)) {
    const p = line.trim().split(/\s+/)
    if (p.length < 5) continue
    out.push(makeIntrinsics(Number(p[0]), p[1], Number(p[2]), Number(p[3]), p.slice(4).map(Number)))
  }
  return out
}

/**
 * images.txt holds TWO lines per image; the second (2D points) may be empty,
 * so empty lines are significant and only comment lines are dropped.
 */
export function parseImagesText(text: string): ColmapImage[] {
  const lines = dataLines(text)
  while (lines.length > 0 && lines[lines.length - 1].trim() === '' && lines.length % 2 === 1) lines.pop()
  const out: ColmapImage[] = []
  for (let i = 0; i < lines.length; i += 2) {
    const p = lines[i].trim().split(/\s+/)
    if (p.length < 10) continue
    out.push({
      id: Number(p[0]),
      qvec: [Number(p[1]), Number(p[2]), Number(p[3]), Number(p[4])],
      tvec: [Number(p[5]), Number(p[6]), Number(p[7])],
      cameraId: Number(p[8]),
      name: p.slice(9).join(' '),
    })
  }
  return out
}

export function parsePointsText(text: string): ColmapPoint[] {
  const out: ColmapPoint[] = []
  for (const line of dataLines(text)) {
    const p = line.trim().split(/\s+/)
    if (p.length < 8) continue
    out.push({
      id: Number(p[0]),
      xyz: [Number(p[1]), Number(p[2]), Number(p[3])],
      rgb: [Number(p[4]), Number(p[5]), Number(p[6])],
      error: Number(p[7]),
    })
  }
  return out
}

export function writeColmapText(m: ColmapModel): { cameras: string; images: string; points: string } {
  return {
    cameras: '# Camera list\n' + m.cameras.map((c) => `${c.id} ${c.model} ${c.width} ${c.height} ${c.params.join(' ')}`).join('\n') + '\n',
    images: '# Image list\n' + m.images.map((im) => `${im.id} ${im.qvec.join(' ')} ${im.tvec.join(' ')} ${im.cameraId} ${im.name}\n`).join('\n') + '\n',
    points: '# 3D point list\n' + m.points.map((p) => `${p.id} ${p.xyz.join(' ')} ${p.rgb.join(' ')} ${p.error}`).join('\n') + '\n',
  }
}

// ── Binary (little endian) ────────────────────────────────────────────────────

class Reader {
  private o = 0
  private readonly v: DataView
  constructor(buf: ArrayBuffer) { this.v = new DataView(buf) }
  get offset(): number { return this.o }
  get remaining(): number { return this.v.byteLength - this.o }
  need(n: number): void { if (this.o + n > this.v.byteLength) throw new Error('COLMAP binary file is truncated') }
  u8(): number { this.need(1); return this.v.getUint8(this.o++) }
  i32(): number { this.need(4); const x = this.v.getInt32(this.o, true); this.o += 4; return x }
  u64(): number { this.need(8); const lo = this.v.getUint32(this.o, true); const hi = this.v.getUint32(this.o + 4, true); this.o += 8; return hi * 0x100000000 + lo }
  f64(): number { this.need(8); const x = this.v.getFloat64(this.o, true); this.o += 8; return x }
  skip(n: number): void { this.need(n); this.o += n }
  cstr(): string {
    const bytes: number[] = []
    for (;;) { const b = this.u8(); if (b === 0) break; bytes.push(b) }
    return new TextDecoder().decode(new Uint8Array(bytes))
  }
}

export function parseCamerasBinary(buf: ArrayBuffer): CameraIntrinsics[] {
  const r = new Reader(buf)
  const n = r.u64()
  const out: CameraIntrinsics[] = []
  for (let i = 0; i < n; i++) {
    const id = r.i32()
    const modelId = r.i32()
    const width = r.u64()
    const height = r.u64()
    const model = CAMERA_MODELS[modelId]
    if (!model) throw new Error(`Unknown COLMAP camera model id ${modelId} (supported 0–${CAMERA_MODELS.length - 1})`)
    const params: number[] = []
    for (let k = 0; k < model[1]; k++) params.push(r.f64())
    out.push(makeIntrinsics(id, model[0], width, height, params))
  }
  return out
}

export function parseImagesBinary(buf: ArrayBuffer): ColmapImage[] {
  const r = new Reader(buf)
  const n = r.u64()
  const out: ColmapImage[] = []
  for (let i = 0; i < n; i++) {
    const id = r.i32()
    const qvec: [number, number, number, number] = [r.f64(), r.f64(), r.f64(), r.f64()]
    const tvec: [number, number, number] = [r.f64(), r.f64(), r.f64()]
    const cameraId = r.i32()
    const name = r.cstr()
    const n2d = r.u64()
    r.skip(n2d * 24)
    out.push({ id, qvec, tvec, cameraId, name })
  }
  return out
}

export function parsePointsBinary(buf: ArrayBuffer): ColmapPoint[] {
  const r = new Reader(buf)
  const n = r.u64()
  const out: ColmapPoint[] = []
  for (let i = 0; i < n; i++) {
    const id = r.u64()
    const xyz: [number, number, number] = [r.f64(), r.f64(), r.f64()]
    const rgb: [number, number, number] = [r.u8(), r.u8(), r.u8()]
    const error = r.f64()
    const track = r.u64()
    r.skip(track * 8)
    out.push({ id, xyz, rgb, error })
  }
  return out
}

class Writer {
  private bytes: number[] = []
  private readonly tmp = new DataView(new ArrayBuffer(8))
  private push(n: number): void { for (let i = 0; i < n; i++) this.bytes.push(this.tmp.getUint8(i)) }
  u8(x: number): void { this.bytes.push(x & 0xff) }
  i32(x: number): void { this.tmp.setInt32(0, x, true); this.push(4) }
  u64(x: number): void { this.tmp.setUint32(0, x % 0x100000000, true); this.tmp.setUint32(4, Math.floor(x / 0x100000000), true); this.push(8) }
  f64(x: number): void { this.tmp.setFloat64(0, x, true); this.push(8) }
  cstr(s: string): void { for (const b of new TextEncoder().encode(s)) this.bytes.push(b); this.bytes.push(0) }
  buffer(): ArrayBuffer { return new Uint8Array(this.bytes).buffer }
}

export function writeColmapBinary(m: ColmapModel): { cameras: ArrayBuffer; images: ArrayBuffer; points: ArrayBuffer } {
  const c = new Writer()
  c.u64(m.cameras.length)
  for (const cam of m.cameras) {
    c.i32(cam.id); c.i32(CAMERA_MODELS.findIndex(([n]) => n === cam.model)); c.u64(cam.width); c.u64(cam.height)
    for (const p of cam.params) c.f64(p)
  }
  const im = new Writer()
  im.u64(m.images.length)
  for (const img of m.images) {
    im.i32(img.id); img.qvec.forEach((x) => im.f64(x)); img.tvec.forEach((x) => im.f64(x)); im.i32(img.cameraId); im.cstr(img.name)
    im.u64(1); im.f64(1); im.f64(2); im.u64(0) // one 2D observation, exercises the skip
  }
  const pt = new Writer()
  pt.u64(m.points.length)
  for (const p of m.points) {
    pt.u64(p.id); p.xyz.forEach((x) => pt.f64(x)); p.rgb.forEach((x) => pt.u8(x)); pt.f64(p.error)
    pt.u64(2); pt.i32(1); pt.i32(0); pt.i32(2); pt.i32(5)
  }
  return { cameras: c.buffer(), images: im.buffer(), points: pt.buffer() }
}
