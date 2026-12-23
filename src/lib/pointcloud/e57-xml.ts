// ─── e57-xml ──────────────────────────────────────────────────────────────────
// The XML section of an E57 file: a tiny parser, and the typed description of
// the scans it lists.
//
// Why a parser of our own: readers run in a Web Worker, and DOMParser does not
// exist there. What E57 needs is small — elements, attributes, text, CDATA —
// and leaving the rest out is a feature: a DOCTYPE is refused, so an entity
// bomb in a downloaded file has nothing to expand.
//
// Pure: no I/O. The bytes come from e57-reader.

export interface XmlNode {
  name: string
  attributes: Record<string, string>
  children: XmlNode[]
  text: string
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }

function decodeEntities(s: string): string {
  if (!s.includes('&')) return s
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, body: string) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
    }
    return ENTITIES[body] ?? whole
  })
}

/** Parse a document and return its root element. Throws 'e57Xml' on anything malformed. */
export function parseXml(source: string): XmlNode {
  const fail = (): never => { throw new Error('e57Xml') }
  const top: XmlNode = { name: '', attributes: {}, children: [], text: '' }
  // An explicit stack: nesting depth comes from the file, so it must not be ours.
  const stack: XmlNode[] = [top]
  let at = 0

  const skipTo = (marker: string, from: number): number => {
    const end = source.indexOf(marker, from)
    return end < 0 ? fail() : end + marker.length
  }

  while (at < source.length) {
    const open = source.indexOf('<', at)
    if (open < 0) break
    const parent = stack[stack.length - 1]
    if (open > at) parent.text += decodeEntities(source.slice(at, open))

    if (source.startsWith('<?', open)) { at = skipTo('?>', open); continue }
    if (source.startsWith('<!--', open)) { at = skipTo('-->', open); continue }
    if (source.startsWith('<![CDATA[', open)) {
      at = skipTo(']]>', open)
      parent.text += source.slice(open + 9, at - 3)
      continue
    }
    if (source.startsWith('<!', open)) fail()

    if (source[open + 1] === '/') {
      at = skipTo('>', open)
      const name = source.slice(open + 2, at - 1).trim()
      if (stack.length < 2 || parent.name !== name) fail()
      stack.pop()
      continue
    }

    // The end of the tag is the first '>' outside quotes.
    let end = open + 1
    let quote = ''
    for (; end < source.length; end++) {
      const c = source[end]
      if (quote) { if (c === quote) quote = '' }
      else if (c === '"' || c === "'") quote = c
      else if (c === '>') break
    }
    if (end >= source.length) fail()
    const selfClosing = source[end - 1] === '/'
    const body = source.slice(open + 1, selfClosing ? end - 1 : end)
    const name = /^[^\s/>]+/.exec(body)?.[0] ?? fail()
    const node: XmlNode = { name, attributes: {}, children: [], text: '' }
    for (const m of body.slice(name.length).matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      node.attributes[m[1]] = decodeEntities(m[2] ?? m[3] ?? '')
    }
    parent.children.push(node)
    if (!selfClosing) stack.push(node)
    at = end + 1
  }

  if (stack.length !== 1 || top.children.length !== 1) fail()
  return top.children[0]
}

// ── Typed view of the scans ────────────────────────────────────────────────────

export type E57FieldKind = 'integer' | 'scaled' | 'float32' | 'float64' | 'string'

/** One element of a CompressedVector prototype — one bytestream in every data packet. */
export interface E57Field {
  name: string
  kind: E57FieldKind
  /** Raw integer range (integer / scaled). Exact: it can exceed 2^53. */
  min: bigint
  max: bigint
  scale: number
  offset: number
  /** Declared range in VALUE units, or null when the file leaves it open. */
  range: [number, number] | null
}

export interface E57Limits { min: number; max: number }

export interface E57Scan {
  name: string
  recordCount: number
  /** Physical file offset of the CompressedVector section header. */
  fileOffset: number
  fields: E57Field[]
  /** Unit quaternion, w x y z. */
  rotation: [number, number, number, number]
  translation: [number, number, number]
  /** minX minY minZ maxX maxY maxZ as declared, or null. */
  cartesianBounds: [number, number, number, number, number, number] | null
  colorLimits: { red: E57Limits | null; green: E57Limits | null; blue: E57Limits | null }
  intensityLimits: E57Limits | null
}

export interface E57Document {
  scans: E57Scan[]
  /** CRS text (WKT by the standard), '' when absent. */
  coordinateMetadata: string
  /** Creation date as YYYY-MM-DD, or null. */
  creationDate: string | null
}

const INT64_MIN = -(2n ** 63n)
const INT64_MAX = 2n ** 63n - 1n

function child(node: XmlNode | undefined, name: string): XmlNode | undefined {
  return node?.children.find((c) => c.name === name)
}

function bigAttr(node: XmlNode, name: string, fallback: bigint): bigint {
  const raw = node.attributes[name]?.trim()
  if (!raw) return fallback
  if (!/^[+-]?\d+$/.test(raw)) throw new Error('e57Xml')
  return BigInt(raw.replace(/^\+/, ''))
}

function numAttr(node: XmlNode, name: string, fallback: number): number {
  const raw = node.attributes[name]?.trim()
  if (!raw) return fallback
  const v = Number(raw)
  if (!Number.isFinite(v)) throw new Error('e57Xml')
  return v
}

/** The value of a scalar element, whichever numeric type it was written as. */
function numberOf(node: XmlNode | undefined): number | null {
  if (!node) return null
  const type = node.attributes.type
  if (type !== 'Integer' && type !== 'ScaledInteger' && type !== 'Float') return null
  // An empty element is zero in E57 — writers do leave zeros out.
  const raw = Number(node.text.trim() || '0')
  if (!Number.isFinite(raw)) return null
  return type === 'ScaledInteger' ? raw * numAttr(node, 'scale', 1) + numAttr(node, 'offset', 0) : raw
}

function limitsOf(node: XmlNode | undefined, base: string): E57Limits | null {
  const min = numberOf(child(node, `${base}Minimum`))
  const max = numberOf(child(node, `${base}Maximum`))
  return min !== null && max !== null && max > min ? { min, max } : null
}

function fieldOf(node: XmlNode): E57Field {
  const base = { name: node.name, min: 0n, max: 0n, scale: 1, offset: 0, range: null }
  switch (node.attributes.type) {
    case 'Integer':
    case 'ScaledInteger': {
      const min = bigAttr(node, 'minimum', INT64_MIN)
      const max = bigAttr(node, 'maximum', INT64_MAX)
      if (max < min) throw new Error('e57Xml')
      const scaled = node.attributes.type === 'ScaledInteger'
      const scale = scaled ? numAttr(node, 'scale', 1) : 1
      const offset = scaled ? numAttr(node, 'offset', 0) : 0
      const open = !node.attributes.minimum || !node.attributes.maximum
      return {
        ...base, kind: scaled ? 'scaled' : 'integer', min, max, scale, offset,
        range: open ? null : [Number(min) * scale + offset, Number(max) * scale + offset],
      }
    }
    case 'Float': {
      const has = !!node.attributes.minimum && !!node.attributes.maximum
      const min = numAttr(node, 'minimum', 0), max = numAttr(node, 'maximum', 0)
      // ±FLT_MAX / ±DBL_MAX is a writer spelling out "no limit".
      return {
        ...base,
        kind: node.attributes.precision === 'single' ? 'float32' : 'float64',
        range: has && Math.abs(min) < 1e30 && Math.abs(max) < 1e30 ? [min, max] : null,
      }
    }
    case 'String': return { ...base, kind: 'string' }
    // A nested structure or vector inside a prototype would shift every
    // bytestream after it. No scanner export does it; guessing would misread.
    default: throw new Error('e57Unsupported')
  }
}

function scanOf(node: XmlNode): E57Scan | null {
  const points = child(node, 'points')
  if (!points || points.attributes.type !== 'CompressedVector') return null
  const recordCount = numAttr(points, 'recordCount', 0)
  const fileOffset = numAttr(points, 'fileOffset', 0)
  if (!Number.isSafeInteger(recordCount) || recordCount < 0) throw new Error('e57Xml')
  if (!Number.isSafeInteger(fileOffset) || fileOffset < 0) throw new Error('e57Xml')
  const prototype = child(points, 'prototype')
  if (!prototype) throw new Error('e57Xml')

  // bitPackCodec is the only codec the standard defines, and the default.
  for (const entry of child(points, 'codecs')?.children ?? []) {
    if (entry.children.some((c) => c.name !== 'inputs' && c.name !== 'bitPackCodec')) throw new Error('e57Unsupported')
  }

  const pose = child(node, 'pose')
  const q = child(pose, 'rotation'), t = child(pose, 'translation')
  let rotation: E57Scan['rotation'] = [1, 0, 0, 0]
  if (q) {
    const [w, x, y, z] = ['w', 'x', 'y', 'z'].map((k) => numberOf(child(q, k)) ?? 0)
    const len = Math.hypot(w, x, y, z)
    // An all-zero quaternion is an unset one, not a rotation.
    if (len > 1e-9) rotation = [w / len, x / len, y / len, z / len]
  }

  const b = child(node, 'cartesianBounds')
  const box = ['xMinimum', 'yMinimum', 'zMinimum', 'xMaximum', 'yMaximum', 'zMaximum'].map((k) => numberOf(child(b, k)))
  const boxOk = box.every((v) => v !== null && Math.abs(v) < 1e12)
    && box[3]! >= box[0]! && box[4]! >= box[1]! && box[5]! >= box[2]!
    && (box[3]! > box[0]! || box[4]! > box[1]! || box[5]! > box[2]!)

  const colour = child(node, 'colorLimits')
  return {
    name: child(node, 'name')?.text.trim() ?? '',
    recordCount, fileOffset,
    fields: prototype.children.map(fieldOf),
    rotation,
    translation: [numberOf(child(t, 'x')) ?? 0, numberOf(child(t, 'y')) ?? 0, numberOf(child(t, 'z')) ?? 0],
    cartesianBounds: boxOk ? box as E57Scan['cartesianBounds'] : null,
    colorLimits: {
      red: limitsOf(colour, 'colorRed'), green: limitsOf(colour, 'colorGreen'), blue: limitsOf(colour, 'colorBlue'),
    },
    intensityLimits: limitsOf(child(node, 'intensityLimits'), 'intensity'),
  }
}

/** E57 dates are GPS seconds: from 1980-01-06, without leap seconds (18 today). */
const GPS_EPOCH_MS = Date.UTC(1980, 0, 6)
const GPS_LEAP_SECONDS = 18

function dateOf(node: XmlNode | undefined): string | null {
  const seconds = numberOf(child(node, 'dateTimeValue'))
  if (!seconds || seconds <= 0) return null
  const ms = GPS_EPOCH_MS + (seconds - GPS_LEAP_SECONDS) * 1000
  if (ms > Date.now() + 366 * 86_400_000) return null
  return new Date(ms).toISOString().slice(0, 10)
}

export function describeE57(root: XmlNode): E57Document {
  if (root.name !== 'e57Root') throw new Error('e57Xml')
  const scans: E57Scan[] = []
  for (const node of child(root, 'data3D')?.children ?? []) {
    const scan = scanOf(node)
    if (scan) scans.push(scan)
  }
  return {
    scans,
    coordinateMetadata: child(root, 'coordinateMetadata')?.text.trim() ?? '',
    creationDate: dateOf(child(root, 'creationDateTime')),
  }
}
