// ─── What a dropped file says about itself, before any engine ────────────────
// Its project, a sample of its elements and what it is made of, read from the
// bytes in milliseconds: enough to know which project and discipline it belongs
// to while the person is still letting go of the mouse. A file of 100 MB is
// never turned into one string: IfcProject is looked for byte by byte, and the
// elements are read in small windows spread over the file.

import { decodeStepString } from '../../autofix/ifc-header'
import { readIfcHeader, splitStepArgs } from '../../ifc-header'
import type { Discipline } from '../../federation'
import type { FileFacts } from './types'

/** GlobalIds kept as a sample. */
export const SAMPLE = 400
const WINDOW = 32 * 1024
/** Bytes decoded at most while looking for elements: about 20 ms of work. */
const BUDGET = 3 * 1024 * 1024

const latin1 = new TextDecoder('latin1')
const text = (b: Uint8Array, from: number, to: number): string => latin1.decode(b.subarray(Math.max(0, from), Math.min(b.length, to)))

/** Some exporters write accents as they are, others in Windows' alphabet. */
function decode(b: Uint8Array): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b) } catch { return latin1.decode(b) }
}

/** First place of an ASCII word from `from`, or −1. Skips a word at a time, so it reads about a tenth of the bytes. */
export function findBytes(b: Uint8Array, word: string, from = 0): number {
  const n = word.length, w = Uint8Array.from(word, (c) => c.charCodeAt(0)), skip = new Uint8Array(256).fill(n)
  for (let i = 0; i < n - 1; i++) skip[w[i]] = n - 1 - i
  const last = w[n - 1], end = b.length - n
  for (let i = from; i <= end;) {
    const c = b[i + n - 1]
    if (c === last) {
      let k = n - 2
      while (k >= 0 && b[i + k] === w[k]) k--
      if (k < 0) return i
    }
    i += skip[c]
  }
  return -1
}

// ── IfcProject ────────────────────────────────────────────────────────────────

/** The attributes of the IfcProject line, as written. Null when there is none. */
function projectArgs(b: Uint8Array): string[] | null {
  for (let at = findBytes(b, 'IFCPROJECT'); at >= 0; at = findBytes(b, 'IFCPROJECT', at + 10)) {
    // Not IfcProjectLibrary or IfcProjectedCRS, nor the word inside somebody's text.
    if (!/^\s*\(/.test(text(b, at + 10, at + 30)) || !/#\d+\s*=\s*$/.test(text(b, at - 24, at))) continue
    const open = b.indexOf(40, at + 10), max = Math.min(b.length, open + 16 * 1024)
    let quoted = false, depth = 0
    for (let i = open; i < max; i++) {
      const c = b[i]
      if (c === 39) quoted = !quoted // '' closes and opens again
      else if (quoted) continue
      else if (c === 40) depth++
      else if (c === 41 && --depth === 0) return splitStepArgs(decode(b.subarray(open + 1, i)))
    }
    return null
  }
  return null
}

const str = (t: string | undefined): string => (t && t.length > 1 && t.startsWith("'") && t.endsWith("'") ? decodeStepString(t.slice(1, -1)).replace(/\s+/g, ' ').trim() : '')

/**
 * What authoring tools write when nobody filled it in, in the languages they
 * come in. A project called "Project Number" helps nobody.
 */
const PLACEHOLDER = new RegExp(`^(?:${[
  '(?:the |my |new |default |unnamed |untitled |sample )*project(?: ?(?:name|number|status|title|address|description|id|no\\.?|nr\\.?))?', 'default', 'untitled', 'unnamed', 'undefined', 'unknown', 'none', 'null', 'not ?defined', 'n/?a', 'ifc ?project', 'test', 'temp',
  '(?:nuevo |mi )?proyecto(?: sin (?:nombre|t[ií]tulo))?', '(?:nombre|n[uú]mero|estado|c[oó]digo) (?:de |del )?proyecto', 'sin (?:nombre|t[ií]tulo)', 'por defecto',
  '(?:nom|num[eé]ro|statut) (?:du |de )?projet', '(?:nouveau )?projet', 'sans (?:nom|titre)', '(?:neues )?projekt', 'projekt ?-?(?:name|nummer|status)', 'unbenannt', 'ohne (?:namen|titel)',
  '(?:nome|numero|stato|n[uú]mero) (?:del |do |di )?(?:progetto|projeto)', '(?:nuovo )?progetto', '(?:novo )?projeto', 'senza (?:nome|titolo)', 'sem (?:nome|t[ií]tulo)', 'nom del projecte', 'projecte',
  '项目(?:名称|编号|状态)?', '專案(?:名稱|編號)?', 'プロジェクト(?:名|番号)?',
].join('|')})$`, 'i')
/** False for a placeholder, a bare number, or something too short to be a name. */
export const isRealName = (s: string): boolean => s.length >= 2 && !PLACEHOLDER.test(s.replace(/[<>[\]{}"_]+/g, ' ').replace(/\s+/g, ' ').trim()) && !/^[\d\W_]+$/u.test(s.replace(/\p{L}/gu, 'x'))

// ── Its elements ──────────────────────────────────────────────────────────────

/** Rows with a GlobalId that are not an element: relations, property sets, types… */
export const NOT_ELEMENT = /^IFC(?:REL|PROPERTY|QUANTITY|ELEMENTQUANTITY|PROJECT|OPENING|.*(?:TYPE|STYLE|TEMPLATE)$|MATERIAL|GROUP$|SYSTEM$|ZONE$|PRESENTATION|WINDOWLINING|WINDOWPANEL|DOORLINING|DOORPANEL|ANNOTATION|GRID$|(?:SITE|BUILDING|BUILDINGSTOREY|SPACE)$)/
const ROW = /=\s*(IFC[A-Z0-9]+)\s*\(\s*'([0-9A-Za-z_$]{22})'/g

/** Classes only one trade models. Walls and slabs are in everybody's file, so they decide nothing. */
const TRADE: Array<[RegExp, Discipline]> = [
  [/^IFC(BEAM|COLUMN|FOOTING|PILE|REINFORCINGBAR|REINFORCINGMESH|TENDON|MEMBER|PLATE)/, 'S'],
  [/^IFC(DOOR|WINDOW|STAIR|RAILING|COVERING|FURNI|SPACE|CURTAINWALL|ROOF)/, 'A'],
  [/^IFC(DUCT|AIRTERMINAL|FAN|COIL|UNITARYEQUIPMENT|CHILLER|BOILER|HEATEXCHANGER|DAMPER)/, 'M'],
  [/^IFC(CABLE|LIGHTFIXTURE|OUTLET|SWITCHINGDEVICE|ELECTRIC|JUNCTIONBOX|LAMP|PROTECTIVEDEVICE)/, 'E'],
  [/^IFC(PIPE|SANITARYTERMINAL|WASTETERMINAL|INTERCEPTOR)/, 'P'],
  [/^IFC(FIRESUPPRESSION)/, 'F'],
]

/** The trade that most of the telling elements belong to; 'X' when it is not clear. */
function tradeOf(classes: ReadonlyMap<string, number>): Discipline {
  const by = new Map<Discipline, number>()
  let all = 0
  for (const [c, n] of classes) { const t = TRADE.find(([re]) => re.test(c))?.[1]; if (t) { by.set(t, (by.get(t) ?? 0) + n); all += n } }
  const top = [...by].sort((a, b) => b[1] - a[1])[0]
  return top && all >= 10 && top[1] / all >= 0.8 ? top[0] : 'X'
}

/** Windows evenly spread, each round between the ones before, until there are enough elements or the budget is spent. */
function sampleRows(b: Uint8Array): { ids: string[]; whole: boolean; classes: Map<string, number> } {
  const ids = new Map<string, number>(), classes = new Map<string, number>()
  const read = (from: number, to: number): void => {
    for (const m of text(b, from, to).matchAll(ROW)) {
      if (ids.has(m[2])) continue
      if (/^IFCSPACE$/.test(m[1])) classes.set(m[1], (classes.get(m[1]) ?? 0) + 1)
      if (NOT_ELEMENT.test(m[1])) continue
      ids.set(m[2], from + m.index!); classes.set(m[1], (classes.get(m[1]) ?? 0) + 1)
    }
  }
  if (b.length <= BUDGET) {
    for (let at = 0; at < b.length; at += 1 << 20) read(at - 256, at + (1 << 20))
  } else {
    let spent = 0
    for (let n = 32, half = false; spent < BUDGET && ids.size < SAMPLE; half ? (n *= 2) : 0, half = true) {
      for (let i = 0; i < n && spent < BUDGET; i++) { const at = Math.floor(((i + (half ? 0.5 : 0)) / n) * b.length); read(at, at + WINDOW); spent += WINDOW }
    }
  }
  const sorted = [...ids].sort((x, y) => x[1] - y[1]).map(([g]) => g)
  const step = sorted.length / SAMPLE
  return { ids: step <= 1 ? sorted : Array.from({ length: SAMPLE }, (_, i) => sorted[Math.floor(i * step)]), whole: b.length <= BUDGET && step <= 1, classes }
}

// ── All together ──────────────────────────────────────────────────────────────

/** The GlobalId of its IfcProject alone: what a delivery keeps to recognise the next version. */
export function readProjectGid(b: Uint8Array): string | null {
  const g = str(projectArgs(b)?.[0])
  return /^[0-9A-Za-z_$]{22}$/.test(g) ? g : null
}

export function readFacts(file: { name: string; bytes: Uint8Array; sha256: string }): FileFacts {
  const { bytes } = file, args = projectArgs(bytes), gid = str(args?.[0]), { ids, whole, classes } = sampleRows(bytes), trade = tradeOf(classes), head = readIfcHeader(bytes), when = head?.name?.timestamp ?? ''
  return {
    fileName: file.name, size: bytes.byteLength, sha256: file.sha256,
    schema: head?.schema[0] || null,
    projectGid: /^[0-9A-Za-z_$]{22}$/.test(gid) ? gid : null,
    // GlobalId, OwnerHistory, Name, Description, ObjectType, LongName, Phase…
    projectName: [str(args?.[5]), str(args?.[2])].find(isRealName)?.slice(0, 120) ?? '',
    sample: ids,
    ...(whole ? { whole: true as const } : {}),
    ...(/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(when) ? { exported: when.slice(0, 19) } : {}),
    ...(trade === 'X' ? {} : { discipline: trade }),
  }
}

/**
 * Every GlobalId written in the file: `('` + 22 characters + `'`. For files that
 * come together, which are not compared yet with anything. 80 MB is a fraction
 * of a second, because it looks at bytes and makes a string only of what fits.
 */
export function allIds(b: Uint8Array): Set<string> {
  const out = new Set<string>()
  for (let i = b.indexOf(39); i >= 0 && i + 23 < b.length; i = b.indexOf(39, i + 1)) {
    if (b[i + 23] !== 39 || b[i - 1] !== 40) continue
    let k = i + 1
    for (; k < i + 23; k++) { const c = b[k]; if (!((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36)) break }
    if (k === i + 23) out.add(String.fromCharCode(...b.subarray(i + 1, i + 23)))
  }
  return out
}

// ── Is the whole file here? ───────────────────────────────────────────────────

/**
 * A file cut short (a copy that stopped, a full disk) opens without a word:
 * what is missing would read as deleted. A STEP file says where it ends; the
 * ones whose data section is closed are whole even without the last line.
 */
export const isCutShort = (b: Uint8Array): boolean => hasNoEnd(b) || (findBytes(b, 'IFCPROJECT(') < 0 && hasHoles(b))

/**
 * Lines that name others that are not in the file. A file cut by a tool that
 * writes the last line anyway ends well and is not whole. Reads all of it: only
 * for a file that already looks wrong.
 */
export function hasHoles(b: Uint8Array): boolean {
  // One bit for each number: millions of lines have to fit.
  const MAX = 1 << 28, has = new Uint8Array(MAX >> 3), asks = new Uint8Array(MAX >> 3)
  let quoted = false
  for (let i = 0; i < b.length; i++) {
    const c = b[i]
    if (c === 39) { quoted = !quoted; continue }
    if (quoted || c !== 35) continue
    let n = 0, k = i + 1
    for (; b[k] >= 48 && b[k] <= 57; k++) n = n * 10 + b[k] - 48
    if (k === i + 1 || n >= MAX) continue
    while (b[k] === 32) k++
    ;(b[k] === 61 ? has : asks)[n >> 3] |= 1 << (n & 7)
    i = k - 1
  }
  return asks.some((x, i) => (x & ~has[i]) !== 0)
}

function hasNoEnd(b: Uint8Array): boolean {
  const tail = text(b, b.length - 64 * 1024, b.length).replace(/\/\*[\s\S]*?\*\//g, ' ')
  if (/END-ISO-10303-21\s*;?/.test(tail)) return false
  return !/ENDSEC\s*;[\s\0\x1a]*$/.test(tail) || findBytes(b, 'DATA') < 0
}
