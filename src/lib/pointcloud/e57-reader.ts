// ─── e57-reader ───────────────────────────────────────────────────────────────
// ASTM E2807 (E57), the exchange format terrestrial laser scanners export to.
//
// A file is a 48-byte header, binary sections, and an XML section that describes
// them. Each entry of `data3D` is one scan: a prototype naming its fields, a
// CompressedVector section holding them bit-packed, and a pose that puts the
// scanner where it stood. All the scans come out as ONE cloud, each point
// carried through its scan's pose in float64 — so a project in map coordinates
// keeps its millimetres until the chunker has subtracted the origin.
//
// ── What the format settles
// Lengths are metres and angles radians by the standard, and scanner software
// writes Z up, so both are 'declared' here, unlike PLY or PCD.
//
// ── Damaged files
// Every page read is checked against its CRC-32C and a mismatch stops the load
// with 'e57Checksum', as the reference library does by default. Skipping the bad
// page is not an option: values run on from packet to packet, so one lost byte
// turns the rest of the scan into plausible-looking noise. Fewer records than
// the XML promises is likewise an error, never a silently shorter cloud.
//
// images2D (photos taken from the tripod) are not points and are ignored.
// Loaded on demand by pc-format: nobody pays for this until they open an .e57.

import { E57Column, physicalToLogical, stripPages, CHECKSUM_BYTES } from './e57-codec'
import { describeE57, parseXml, type E57Document, type E57Field, type E57Limits, type E57Scan } from './e57-xml'
import { applyWkt, type LasCrsInfo } from './las-reader'
import { mulberry32 } from './pc-chunker'
import {
  asciiAt, readSlice, Bounds, STREAM_SLICE_BYTES,
  type PointReader, type PointConsumer, type ReadOptions, type ReaderHeader,
} from './pc-reader'
import type { PointCloudFormat } from './pc-types'

const FILE_HEADER_BYTES = 48
const SECTION_HEADER_BYTES = 32
/** A packet's length is a uint16 plus one. */
const MAX_PACKET_BYTES = 65_536
/** The XML of a 1000-scan project is a few MB. Past this it is not a description. */
const MAX_XML_BYTES = 128 * 1024 * 1024

/** Enough for two or more whole packets of each scan. */
const SAMPLE_SCAN_BYTES = 256 * 1024
const SAMPLE_RECORDS = 20_000
/** Scans sampled for colour and intensity ranges; spread over the project. */
const MAX_SAMPLED_SCANS = 48
/** Longest range believed when a scan declares no bounds at all, metres. */
const PLAUSIBLE_RANGE_M = 1000

/** Copies kept of a scan whose every point is the same one. */
const MAX_REPEATS = 1000

const PACKET_INDEX = 0
const PACKET_DATA = 1
const PACKET_IGNORED = 2

interface FileInfo {
  pageSize: number
  logicalLength: number
}

/** The columns of one scan that matter to the viewer, and how to read them. */
interface Columns {
  spherical: boolean
  /** x y z, or range azimuth elevation. */
  a: E57Column; b: E57Column; c: E57Column
  invalid: E57Column | null
  red: E57Column | null; green: E57Column | null; blue: E57Column | null
  colorInvalid: E57Column | null
  intensity: E57Column | null
  intensityInvalid: E57Column | null
  classification: E57Column | null
  /** Per prototype field: the column its bytestream feeds, or null to skip it. */
  byField: Array<E57Column | null>
  all: E57Column[]
}

/** value → byte: (v − min) × scale. */
interface ByteMap { min: number; scale: number }

interface ScanRanges { color: ByteMap; intensity: ByteMap }

export class E57Reader implements PointReader {
  readonly format: PointCloudFormat = 'e57'
  thinned = false

  private info: FileInfo = { pageSize: 1024, logicalLength: 0 }
  private scans: E57Scan[] = []
  private ranges: ScanRanges[] = []
  private hasColor = false
  private hasIntensity = false

  constructor(private readonly file: File) {}

  // ── Opening ────────────────────────────────────────────────────────────────

  async open(): Promise<ReaderHeader> {
    const doc = await this.readDocument()
    const filled = doc.scans.filter((s) => s.recordCount > 0)
    if (filled.length === 0) throw new Error('e57NoPoints')
    this.scans = filled.filter(hasCoordinates)
    if (this.scans.length === 0) throw new Error('e57NoXyz')

    const bounds = await this.sampleScans()

    const crs: LasCrsInfo = { epsg: null, unitScale: 1, unitDeclared: false }
    applyWkt(doc.coordinateMetadata, crs)
    // Some writers put the bare code there instead of the WKT the standard asks for.
    const bare = /^\s*(?:urn:ogc:def:crs:)?EPSG:+(\d{4,6})\s*$/i.exec(doc.coordinateMetadata)
    const epsg = crs.epsg ?? (bare ? Number(bare[1]) : null)

    return {
      frame: bounds.toFrame({
        // Metres whatever unit the CRS text mentions: E57 fixes it.
        unitScale: 1,
        unitSource: 'declared',
        epsgCode: epsg !== null ? `EPSG:${epsg}` : null,
        upAxis: 'z',
        upAxisSource: 'declared',
      }),
      attributes: {
        color: this.hasColor,
        intensity: this.hasIntensity,
        classification: this.scans.some((s) => !!fieldNamed(s, 'classification')),
        confidence: false,
      },
      declaredCount: this.scans.reduce((n, s) => n + s.recordCount, 0),
      fileDate: doc.creationDate,
      boundsEstimated: true,
    }
  }

  private async readDocument(): Promise<E57Document> {
    const head = await readSlice(this.file, 0, FILE_HEADER_BYTES)
    if (head.byteLength < 8) throw new Error('e57Truncated')
    const view = new DataView(head)
    if (asciiAt(view, 0, 8) !== 'ASTM-E57') throw new Error('notE57')
    if (head.byteLength < FILE_HEADER_BYTES) throw new Error('e57Truncated')
    if (view.getUint32(8, true) !== 1) throw new Error('e57Unsupported')

    const physicalLength = Number(view.getBigUint64(16, true))
    const xmlOffset = Number(view.getBigUint64(24, true))
    const xmlLength = Number(view.getBigUint64(32, true))
    const pageSize = Number(view.getBigUint64(40, true))
    if (pageSize < 64 || pageSize > 1024 * 1024 || pageSize % 4 !== 0) throw new Error('e57Malformed')
    // The XML sits at the end, so a download cut short has lost it. Say that
    // rather than reporting bad XML.
    if (this.file.size < physicalLength) throw new Error('e57Truncated')
    if (xmlLength <= 0 || xmlLength > MAX_XML_BYTES) throw new Error('e57Malformed')

    this.info = {
      pageSize,
      logicalLength: Math.floor(this.file.size / pageSize) * (pageSize - CHECKSUM_BYTES),
    }
    const from = physicalToLogical(xmlOffset, pageSize)
    const xml = await this.readLogical(from, from + xmlLength)
    return describeE57(parseXml(new TextDecoder('utf-8').decode(xml)))
  }

  /** Read logical bytes [from, to), checking every page they live on. */
  private async readLogical(from: number, to: number): Promise<Uint8Array> {
    const { pageSize, logicalLength } = this.info
    if (to > logicalLength) throw new Error('e57Truncated')
    const payload = pageSize - CHECKSUM_BYTES
    const firstPage = Math.floor(from / payload)
    const lastPage = Math.ceil(to / payload)
    const bytes = new Uint8Array(await readSlice(this.file, firstPage * pageSize, lastPage * pageSize))
    if (bytes.length < (lastPage - firstPage) * pageSize) throw new Error('e57Truncated')
    stripPages(bytes, pageSize)
    const start = from - firstPage * payload
    return bytes.subarray(start, start + (to - from))
  }

  // ── Walking one scan ───────────────────────────────────────────────────────

  /**
   * Decode a scan's packets and hand over batches of whole records: `emit` gets
   * how many are ready at every column's head and returns false to stop.
   */
  private async walk(
    scan: E57Scan, columns: Columns, sliceBytes: number,
    emit: (count: number) => boolean, beforeSlice: () => boolean,
  ): Promise<void> {
    let left = scan.recordCount

    /** True when the scan is finished, or the caller has had enough. */
    const drain = (): boolean => {
      let n = left
      for (const c of columns.all) if (c.available < n) n = c.available
      if (n <= 0) return false
      const more = emit(n)
      for (const c of columns.all) if (c.constant === null) c.head += n
      left -= n
      return !more || left === 0
    }

    // Every field constant: one point repeated, and no stream to bound the count
    // except the file's own claim.
    if (columns.all.every((c) => c.constant !== null)) { emit(Math.min(left, MAX_REPEATS)); return }

    const start = physicalToLogical(scan.fileOffset, this.info.pageSize)
    const head = await this.readLogical(start, start + SECTION_HEADER_BYTES)
    const headView = new DataView(head.buffer, head.byteOffset, head.byteLength)
    if (head[0] !== 1) throw new Error('e57Malformed')
    const sectionLength = Number(headView.getBigUint64(8, true))
    const end = Math.min(this.info.logicalLength, sectionLength > SECTION_HEADER_BYTES ? start + sectionLength : Infinity)

    let cursor = physicalToLogical(Number(headView.getBigUint64(16, true)), this.info.pageSize)
    if (cursor < start) throw new Error('e57Malformed')

    while (cursor < end) {
      if (!beforeSlice()) return
      const block = await this.readLogical(cursor, Math.min(end, cursor + Math.max(sliceBytes, MAX_PACKET_BYTES)))
      let p = 0
      // Whole packets only; one cut by the slice is read again with the next.
      while (p + 4 <= block.length) {
        const length = (block[p + 2] | (block[p + 3] << 8)) + 1
        if (length < 4 || length % 4 !== 0) throw new Error('e57Malformed')
        if (p + length > block.length) break
        const type = block[p]
        if (type === PACKET_DATA) {
          feedPacket(block, p, length, columns)
          if (drain()) return
        } else if (type !== PACKET_INDEX && type !== PACKET_IGNORED) {
          throw new Error('e57Malformed')
        }
        p += length
      }
      if (p === 0) break
      cursor += p
    }
    throw new Error('e57Truncated')
  }

  // ── Sampling ───────────────────────────────────────────────────────────────

  /**
   * Read the start of the scans to settle what the XML may leave open: which
   * frame the declared bounds are in, and which range colour and intensity
   * really use.
   */
  private async sampleScans(): Promise<Bounds> {
    const total = new Bounds()
    const every = Math.max(1, Math.ceil(this.scans.length / MAX_SAMPLED_SCANS))
    let maxColor = 0
    let maxIntensity = 0
    const observed: Array<{ color: number; intensity: number } | null> = []

    for (let s = 0; s < this.scans.length; s++) {
      const scan = this.scans[s]
      if (s % every !== 0 && scan.cartesianBounds) {
        observed.push(null)
        addBox(total, scan, scan.cartesianBounds, true)
        continue
      }
      const columns = columnsFor(scan)
      const local = new Bounds()
      const world = new Bounds()
      let seen = 0, color = 0, intensity = 0, reach = 0
      const place = new Placer(scan)

      await this.walk(scan, columns, SAMPLE_SCAN_BYTES, (n) => {
        const take = Math.min(n, SAMPLE_RECORDS - seen)
        for (let i = 0; i < take; i++) {
          if (columns.invalid && at(columns.invalid, i) !== 0) continue
          if (!place.read(columns, i)) continue
          local.add(place.lx, place.ly, place.lz)
          world.add(place.x, place.y, place.z)
          reach = Math.max(reach, Math.hypot(place.lx, place.ly))
          if (columns.red && columns.green && columns.blue && !(columns.colorInvalid && at(columns.colorInvalid, i) !== 0)) {
            color = Math.max(color, at(columns.red, i), at(columns.green, i), at(columns.blue, i))
          }
          if (columns.intensity && !(columns.intensityInvalid && at(columns.intensityInvalid, i) !== 0)) {
            intensity = Math.max(intensity, at(columns.intensity, i))
          }
        }
        seen += take
        return seen < SAMPLE_RECORDS
      }, () => true)

      observed.push({ color, intensity })
      maxColor = Math.max(maxColor, color)
      maxIntensity = Math.max(maxIntensity, intensity)
      addScanBounds(total, scan, local, world, reach, seen >= scan.recordCount)
    }

    // Present but black, or present but zero, is a channel not worth offering:
    // same rule as LAS.
    this.hasColor = maxColor > 0
    this.hasIntensity = maxIntensity > 0
    this.ranges = this.scans.map((scan, i) => ({
      color: colorMap(scan, observed[i]?.color ?? maxColor),
      intensity: intensityMap(scan, observed[i]?.intensity ?? maxIntensity),
    }))
    return total
  }

  // ── Streaming read ─────────────────────────────────────────────────────────

  async read(consumer: PointConsumer, opts: ReadOptions): Promise<number> {
    if (this.scans.length === 0) throw new Error('notOpened')
    const declared = this.scans.reduce((n, s) => n + s.recordCount, 0)
    const limit = Math.min(declared, opts.maxPoints)
    this.thinned = declared > limit
    const keep = this.thinned ? new Thinner(declared, limit) : null
    let emitted = 0
    let slots = 0
    let stopped = false

    for (let s = 0; s < this.scans.length && emitted < limit && !stopped; s++) {
      const scan = this.scans[s]
      const columns = columnsFor(scan)
      const place = new Placer(scan)
      const { color, intensity } = this.ranges[s]
      const { invalid, red, green, blue, colorInvalid, intensity: strength, intensityInvalid, classification } = columns

      await this.walk(scan, columns, STREAM_SLICE_BYTES, (n) => {
        for (let i = 0; i < n; i++) {
          if (keep && !keep.next()) continue
          // 0 is a measured point; 1 and 2 are a ray with no usable return.
          if (invalid && at(invalid, i) !== 0) continue
          if (!place.read(columns, i)) continue
          let r = 0, g = 0, b = 0
          if (this.hasColor) {
            if (red && green && blue && !(colorInvalid && at(colorInvalid, i) !== 0)) {
              r = toByte(at(red, i), color); g = toByte(at(green, i), color); b = toByte(at(blue, i), color)
            } else {
              // A point, or a whole scan, the camera never saw: grey, not black.
              r = g = b = 128
            }
          }
          const it = strength && !(intensityInvalid && at(intensityInvalid, i) !== 0) ? toByte(at(strength, i), intensity) : 0
          const cls = classification ? Math.min(255, Math.max(0, at(classification, i) | 0)) : 0
          consumer.push(place.x, place.y, place.z, r, g, b, it, cls, 255)
          if (++emitted >= limit) return false
        }
        slots += n
        return true
      }, () => {
        opts.onProgress(slots / declared)
        stopped = opts.shouldStop()
        return !stopped
      })
    }
    if (!stopped) opts.onProgress(1)
    return emitted
  }
}

/**
 * Picks `limit` of `total` records spread over the whole file, for one that is
 * over the point budget. Stopping at the limit would drop entire scans, and with
 * them whole rooms. One record is drawn at random from each equal stretch rather
 * than every k-th: a scan is stored sweep by sweep, and a fixed step beats
 * against the sweep length and leaves stripes. Seeded, so a file always thins
 * the same way.
 */
class Thinner {
  private readonly rand = mulberry32(0xe57)
  private readonly step: number
  private at = 0
  private picked = 0
  private target: number

  constructor(total: number, limit: number) {
    this.step = limit > 0 ? total / limit : Infinity
    this.target = Math.floor(this.rand() * this.step)
  }

  /** Whether to keep the next record. */
  next(): boolean {
    if (this.at++ !== this.target) return false
    this.picked++
    this.target = Math.max(this.at, Math.floor((this.picked + this.rand()) * this.step))
    return true
  }
}

// ── Fields ─────────────────────────────────────────────────────────────────────

/** A field by name. Extensions prefix theirs (`las:classification`), so that one matches on the local part. */
function fieldNamed(scan: E57Scan, name: string): E57Field | undefined {
  return scan.fields.find((f) => f.name === name)
    ?? (name === 'classification' ? scan.fields.find((f) => f.name.endsWith(':classification')) : undefined)
}

const CARTESIAN = ['cartesianX', 'cartesianY', 'cartesianZ'] as const
const SPHERICAL = ['sphericalRange', 'sphericalAzimuth', 'sphericalElevation'] as const

function hasCoordinates(scan: E57Scan): boolean {
  return CARTESIAN.every((n) => fieldNamed(scan, n)) || SPHERICAL.every((n) => fieldNamed(scan, n))
}

function columnsFor(scan: E57Scan): Columns {
  const byField: Array<E57Column | null> = scan.fields.map(() => null)
  const all: E57Column[] = []
  const column = (name: string): E57Column | null => {
    const field = fieldNamed(scan, name)
    if (!field || field.kind === 'string') return null
    const made = new E57Column(field, scan.recordCount)
    byField[scan.fields.indexOf(field)] = made
    all.push(made)
    return made
  }
  const spherical = !CARTESIAN.every((n) => fieldNamed(scan, n))
  const [a, b, c] = (spherical ? SPHERICAL : CARTESIAN).map(column)
  if (!a || !b || !c) throw new Error('e57NoXyz')
  return {
    spherical, a, b, c,
    invalid: column(spherical ? 'sphericalInvalidState' : 'cartesianInvalidState'),
    red: column('colorRed'), green: column('colorGreen'), blue: column('colorBlue'),
    colorInvalid: column('isColorInvalid'),
    intensity: column('intensity'),
    intensityInvalid: column('isIntensityInvalid'),
    classification: column('classification'),
    byField, all,
  }
}

/** Value `i` records past the column's read position. */
function at(c: E57Column, i: number): number {
  return c.constant === null ? c.values[c.head + i] : c.constant
}

/** Split one data packet into its bytestreams. */
function feedPacket(block: Uint8Array, p: number, length: number, columns: Columns): void {
  if (length < 6) throw new Error('e57Malformed')
  const streams = block[p + 4] | (block[p + 5] << 8)
  let data = p + 6 + streams * 2
  if (streams !== columns.byField.length || data > p + length) throw new Error('e57Malformed')
  for (let s = 0; s < streams; s++) {
    const size = block[p + 6 + s * 2] | (block[p + 7 + s * 2] << 8)
    if (data + size > p + length) throw new Error('e57Malformed')
    columns.byField[s]?.feed(block, data, size)
    data += size
  }
}

// ── Positions ──────────────────────────────────────────────────────────────────

/** Row-major rotation matrix of a unit quaternion. */
function matrixOf([w, x, y, z]: E57Scan['rotation']): number[] {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
    2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y),
  ]
}

/** Turns a record into a position. One per scan, reused for every point. */
class Placer {
  /** In the scan's own frame. */
  lx = 0; ly = 0; lz = 0
  /** In the file's frame, after the pose. */
  x = 0; y = 0; z = 0
  private readonly m: number[]
  private readonly t: E57Scan['translation']

  constructor(scan: E57Scan) {
    this.m = matrixOf(scan.rotation)
    this.t = scan.translation
  }

  /** Load record `i`. False when it is not a position. */
  read(columns: Columns, i: number): boolean {
    let a = at(columns.a, i), b = at(columns.b, i), c = at(columns.c, i)
    if (columns.spherical) {
      const range = a, azimuth = b, elevation = c
      const flat = range * Math.cos(elevation)
      a = flat * Math.cos(azimuth)
      b = flat * Math.sin(azimuth)
      c = range * Math.sin(elevation)
    }
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) return false
    const m = this.m
    this.lx = a; this.ly = b; this.lz = c
    this.x = m[0] * a + m[1] * b + m[2] * c + this.t[0]
    this.y = m[3] * a + m[4] * b + m[5] * c + this.t[1]
    this.z = m[6] * a + m[7] * b + m[8] * c + this.t[2]
    return true
  }
}

type Box = NonNullable<E57Scan['cartesianBounds']>

function addBox(total: Bounds, scan: E57Scan, box: Box, applyPose: boolean): void {
  const m = matrixOf(scan.rotation), t = scan.translation
  for (let corner = 0; corner < 8; corner++) {
    const a = box[corner & 1 ? 3 : 0], b = box[corner & 2 ? 4 : 1], c = box[corner & 4 ? 5 : 2]
    if (!applyPose) { total.add(a, b, c); continue }
    total.add(
      m[0] * a + m[1] * b + m[2] * c + t[0],
      m[3] * a + m[4] * b + m[5] * c + t[1],
      m[6] * a + m[7] * b + m[8] * c + t[2],
    )
  }
}

function boxHolds(box: Box, sample: Bounds): boolean {
  const slack = 0.01 + 0.01 * Math.max(box[3] - box[0], box[4] - box[1], box[5] - box[2])
  return sample.minX >= box[0] - slack && sample.minY >= box[1] - slack && sample.minZ >= box[2] - slack
    && sample.maxX <= box[3] + slack && sample.maxY <= box[4] + slack && sample.maxZ <= box[5] + slack
}

/**
 * Grow `total` by one scan. The box only has to be good enough to choose an
 * origin and a chunk size — the exact one is measured while reading — but a wild
 * one breaks both, so a declared box is believed only if the sample is in it.
 */
function addScanBounds(
  total: Bounds, scan: E57Scan, local: Bounds, world: Bounds, reach: number, complete: boolean,
): void {
  if (!complete) {
    const box = scan.cartesianBounds
    // The standard says bounds are in the scan's frame; some exporters write
    // them after the pose.
    if (box && (local.isEmpty || boxHolds(box, local))) { addBox(total, scan, box, true); return }
    if (box && boxHolds(box, world)) { addBox(total, scan, box, false); return }
    // Undeclared. The first packets are a few vertical sweeps in ONE direction;
    // the scanner turns all the way round, so mirror their reach about it.
    if (reach > 0 && reach <= PLAUSIBLE_RANGE_M) {
      addBox(total, scan, [-reach, -reach, local.minZ, reach, reach, local.maxZ], true)
      return
    }
  }
  if (world.isEmpty) return
  total.add(world.minX, world.minY, world.minZ)
  total.add(world.maxX, world.maxY, world.maxZ)
}

// ── Colour and intensity ranges ────────────────────────────────────────────────

const BYTE_RANGE: ByteMap = { min: 0, scale: 1 }

function toByte(v: number, map: ByteMap): number {
  const b = (v - map.min) * map.scale + 0.5
  return b >= 255 ? 255 : b > 0 ? b | 0 : 0
}

function mapFor(limits: E57Limits | null, observedMax: number): ByteMap {
  // 8-bit values inside a 16-bit declaration, as common here as it is in LAS.
  if (limits && limits.min >= 0 && limits.max > 255 && observedMax > 1 && observedMax <= 255) return BYTE_RANGE
  if (limits) return { min: limits.min, scale: 255 / (limits.max - limits.min) }
  if (observedMax <= 1) return { min: 0, scale: 255 }
  return observedMax <= 255 ? BYTE_RANGE : { min: 0, scale: 255 / observedMax }
}

function declaredRange(field: E57Field | undefined): E57Limits | null {
  return field?.range && field.range[1] > field.range[0] ? { min: field.range[0], max: field.range[1] } : null
}

/**
 * One range for the three channels. Limits are meant to be what the sensor CAN
 * produce, but some exporters write what each channel happened to contain, and
 * stretching the three separately would tint the scan.
 */
function colorMap(scan: E57Scan, observedMax: number): ByteMap {
  const fields = ['colorRed', 'colorGreen', 'colorBlue'].map((n) => fieldNamed(scan, n))
  const { red, green, blue } = scan.colorLimits
  const limits = [red, green, blue].map((l, i) => l ?? declaredRange(fields[i])).filter((l): l is E57Limits => l !== null)
  if (limits.length === 0) return mapFor(null, observedMax)
  const joint = { min: Math.min(...limits.map((l) => l.min)), max: Math.max(...limits.map((l) => l.max)) }
  const integers = fields.every((f) => f?.kind === 'integer')
  if (integers && joint.min >= 0 && joint.max > 1 && joint.max <= 255) return BYTE_RANGE
  return mapFor(joint, observedMax)
}

function intensityMap(scan: E57Scan, observedMax: number): ByteMap {
  return mapFor(scan.intensityLimits ?? declaredRange(fieldNamed(scan, 'intensity')), observedMax)
}
