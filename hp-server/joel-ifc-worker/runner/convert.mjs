// ─── IFC → .frag, for the hp-server runner ────────────────────────────────────
//
// Same importer settings as scripts/frags/build-demo-frags.ts and the browser
// worker: the extra classes of src/lib/ifc-importer-classes.ts, far models moved
// to the origin, and a second pass when web-ifc silently drops far geometry.
// The container ships only this folder, so the two helpers are copied here.
// Keep EXTRA_IMPORTER_CLASSES in step with src/lib/ifc-importer-classes.ts.
//
// Run as a child process (index.mjs does it, so an OOM kills only the child):
//   node --max-old-space-size=2000 convert.mjs <in.ifc> <out.frag>
// Prints one JSON line {ok, inBytes, outBytes, ms, peakRssMb} on success.

import { closeSync, fstatSync, openSync, readSync } from 'node:fs'
import { open, writeFile } from 'node:fs/promises'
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
// The file is read in chunks: an IFC of 600 MB never sits in memory. Same answers
// as the whole-file scan (far-scan.reference.mjs, checked in convert.test.mjs).
const POINT = 'IFCCARTESIANPOINT'
const LENGTHUNIT = '.LENGTHUNIT.'
const SI_PREFIX = { KILO: 1e3, HECTO: 1e2, DECA: 1e1, DECI: 1e-1, CENTI: 1e-2, MILLI: 1e-3, MICRO: 1e-6 }
const NAMED_UNIT = { FOOT: 0.3048, FEET: 0.3048, 'US SURVEY FOOT': 1200 / 3937, INCH: 0.0254, YARD: 0.9144, MILE: 1609.344 }
const isNum = (b) => (b >= 0x30 && b <= 0x39) || b === 0x2e || b === 0x2b || b === 0x2d || b === 0x45 || b === 0x65

const SCAN_CHUNK = 4 * 1024 * 1024
/** Characters of the unit's own line looked at on each side of .LENGTHUNIT. */
const UNIT_REACH = 256
/** Longest number read in one go; a point name or a number starting before the margin is always whole. */
const NUM_MAX = 32
const POINT_MARGIN = 64

/** Reads until `length` bytes are in or the file ends (readSync may return less). */
function readFully(fd, buf, at, length, position) {
  let got = 0
  while (got < length) {
    const n = readSync(fd, buf, at + got, length - got, position + got)
    if (n === 0) break
    got += n
  }
  return got
}

/**
 * Calls step(buf, n, from, limit) over the file. `buf[0..n)` is valid; the step
 * handles everything that STARTS in [from, limit) and returns where it stopped
 * (>= limit), or null to end the scan. `ahead` bytes after limit are always
 * present (except at the end of the file) and `behind` bytes before `from` are kept.
 */
function scanFile(fd, { chunk, ahead, behind = 0 }, step) {
  const buf = Buffer.allocUnsafe(behind + ahead + NUM_MAX + Math.max(1, chunk))
  let n = 0, from = 0, pos = 0
  for (;;) {
    const got = readFully(fd, buf, n, buf.length - n, pos)
    pos += got
    n += got
    const last = n < buf.length
    const limit = last ? n : n - ahead
    const next = step(buf, n, from, limit)
    if (next === null || last) return
    const keep = Math.max(0, next - behind)
    buf.copy(buf, 0, keep, n)
    n -= keep
    from = next - keep
  }
}

/** Metres per length unit of the file open at `fd` (1 when it does not say). */
export function lengthUnitScale(fd, chunk = SCAN_CHUNK) {
  let scale = 1
  scanFile(fd, { chunk, ahead: UNIT_REACH + LENGTHUNIT.length, behind: UNIT_REACH }, (buf, n, from, limit) => {
    const valid = buf.subarray(0, n)
    for (let i = valid.indexOf(LENGTHUNIT, from, 'latin1'); i >= 0 && i < limit; i = valid.indexOf(LENGTHUNIT, i + 1, 'latin1')) {
      let a = i; while (a > 0 && buf[a - 1] !== 0x3b && i - a < UNIT_REACH) a--
      let b = i; while (b < n && buf[b] !== 0x3b && b - i < UNIT_REACH) b++
      const line = buf.toString('latin1', a, b).toUpperCase()
      if (line.includes('IFCSIUNIT')) {
        const m = /\.LENGTHUNIT\.\s*,\s*(?:\.([A-Z]+)\.|\$)\s*,\s*\.METRE\./.exec(line)
        if (!m) continue
        scale = m[1] ? (SI_PREFIX[m[1]] ?? 1) : 1
        return null
      }
      if (line.includes('IFCCONVERSIONBASEDUNIT')) {
        const m = /'([^']+)'/.exec(line)
        const named = m ? NAMED_UNIT[m[1].trim()] : undefined
        if (named) { scale = named; return null }
      }
    }
    return limit
  })
  return scale
}

/** Whether any IFCCARTESIANPOINT* of the file open at `fd` is `thresholdM` metres or more from the origin. */
export function hasFarCoordinates(fd, { thresholdM = 1e5, chunk = SCAN_CHUNK } = {}) {
  const threshold = thresholdM / lengthUnitScale(fd, chunk)
  let far = false
  let inPoint = false // a point list can be longer than a chunk
  scanFile(fd, { chunk, ahead: POINT_MARGIN }, (buf, n, from, limit) => {
    const valid = buf.subarray(0, n)
    let j = from
    while (j < limit) {
      if (!inPoint) {
        const i = valid.indexOf(POINT, j, 'latin1')
        if (i < 0 || i >= limit) return limit
        j = i + POINT.length
        inPoint = true
        continue
      }
      const b = buf[j]
      if (b === 0x3b || b === 0x27) { inPoint = false; continue }
      if ((b >= 0x30 && b <= 0x39) || b === 0x2d || b === 0x2b || b === 0x2e) {
        let end = j, intPart = 0, inInt = true, hasExp = false
        while (end < n && end - j < NUM_MAX && isNum(buf[end])) {
          const c = buf[end]
          if (c === 0x45 || c === 0x65) hasExp = true
          else if (c === 0x2e) inInt = false
          else if (inInt && c >= 0x30 && c <= 0x39) intPart = intPart * 10 + (c - 0x30)
          end++
        }
        if (hasExp) {
          const v = Number(buf.toString('latin1', j, end))
          if (Number.isFinite(v) && Math.abs(v) >= threshold) far = true
        } else if (intPart >= threshold) far = true
        if (far) return null
        j = end
      } else j++
    }
    return j
  })
  return far
}

// ── Conversion ────────────────────────────────────────────────────────────────
const SKIPPED_FAR_RE = /meters away from the origin and will be skipped/

function wasmDir() {
  return dirname(require.resolve('web-ifc')) + '/'
}

/** web-ifc asks for 64 MB pieces and copies each one at once, so a single buffer is enough. */
function fileReader(fd) {
  let buf = Buffer.alloc(0)
  return (offset, size) => {
    if (buf.length < size) buf = Buffer.allocUnsafeSlow(size)
    return new Uint8Array(buf.buffer, buf.byteOffset, readFully(fd, buf, 0, size, offset))
  }
}

async function convertOnce(fd, toOrigin) {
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
  const readCallback = fileReader(fd)
  const endSharing = shareOpening(IfcAPI, readCallback)
  console.warn = watch(warn); console.log = watch(log)
  try {
    return { binary: await importer.process({ readFromCallback: true, readCallback }), skipped }
  } finally { endSharing(); console.warn = warn; console.log = log }
}

/** IFC file → .frag bytes, exactly as the browser converts them, reading the IFC from disk. */
async function convertFd(fd) {
  const far = hasFarCoordinates(fd)
  const first = await convertOnce(fd, far)
  if (far || first.skipped === 0) return first.binary
  first.binary = null // the second pass needs the room
  return (await convertOnce(fd, true)).binary
}

export async function convertFile(inPath, outPath) {
  const t0 = Date.now()
  const head = await checkIfcFile(inPath)
  if (!head.ok) return head
  const fd = openSync(inPath, 'r')
  try {
    const inBytes = fstatSync(fd).size
    const frag = await convertFd(fd)
    await writeFile(outPath, frag)
    const peakRssMb = Math.round(process.resourceUsage().maxRSS / 1024)
    return { ok: true, schema: head.schema, inBytes, outBytes: frag.length, ms: Date.now() - t0, peakRssMb }
  } finally { closeSync(fd) }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])
if (isMain) {
  const [inPath, outPath] = process.argv.slice(2)
  convertFile(inPath, outPath).then((r) => {
    process.stdout.write(JSON.stringify(r) + '\n')
    process.exit(r.ok ? 0 : 3)
  }, (e) => {
    const msg = String(e?.message ?? e)
    process.stdout.write(JSON.stringify({ ok: false, errorKind: /memory|allocation/i.test(msg) ? 'oom' : 'convert_error', message: msg.slice(0, 200) }) + '\n')
    process.exit(4)
  })
}
