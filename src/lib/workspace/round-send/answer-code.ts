// ─── The code of an answer ───────────────────────────────────────────────────
// `LR1.<base64url>.<check>`, alone at the end of the message a person sends
// back, so whoever pastes the whole mail does not copy it by hand. The page of
// the link writes it and the app reads it, so this brings nothing else along.
//
// It has been through a mail program: quoted, cut in lines, with spaces in the
// middle. All of that is undone; anything else and the check does not match, it
// is said, and nothing of it is read. It is not a signature: whoever has a
// message can write another, so what it says is shown before it is kept.

import { line, lines } from './link-open'
import { isMark, mark } from './mark'

export const MAX_MESSAGE = 20_000, MAX_ANSWERS = 200, MAX_NOTE = 500
export type What = 'done' | 'question' | 'not-mine'
const WHATS: readonly What[] = ['done', 'question', 'not-mine']

export interface AnswerCode {
  /** Marks of the project and, of each version it answers, its delivery with its label. */
  project: string
  versions: Array<{ d: string; label: string }>
  who: string
  /** When the last of it was written, by the clock of that device, to the minute. */
  at: number
  items: Array<{ n: number; g: string; what: What; /** Index in `versions`. */ v: number; note?: string }>
}

// ── Writing ───────────────────────────────────────────────────────────────────

const MIN = 60_000
export function writeCode(a: AnswerCode): string {
  const json = JSON.stringify([a.project, a.who, Math.floor(a.at / MIN), a.versions.map((v) => [v.d, v.label]), a.items.slice(0, MAX_ANSWERS).map((i) => [i.n, i.g, WHATS.indexOf(i.what), i.v, ...(i.note ? [i.note] : [])])])
  let s = ''
  for (const b of new TextEncoder().encode(json)) s += String.fromCharCode(b)
  const packed = btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `LR1.${packed}.${mark(packed)}`
}

// ── Reading ───────────────────────────────────────────────────────────────────

export type ReadCodes =
  | { ok: true; codes: AnswerCode[]; /** Codes that are there and cannot be read. */ damaged: number }
  | { ok: false; why: 'empty' | 'too-long' | 'none' | 'damaged' }

/** What a mail program adds at the start of a line or leaves inside one. */
const plain = (t: string): string => t
  // eslint-disable-next-line no-control-regex
  .replace(/[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g, '').replace(/\r\n?/g, '\n')
  // A line cut in quoted-printable ends in "=".
  .replace(/=[ \t]*\n/g, '').replace(/^[ \t]*(?:(?:>|&gt;|\|)[ \t]?)+/gm, '')

/** Everything in a whole message, quotes and signatures included. */
export function readCodes(message: string): ReadCodes {
  if (!message.trim()) return { ok: false, why: 'empty' }
  if (message.length > MAX_MESSAGE) return { ok: false, why: 'too-long' }
  const text = plain(message), found = new Map<string, AnswerCode>()
  let damaged = 0
  // Up to the next full stop: what is between is the code, or the check will say that it is not.
  for (const m of text.matchAll(/LR1\s*\.([^.]*)(?:\.\s*((?:[0-9a-z]\s*){0,7}))?/g)) {
    const packed = m[1].replace(/\s+/g, ''), check = (m[2] ?? '').replace(/\s+/g, '')
    if (found.has(packed)) continue
    const a = check.length === 7 && /^[\w-]+$/.test(packed) && mark(packed) === check ? open(packed) : null
    if (a) found.set(packed, a); else damaged++
  }
  if (!found.size) return { ok: false, why: damaged ? 'damaged' : 'none' }
  return { ok: true, codes: [...found.values()], damaged }
}

const int = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max
function open(packed: string): AnswerCode | null {
  try {
    const bin = atob(packed.replace(/-/g, '+').replace(/_/g, '/')), v = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as unknown
    if (!Array.isArray(v) || v.length < 5) return null
    const [project, who, at, versions, items] = v as unknown[]
    if (!isMark(project) || typeof who !== 'string' || !int(at, 1e9) || !Array.isArray(versions) || !versions.length || versions.length > 40 || !Array.isArray(items) || !items.length || items.length > MAX_ANSWERS) return null
    const all: AnswerCode['versions'] = [], out: AnswerCode['items'] = []
    for (const x of versions as unknown[]) { if (!Array.isArray(x) || !isMark(x[0]) || typeof x[1] !== 'string') return null; all.push({ d: x[0], label: line(x[1], 120) }) }
    for (const x of items as unknown[]) {
      if (!Array.isArray(x) || !int(x[0], 1e9) || !x[0] || typeof x[1] !== 'string' || !/^[0-9a-z]{5}$/.test(x[1]) || !int(x[2], 2) || !int(x[3], all.length - 1) || (x[4] !== undefined && typeof x[4] !== 'string')) return null
      const note = x[4] ? lines(x[4] as string, MAX_NOTE) : ''
      out.push({ n: x[0], g: x[1], what: WHATS[x[2]], v: x[3], ...(note ? { note } : {}) })
    }
    return { project, who: line(who, 120), at: at * MIN, versions: all, items: out }
  } catch { return null }
}
