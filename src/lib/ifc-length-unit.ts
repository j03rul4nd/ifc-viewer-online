// Metres in one length unit of an IFC file, from its bytes and without opening
// the model.
//
// The unit of the file is the one its IfcUnitAssignment points to, and not the
// first one written: a file in feet writes the metre too, as the base of the
// foot, and usually before it.

const SI: Record<string, number> = { EXA: 1e18, PETA: 1e15, TERA: 1e12, GIGA: 1e9, MEGA: 1e6, KILO: 1e3, HECTO: 1e2, DECA: 10, DECI: 0.1, CENTI: 0.01, MILLI: 1e-3, MICRO: 1e-6, NANO: 1e-9 }
const NAMED: Record<string, number> = { FOOT: 0.3048, FEET: 0.3048, 'US SURVEY FOOT': 1200 / 3937, INCH: 0.0254, YARD: 0.9144, MILE: 1609.344 }
const codes = (s: string): number[] => Array.from(s, (c) => c.charCodeAt(0))
const LENGTH = codes('.LENGTHUNIT.'), ASSIGNMENT = codes('IFCUNITASSIGNMENT'), END = 59, HASH = 35, LONGEST = 4096

const at = (bytes: Uint8Array, i: number, word: readonly number[]): boolean => { for (let k = 0; k < word.length; k++) if (bytes[i + k] !== word[k]) return false; return true }
function statement(bytes: Uint8Array, i: number): string {
  let a = i, b = i
  while (a > 0 && bytes[a - 1] !== END && i - a < LONGEST) a--
  while (b < bytes.length && bytes[b] !== END && b - i < LONGEST) b++
  return String.fromCharCode(...bytes.subarray(a, b)).trim()
}
const idOf = (line: string): string => /^#(\d+)\s*=/.exec(line)?.[1] ?? ''
function byId(bytes: Uint8Array, id: string): string {
  const word = codes(`#${id}`)
  for (let i = 0; i < bytes.length; i++) if (bytes[i] === HASH && at(bytes, i, word)) { const line = statement(bytes, i); if (idOf(line) === id) return line }
  return ''
}

/** Null: it says that it is of length and not how long. */
function scaleOf(bytes: Uint8Array, line: string): number | null {
  const l = line.toUpperCase()
  if (l.includes('IFCSIUNIT')) { const m = /\.LENGTHUNIT\.\s*,\s*(?:\.([A-Z]+)\.|\$)\s*,\s*\.METRE\./.exec(l); return m ? (m[1] ? SI[m[1]] ?? null : 1) : null }
  const m = /IFCCONVERSIONBASEDUNIT(?:WITHOFFSET)?\s*\(\s*#\d+\s*,\s*\.LENGTHUNIT\.\s*,\s*'([^']*)'\s*,\s*#(\d+)/.exec(l)
  if (!m) return null
  // What the file says that it measures, before what its name says.
  const how = /IFCMEASUREWITHUNIT\s*\(\s*[A-Z]+\s*\(\s*([\d.E+-]+)\s*\)\s*,\s*#(\d+)/.exec(byId(bytes, m[2]).toUpperCase()), of = how && scaleOf(bytes, byId(bytes, how[2])), n = how && of ? Number(how[1]) * of : NaN
  return Number.isFinite(n) && n > 0 ? n : NAMED[m[1].trim()] ?? null
}

/** 1 when the file does not say it: metres are what is written then. */
export function metresPerUnit(bytes: Uint8Array): number {
  const lines = new Map<string, string>()
  let used: string[] | null = null
  const chosen = (): string | undefined => used?.map((id) => lines.get(id)).find((x) => x !== undefined)
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i]
    if (b === LENGTH[0] && bytes[i + 1] === LENGTH[1] && at(bytes, i, LENGTH)) { const line = statement(bytes, i), id = idOf(line); if (id) lines.set(id, line) }
    else if (b === ASSIGNMENT[0] && bytes[i + 3] === ASSIGNMENT[3] && !used && at(bytes, i, ASSIGNMENT)) used = statement(bytes, i).replace(/^#\d+\s*=/, '').match(/#\d+/g)?.map((x) => x.slice(1)) ?? null
    else continue
    if (chosen() !== undefined) break
  }
  const line = chosen() ?? [...lines.values()][0]
  return (line && scaleOf(bytes, line)) || 1
}
