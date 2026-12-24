// Test reference: the whole-file scanner as it ran until T-502 (and as the browser
// still runs it, src/lib/ifc-far-coordinates.ts). convert.mjs now scans the file in
// chunks; convert.test.mjs checks that both give the same answers. Do not "fix" it.

const P = Array.from('IFCCARTESIANPOINT', (c) => c.charCodeAt(0))
const LENGTHUNIT = Array.from('.LENGTHUNIT.', (c) => c.charCodeAt(0))
const SI_PREFIX = { KILO: 1e3, HECTO: 1e2, DECA: 1e1, DECI: 1e-1, CENTI: 1e-2, MILLI: 1e-3, MICRO: 1e-6 }
const NAMED_UNIT = { FOOT: 0.3048, FEET: 0.3048, 'US SURVEY FOOT': 1200 / 3937, INCH: 0.0254, YARD: 0.9144, MILE: 1609.344 }
const isNum = (b) => (b >= 0x30 && b <= 0x39) || b === 0x2e || b === 0x2b || b === 0x2d || b === 0x45 || b === 0x65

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
  return 1
}

export function hasFarCoordinates(bytes, thresholdM = 1e5) {
  const threshold = thresholdM / lengthUnitScale(bytes)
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
