// ─── IFC → .frag, for the hp-server runner ────────────────────────────────────
//
// Same importer settings as scripts/frags/build-demo-frags.ts and the browser
// worker: the extra classes of src/lib/ifc-importer-classes.ts, far models moved
// to the origin, and a second pass when web-ifc silently drops far geometry.
// The container ships only this folder, so the two helpers are copied here.
// Keep EXTRA_IMPORTER_CLASSES in step with src/lib/ifc-importer-classes.ts.
//
// Run as a child process (index.mjs does it, so an OOM kills only the child):
//   node --max-old-space-size=640 convert.mjs <in.ifc> <out.frag>
// Prints one JSON line {ok, inBytes, outBytes, ms} on success.

import { writeFile, open, rm, stat } from 'node:fs/promises'
import { openSync, readSync, closeSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { installFastShells, shareOpening } from './engine.mjs'

const require = createRequire(import.meta.url)

/** Keep in step with src/lib/ifc-importer-classes.ts (CONVERTER_REVISION 2). */
export const EXTRA_IMPORTER_CLASSES = {
  IFCWINDOWSTYLE: 1299126871, IFCDOORSTYLE: 526551008, IFCTYPEOBJECT: 1628702193, IFCTYPEPRODUCT: 2347495698,
  IFCPROPERTYENUMERATEDVALUE: 4166981789, IFCPROPERTYENUMERATION: 3710013099, IFCPROPERTYLISTVALUE: 2752243245,
  IFCPROPERTYBOUNDEDVALUE: 871118103, IFCPROPERTYTABLEVALUE: 110355661, IFCCOMPLEXPROPERTY: 2542286263,
  IFCDERIVEDUNITELEMENT: 1045800335, IFCCONVERSIONBASEDUNIT: 2889183280,
  IFCWINDOWLININGPROPERTIES: 336235671, IFCWINDOWPANELPROPERTIES: 512836454,
  IFCDOORLININGPROPERTIES: 2963535650, IFCDOORPANELPROPERTIES: 1714330368,
  IFCPERMEABLECOVERINGPROPERTIES: 3566463478,
}

// ── Header check ──────────────────────────────────────────────────────────────
const SCHEMA_RE = /FILE_SCHEMA\s*\(\s*\(\s*'\s*(IFC2X3|IFC4X3[A-Z0-9_]*|IFC4[A-Z0-9_]*)\s*'/i

/** {ok:true, schema} or {ok:false, errorKind:'not_ifc'|'bad_schema'} from the first bytes of a file. */
export function checkIfcHeader(head) {
  let text = typeof head === 'string' ? head : Buffer.from(head).toString('latin1')
  text = text.replace(/^﻿|^\xEF\xBB\xBF/, '').trimStart()
  if (!text.startsWith('ISO-10303-21;')) return { ok: false, errorKind: 'not_ifc' }
  const m = SCHEMA_RE.exec(text)
  if (!m) return { ok: false, errorKind: 'bad_schema' }
  return { ok: true, schema: m[1].toUpperCase() }
}

export async function checkIfcFile(path, bytes = 65536) {
  const fh = await open(path, 'r')
  try {
    const buf = Buffer.alloc(bytes)
    const { bytesRead } = await fh.read(buf, 0, bytes, 0)
    return checkIfcHeader(buf.subarray(0, bytesRead))
  } finally { await fh.close() }
}

// ── Far coordinates (port of src/lib/ifc-far-coordinates.ts) ─────────────────
const P = Array.from('IFCCARTESIANPOINT', (c) => c.charCodeAt(0))
const LENGTHUNIT = Array.from('.LENGTHUNIT.', (c) => c.charCodeAt(0))
const SI_PREFIX = { KILO: 1e3, HECTO: 1e2, DECA: 1e1, DECI: 1e-1, CENTI: 1e-2, MILLI: 1e-3, MICRO: 1e-6 }
const NAMED_UNIT = { FOOT: 0.3048, FEET: 0.3048, 'US SURVEY FOOT': 1200 / 3937, INCH: 0.0254, YARD: 0.9144, MILE: 1609.344 }
const isNum = (b) => (b >= 0x30 && b <= 0x39) || b === 0x2e || b === 0x2b || b === 0x2d || b === 0x45 || b === 0x65

/** Metres per file unit, or null when `bytes` declares none. */
export function lengthUnitScale(bytes) {
  const n = bytes.length
  for (let i = 0; i < n; i++) {
    if (bytes[i] !== LENGTHUNIT[0]) continue
    let k = 1
    while (k < LENGTHUNIT.length && bytes[i + k] === LENGTHUNIT[k]) k++
    if (k < LENGTHUNIT.length) continue
    let a = i; while (a > 0 && bytes[a - 1] !== 0x3b && i - a < 256) a--
    let b = i; while (b < n && bytes[b] !== 0x3b && b - i < 256) b++
    const line = Buffer.from(bytes.subarray(a, b)).toString('latin1').toUpperCase()
    if (line.includes('IFCSIUNIT')) {
      const m = /\.LENGTHUNIT\.\s*,\s*(?:\.([A-Z]+)\.|\$)\s*,\s*\.METRE\./.exec(line)
      if (!m) continue
      return m[1] ? (SI_PREFIX[m[1]] ?? 1) : 1
    }
    if (line.includes('IFCCONVERSIONBASEDUNIT')) {
      const m = /'([^']+)'/.exec(line)
      const s = m ? NAMED_UNIT[m[1].trim()] : undefined
      if (s) return s
    }
  }
  return null
}

export function hasFarCoordinates(bytes, thresholdM = 1e5, unitScale = lengthUnitScale(bytes)) {
  const threshold = thresholdM / (unitScale ?? 1)
  const n = bytes.length
  let i = 0
  while (i < n) {
    if (bytes[i] !== P[0]) { i++; continue }
    let k = 1
    while (k < P.length && i + k < n && bytes[i + k] === P[k]) k++
    if (k < P.length) { i++; continue }
    let j = i + P.length
    while (j < n && bytes[j] !== 0x3b && bytes[j] !== 0x27) {
      const b = bytes[j]
      if ((b >= 0x30 && b <= 0x39) || b === 0x2d || b === 0x2b || b === 0x2e) {
        let end = j, intPart = 0, inInt = true, hasExp = false
        while (end < n && end - j < 32 && isNum(bytes[end])) {
          const c = bytes[end]
          if (c === 0x45 || c === 0x65) hasExp = true
          else if (c === 0x2e) inInt = false
          else if (inInt && c >= 0x30 && c <= 0x39) intPart = intPart * 10 + (c - 0x30)
          end++
        }
        if (hasExp) {
          const v = Number(Buffer.from(bytes.subarray(j, end)).toString('latin1'))
          if (Number.isFinite(v) && Math.abs(v) >= threshold) return true
        } else if (intPart >= threshold) return true
        j = end
      } else j++
    }
    i = j
  }
  return false
}

// ── Reading in pieces (port of src/lib/ifc-chunks.ts) ────────────────────────
// web-ifc pulls the file through a callback, so a 500 MB IFC is never held whole.
const SCAN_CHUNK = 16 * 1024 * 1024
const MAX_CARRY = 48 * 1024 * 1024

/** {size, read(offset, size), close()} over a file on disk. */
export function fileReader(path, size) {
  const fd = openSync(path, 'r')
  return {
    size,
    read(offset, want) {
      const n = Math.max(0, Math.min(want, size - offset))
      const out = new Uint8Array(n)
      let got = 0
      while (got < n) {
        const r = readSync(fd, out, got, n - got, offset + got)
        if (r === 0) break
        got += r
      }
      return got === n ? out : out.subarray(0, got)
    },
    close() { closeSync(fd) },
  }
}

/** Visits the file cut at statement ends; stops when `visit` returns true. */
function scan(reader, chunk, visit) {
  let carry = new Uint8Array(0)
  for (let offset = 0; offset < reader.size;) {
    const next = reader.read(offset, chunk)
    if (next.length === 0) return
    offset += next.length
    let bytes = next
    if (carry.length > 0) {
      bytes = new Uint8Array(carry.length + next.length)
      bytes.set(carry)
      bytes.set(next, carry.length)
    }
    let cut = bytes.length
    if (offset < reader.size) {
      const last = bytes.lastIndexOf(0x3b)
      if (last >= 0) cut = last + 1
      else if (bytes.length < MAX_CARRY) cut = 0
    }
    if (cut > 0 && visit(bytes.subarray(0, cut))) return
    carry = bytes.slice(cut)
  }
}

export function hasFarCoordinatesInChunks(reader, thresholdM = 1e5, chunk = SCAN_CHUNK) {
  let scale = null
  scan(reader, chunk, (b) => (scale = lengthUnitScale(b)) !== null)
  let far = false
  scan(reader, chunk, (b) => (far = hasFarCoordinates(b, thresholdM, scale)))
  return far
}

// ── Conversion ────────────────────────────────────────────────────────────────
const SKIPPED_FAR_RE = /meters away from the origin and will be skipped/

function wasmDir() {
  return dirname(require.resolve('web-ifc')) + '/'
}

async function convertOnce(reader, toOrigin) {
  const { IfcImporter, GeomsFbUtils } = await import('@thatopen/fragments')
  const { IfcAPI } = await import('web-ifc')
  installFastShells(GeomsFbUtils)
  const importer = new IfcImporter()
  for (const code of Object.values(EXTRA_IMPORTER_CLASSES)) importer.classes.abstract.add(code)
  importer.webIfcSettings = { ...importer.webIfcSettings, COORDINATE_TO_ORIGIN: toOrigin }
  importer.wasm = { path: wasmDir(), absolute: true }
  let skipped = 0
  const warn = console.warn, log = console.log
  const watch = (orig) => (...args) => {
    if (typeof args[0] === 'string' && SKIPPED_FAR_RE.test(args[0])) { skipped++; return }
    // stdout carries the result line; the importer's chatter goes to stderr.
    console.error(...args); void orig
  }
  const readCallback = (offset, size) => reader.read(offset, size)
  const endSharing = shareOpening(IfcAPI, readCallback)
  console.warn = watch(warn); console.log = watch(log)
  try {
    return { binary: await importer.process({ raw: true, readFromCallback: true, readCallback }), skipped }
  } finally { endSharing(); console.warn = warn; console.log = log }
}

/** IFC (as a reader) → .frag bytes, exactly as the browser converts them. */
export async function convertReader(reader) {
  const far = hasFarCoordinatesInChunks(reader)
  const first = await convertOnce(reader, far)
  const binary = !far && first.skipped > 0 ? (await convertOnce(reader, true)).binary : first.binary
  // Node's own zlib: the importer compresses in JavaScript, far slower.
  return deflateSync(binary)
}

/** dropInput: delete the IFC once converted, before the result is written. */
export async function convertFile(inPath, outPath, { dropInput = false } = {}) {
  const t0 = Date.now()
  const head = await checkIfcFile(inPath)
  if (!head.ok) return head
  const inBytes = (await stat(inPath)).size
  const reader = fileReader(inPath, inBytes)
  let frag
  try { frag = await convertReader(reader) } finally { reader.close() }
  if (dropInput) await rm(inPath, { force: true })
  await writeFile(outPath, frag)
  return { ok: true, schema: head.schema, inBytes, outBytes: frag.length, ms: Date.now() - t0 }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])
if (isMain) {
  const [inPath, outPath] = process.argv.slice(2)
  convertFile(inPath, outPath, { dropInput: process.env.CONVERT_DROP_INPUT === '1' }).then((r) => {
    process.stdout.write(JSON.stringify(r) + '\n')
    process.exit(r.ok ? 0 : 3)
  }, (e) => {
    const msg = String(e?.message ?? e)
    process.stdout.write(JSON.stringify({ ok: false, errorKind: /memory|allocation/i.test(msg) ? 'oom' : 'convert_error', message: msg.slice(0, 200) }) + '\n')
    process.exit(4)
  })
}
