/**
 * STEP header parser for IFC files (T-453 F1). Pure: give it the text of the
 * first ~64 KB; only the HEADER section and the first IFCAPPLICATION are read.
 */
import type { OriginInput } from './origin'

export const HEADER_SCAN_BYTES = 64 * 1024

export interface IfcHeader {
  viewDefinition: string[]
  fileName?: string
  timeStamp?: string
  author: string[]
  organization: string[]
  preprocessorVersion?: string
  originatingSystem?: string
  authorization?: string
  schema: string[]
  application?: { fullName?: string; version?: string; identifier?: string }
}

/** Decodes STEP string escapes: \X2\hhhh..\X0\, \X4\..\X0\, \X\hh, \S\c, and ''. */
export function decodeStepString(s: string): string {
  return s
    .replace(/\\X2\\((?:[0-9A-Fa-f]{4})+)\\X0\\/g, (_, hex: string) =>
      String.fromCharCode(...(hex.match(/.{4}/g) ?? []).map((h) => parseInt(h, 16))))
    .replace(/\\X4\\((?:[0-9A-Fa-f]{8})+)\\X0\\/g, (_, hex: string) =>
      String.fromCodePoint(...(hex.match(/.{8}/g) ?? []).map((h) => parseInt(h, 16))))
    .replace(/\\X\\([0-9A-Fa-f]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\S\\(.)/g, (_, c: string) => String.fromCharCode(c.charCodeAt(0) + 128))
    .replace(/''/g, "'")
}

/** Top-level arguments of a STEP record body, e.g. "('a','b'),'c',$". */
function splitArgs(body: string): string[] {
  const out: string[] = []
  let depth = 0, inStr = false, cur = ''
  for (let i = 0; i < body.length; i++) {
    const c = body[i]
    if (inStr) {
      cur += c
      if (c === "'") {
        if (body[i + 1] === "'") { cur += "'"; i++ } else inStr = false
      }
      continue
    }
    if (c === "'") { inStr = true; cur += c; continue }
    if (c === '(') depth++
    if (c === ')') depth--
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue }
    cur += c
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

/** Quoted strings inside one argument, decoded; empty strings dropped. */
function strings(arg: string | undefined): string[] {
  if (!arg) return []
  const out: string[] = []
  const re = /'((?:[^']|'')*)'/g
  let m: RegExpExecArray | null
  while ((m = re.exec(arg))) {
    const v = decodeStepString(m[1]).trim()
    if (v) out.push(v)
  }
  return out
}
const str = (arg: string | undefined) => strings(arg)[0]

/** Body of the first record named `name` (balanced parens, strings respected). */
function recordBody(text: string, name: string): string | undefined {
  const re = new RegExp(`\\b${name}\\s*\\(`, 'i')
  const m = re.exec(text)
  if (!m) return undefined
  let depth = 1, inStr = false
  const start = m.index + m[0].length
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (inStr) { if (c === "'") { if (text[i + 1] === "'") i++; else inStr = false } continue }
    if (c === "'") inStr = true
    else if (c === '(') depth++
    else if (c === ')' && --depth === 0) return text.slice(start, i)
  }
  return undefined
}

export function parseIfcHeader(text: string): IfcHeader {
  const end = text.search(/\bENDSEC\s*;/i)
  const header = end >= 0 ? text.slice(0, end) : text

  const desc = splitArgs(recordBody(header, 'FILE_DESCRIPTION') ?? '')
  const name = splitArgs(recordBody(header, 'FILE_NAME') ?? '')
  const schema = splitArgs(recordBody(header, 'FILE_SCHEMA') ?? '')

  const result: IfcHeader = {
    viewDefinition: strings(desc[0]),
    fileName: str(name[0]),
    timeStamp: str(name[1]),
    author: strings(name[2]),
    organization: strings(name[3]),
    preprocessorVersion: str(name[4]),
    originatingSystem: str(name[5]),
    authorization: str(name[6]),
    schema: strings(schema[0]),
  }

  const appBody = recordBody(text, 'IFCAPPLICATION')
  if (appBody) {
    // IFCAPPLICATION(#dev, 'Version', 'ApplicationFullName', 'Identifier')
    const a = splitArgs(appBody)
    result.application = { version: str(a[1]), fullName: str(a[2]), identifier: str(a[3]) }
  }
  return result
}

/** Reads at most the first 64 KB of a buffer as latin-1 text (STEP is ASCII). */
export function headerTextFromBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, HEADER_SCAN_BYTES))
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x2000) text += String.fromCharCode(...bytes.subarray(i, i + 0x2000))
  return text
}

export function headerToOriginInput(h: IfcHeader): OriginInput {
  return {
    originatingSystem: h.originatingSystem,
    preprocessorVersion: h.preprocessorVersion,
    author: h.author.join(' '),
    organization: h.organization.join(' '),
    applicationName: h.application?.fullName,
    applicationVersion: h.application?.version,
    schema: h.schema[0],
  }
}

/** True when FILE_NAME names no originating system, preprocessor, author or organization. */
export function isHeaderEmpty(h: IfcHeader): boolean {
  return !h.originatingSystem && !h.preprocessorVersion && h.author.length === 0 && h.organization.length === 0
}

/**
 * Broken string encodings in the scanned text: \X2\ / \X4\ escapes that are
 * not well-formed hex runs closed by \X0\, plus UTF-8 read as latin-1
 * mojibake (e.g. "Ã©"). Only the header-sized text is scanned.
 */
export function countEncodingIssues(text: string): number {
  let bad = 0
  for (const m of text.matchAll(/\\X([24])\\([^\\']*)(\\X0\\)?/g)) {
    const width = m[1] === '2' ? 4 : 8
    if (!m[3] || m[2].length === 0 || m[2].length % width !== 0 || /[^0-9A-Fa-f]/.test(m[2])) bad++
  }
  bad += (text.match(/\u00C3[\u0080-\u00BF]|\u00C2[\u00A0-\u00BF]/g) ?? []).length
  return bad
}
