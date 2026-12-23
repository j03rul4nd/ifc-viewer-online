// ─── The sheet of one person, inside a link ──────────────────────────────────
// Pure. Projects live in one browser, so the list of one person travels in the
// address itself, after the #, compressed. Mail programs cut long links, so it
// always fits: first the details go, then the last issues, and the sheet says
// how many are missing. Whoever opens one may have been sent anything: nothing
// in it is believed, and nothing in it can take the page down.

import { PRIORITIES, type Issue } from '../issues/model'
import type { Delivery, Project } from '../projects/model'
import type { Round } from '../round/types'
import { withNewIds } from './send'
import { MAX_LINK, type LinkSheet, type Parcel } from './types'

/** What is left of MAX_LINK for the sheet once the address of the page is written. */
export const MAX_PACKED = MAX_LINK - 100
/** One of ours never gets here: a longer one is not opened. */
const MAX_OPEN = 32_000, MAX_JSON = 256 * 1024
const MAX = { items: 1000, els: 50, name: 120, title: 200, text: 1000, count: 1_000_000 }

/** Control characters, and the ones that turn the text around to make it say something else. */
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/g
/** With `u` only a half character on its own matches: a cut can leave one. */
const LONE = /[\ud800-\udfff]/gu
const lines = (s: string, max: number): string => { const t = s.replace(/\r\n?/g, '\n').replace(HIDDEN, '').replace(/\t/g, ' ').trim(); return t.length <= max ? t.replace(LONE, '') : `${t.slice(0, max - 1).replace(LONE, '').trimEnd()}…` }
const line = (s: string, max: number): string => lines(s.replace(/\s+/g, ' '), max)

// ── Writing it ────────────────────────────────────────────────────────────────

/** Everything of the parcel, still without a limit. `round` gives the storeys, and the identifiers the elements have now. */
export function sheetOf(parcel: Parcel, o: { project: Project; delivery: Delivery; by: string; round?: Round | null }): LinkSheet {
  const storey = new Map((o.round?.items ?? []).flatMap((x) => (x.el?.g && x.el.storey ? [[x.el.g, x.el.storey] as const] : [])))
  return {
    v: 1, project: line(o.project.name, MAX.name), version: line(o.delivery.label, MAX.name), date: o.delivery.at.slice(0, 10), from: line(o.by, MAX.name), who: line(parcel.who, MAX.name),
    items: parcel.issues.map((i: Issue) => ({
      n: i.n, title: line(i.title, MAX.title), priority: i.priority, ...(i.due ? { due: i.due } : {}), ...(i.description.trim() ? { text: lines(i.description, MAX.text) } : {}),
      els: withNewIds(i, o.round?.renamed).elements.map((e): [string, string, string, string] => [line(e.n ?? '', MAX.name), line(e.c ?? '', 60), line(storey.get(e.g) ?? '', MAX.name), e.g]),
    })),
  }
}

/** Elements and letters per issue, from all to nothing. */
const LEVELS: ReadonlyArray<[els: number, text: number]> = [[MAX.els, MAX.text], [20, 600], [10, 300], [5, 160], [3, 80], [1, 0], [0, 0]]

function shortened(s: LinkSheet, [els, text]: [number, number], keep: number): LinkSheet {
  const left = s.items.length - keep + (s.more ?? 0)
  return {
    v: 1, project: s.project, version: s.version, date: s.date, from: s.from, who: s.who,
    items: s.items.slice(0, keep).map(({ text: t, more, els: all, ...i }) => { const out = all.length - Math.min(els, all.length) + (more ?? 0); return { ...i, ...(t && text ? { text: lines(t, text) } : {}), els: all.slice(0, els), ...(out ? { more: out } : {}) } }),
    ...(left ? { more: left } : {}),
  }
}

/** `max` counts the characters of the sheet alone; the default leaves room for the address. */
export async function packSheet(s: LinkSheet, max = MAX_PACKED): Promise<string> {
  const top = Math.min(s.items.length, MAX.items), pack = (level: [number, number], keep: number): Promise<string> => deflate(JSON.stringify(shortened(s, level, keep)))
  for (const level of LEVELS) { const p = await pack(level, top); if (p.length <= max) return p }
  // Not even bare: the most urgent that fit.
  const bare = LEVELS[LEVELS.length - 1]
  let fits = 0, over = top, best = await pack(bare, 0)
  while (over - fits > 1) { const mid = (fits + over) >> 1, p = await pack(bare, mid); if (p.length <= max) { fits = mid; best = p } else over = mid }
  return best
}

// ── Reading one that came from anywhere ───────────────────────────────────────

const isStr = (v: unknown): v is string => typeof v === 'string'
const count = (v: unknown): number => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? Math.min(v, MAX.count) : 0)
const isDay = (v: unknown): v is string => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.slice(0, 10) === v

/** Null for anything damaged. What comes back is plain text and numbers, of a known length: still to be written as text, never as HTML. */
export async function openSheet(packed: string): Promise<LinkSheet | null> {
  try {
    if (!isStr(packed) || packed.length > MAX_OPEN || !/^[A-Za-z0-9_-]+$/.test(packed)) return null
    const v = JSON.parse(await inflate(packed)) as Record<string, unknown> | null
    if (!v || typeof v !== 'object' || v.v !== 1 || ![v.project, v.version, v.from, v.who].every(isStr) || !isDay(v.date) || !Array.isArray(v.items)) return null
    const items: LinkSheet['items'] = [], extra = Math.max(0, v.items.length - MAX.items)
    for (const x of v.items.slice(0, MAX.items) as unknown[]) { const i = readItem(x); if (!i) return null; items.push(i) }
    const more = Math.min(count(v.more) + extra, MAX.count)
    return { v: 1, project: line(v.project as string, MAX.name), version: line(v.version as string, MAX.name), date: v.date, from: line(v.from as string, MAX.name), who: line(v.who as string, MAX.name), items, ...(more ? { more } : {}) }
  } catch { return null }
}

function readItem(v: unknown): LinkSheet['items'][number] | null {
  const i = v as Record<string, unknown>
  if (!i || typeof i !== 'object' || !count(i.n) || !isStr(i.title) || !Array.isArray(i.els)) return null
  const all = i.els as unknown[]
  if (!all.every((e) => Array.isArray(e) && e.length === 4 && e.every(isStr))) return null
  const more = Math.min(count(i.more) + Math.max(0, all.length - MAX.els), MAX.count), text = isStr(i.text) ? lines(i.text, MAX.text) : ''
  return {
    n: count(i.n), title: line(i.title, MAX.title), priority: (PRIORITIES as readonly unknown[]).includes(i.priority) ? (i.priority as string) : 'normal', ...(isDay(i.due) ? { due: i.due } : {}), ...(text ? { text } : {}),
    els: (all.slice(0, MAX.els) as string[][]).map(([n, c, s, g]) => [line(n, MAX.name), line(c, 60), line(s, MAX.name), /^[0-9A-Za-z_$]{22}$/.test(g) ? g : '']), ...(more ? { more } : {}),
  }
}

// ── gzip and base64url ────────────────────────────────────────────────────────

/** Stops reading at `max` bytes: a small file can hold gigabytes of zeros. */
async function pipe(bytes: Uint8Array, t: CompressionStream | DecompressionStream, max = Infinity): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(t as unknown as TransformStream<Uint8Array, Uint8Array>).getReader(), parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > max) { await reader.cancel().catch(() => undefined); throw new Error('too long') }
    parts.push(value)
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}
async function deflate(text: string): Promise<string> {
  const b = await pipe(new TextEncoder().encode(text), new CompressionStream('gzip'))
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
async function inflate(packed: string): Promise<string> {
  const bin = atob(packed.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder('utf-8', { fatal: true }).decode(await pipe(Uint8Array.from(bin, (c) => c.charCodeAt(0)), new DecompressionStream('gzip'), MAX_JSON))
}
