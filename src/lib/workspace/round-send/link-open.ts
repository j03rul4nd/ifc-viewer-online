// ─── Reading the sheet inside a link ─────────────────────────────────────────
// Pure, and by itself: it is what the page of the link loads, on a phone, so it
// brings nothing else with it. Whoever opens one may have been sent anything:
// nothing in it is believed, and nothing in it can take the page down.

import { isMark } from './mark'
import { PROGRAMS, type LinkSheet, type Program, type SheetModel } from './types'

/** One of ours never gets here: a longer one is not opened. */
const MAX_OPEN = 32_000, MAX_JSON = 256 * 1024
/** Letters of what a person writes next to an answer. */
export const MAX_NOTE = 500
export const MAX = { items: 1000, els: 300, name: 120, title: 200, text: 1000, count: 1_000_000, models: 40, need: 6, sum: 8, nums: 2000 }

/** Control characters, and the ones that turn the text around to make it say something else. */
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/g
/** With `u` only a half character on its own matches: a cut can leave one. */
const LONE = /[\ud800-\udfff]/gu
export const lines = (s: string, max: number): string => { const t = s.replace(/\r\n?/g, '\n').replace(HIDDEN, '').replace(/\t/g, ' ').trim(); return t.length <= max ? t.replace(LONE, '') : `${t.slice(0, max - 1).replace(LONE, '').trimEnd()}…` }
export const line = (s: string, max: number): string => lines(s.replace(/\s+/g, ' '), max)

type Told = NonNullable<LinkSheet['items'][number]['told']>
const WHATS: readonly unknown[] = ['done', 'question', 'not-mine']
const PRIORITIES: readonly unknown[] = ['low', 'normal', 'high', 'critical']

/** Old browsers do not have it. Asked before saying that a link is damaged. */
export const canPack = (): boolean => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function'

// ── Reading one that came from anywhere ───────────────────────────────────────

const isStr = (v: unknown): v is string => typeof v === 'string'
const count = (v: unknown): number => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? Math.min(v, MAX.count) : 0)
const isDay = (v: unknown): v is string => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.slice(0, 10) === v

/** Null for anything damaged. What comes back is plain text and numbers, of a known length: still to be written as text, never as HTML. */
export async function openSheet(packed: string): Promise<LinkSheet | null> {
  try {
    const v = (await unpack(packed)) as Record<string, unknown> | null
    if (!v || typeof v !== 'object' || v.v !== 1 || ![v.project, v.version, v.from, v.who].every(isStr) || !isDay(v.date) || !Array.isArray(v.items)) return null
    const items: LinkSheet['items'] = [], extra = Math.max(0, v.items.length - MAX.items)
    for (const x of v.items.slice(0, MAX.items) as unknown[]) { const i = readItem(x); if (!i) return null; items.push(i) }
    const more = Math.min(count(v.more) + extra, MAX.count)
    const models = readModels(v.models), ref = Array.isArray(v.ref) && v.ref.length === 2 && v.ref.every(isMark) ? (v.ref as [string, string]) : null, cut = v.cut as Record<string, unknown> | undefined
    // Which model an element is in is only good with all of them.
    if (!models.length) for (const i of items) { delete i.in; delete i.nums }
    // The look goes on as it came: only components/round-link/dress reads it, and it takes only colours and one picture.
    return {
      v: 1, project: line(v.project as string, MAX.name), version: line(v.version as string, MAX.name), date: v.date, from: line(v.from as string, MAX.name), who: line(v.who as string, MAX.name), ...(ref ? { ref } : {}), ...(v.look ? { look: v.look as LinkSheet['look'] } : {}), ...(isStr(v.lang) && /^[a-z]{2}$/.test(v.lang) ? { lang: v.lang } : {}), ...(models.length ? { models } : {}), ...(Array.isArray(v.of) && v.of.every(isStr) && v.of.length === 2 ? { of: [/^[A-Z]$/.test(v.of[0]) ? v.of[0] : '', line(v.of[1], MAX.name)] as [string, string] } : {}), items,
      ...(more ? { more } : {}), ...(cut && typeof cut === 'object' && (cut.ids || cut.how) ? { cut: { ...(cut.ids ? { ids: true as const } : {}), ...(cut.how ? { how: true as const } : {}) } } : {}),
    }
  } catch { return null }
}

function readItem(v: unknown): LinkSheet['items'][number] | null {
  const i = v as Record<string, unknown>
  if (!i || typeof i !== 'object' || !count(i.n) || !isStr(i.title) || !Array.isArray(i.els)) return null
  const all = i.els as unknown[]
  if (!all.every((e) => Array.isArray(e) && e.length === 4 && e.every(isStr))) return null
  const more = Math.min(count(i.more) + Math.max(0, all.length - MAX.els), MAX.count), text = isStr(i.text) ? lines(i.text, MAX.text) : ''
  const strs = (x: unknown, most: number, max: number): string[] => (Array.isArray(x) ? x.slice(0, most).map((y) => (isStr(y) ? lines(y, max) : '')) : [])
  const need = strs(i.need, MAX.need, MAX.name).filter(Boolean), want = isStr(i.want) ? lines(i.want, 400) : '', facts = strs(i.facts, MAX.els, 400), nums = openNums(i.nums), said = i.said as { v?: unknown; still?: unknown } | undefined, told = i.told as { what?: unknown; v?: unknown; note?: unknown } | undefined, passed = i.passed as { by?: unknown; what?: unknown; note?: unknown } | undefined, heard = isStr(passed?.note) ? lines(passed.note, MAX_NOTE) : '', reply = i.reply as { by?: unknown; text?: unknown } | undefined, says = isStr(reply?.text) ? lines(reply.text, MAX.text) : '', note = isStr(told?.note) ? lines(told.note, MAX_NOTE) : ''
  const where = isStr(i.in) && /^[0-9a-z]+$/.test(i.in) ? [...i.in.slice(0, MAX.nums)].map((c) => parseInt(c, 36)) : []
  const ends = isStr(i.cross) && /^(?:[0-9a-z]{2}){2,12}$/.test(i.cross) ? [...i.cross].map((c) => parseInt(c, 36)) : [], cross = ends.every((x) => x < Math.min(all.length, MAX.els)) ? ends.flatMap((x, k): Array<[number, number]> => (k % 2 ? [] : [[x, ends[k + 1]]])) : []
  return {
    n: count(i.n), title: line(i.title, MAX.title), priority: PRIORITIES.includes(i.priority) ? (i.priority as string) : 'normal', ...(isDay(i.due) ? { due: i.due } : {}), ...(text ? { text } : {}),
    els: (all.slice(0, MAX.els) as string[][]).map(([n, c, s, g]) => [line(n, MAX.name), line(c, 60), line(s, MAX.name), /^[0-9A-Za-z_$]{22}$/.test(g) ? g : '']), ...(more ? { more } : {}),
    // What came with batch 2: anything that is not as it should be is left out, and the rest of the list is still good.
    ...(Array.isArray(i.files) && count(i.files[0]) + count(i.files[1]) > 0 ? { files: [count(i.files[0]), count(i.files[1])] as [number, number] } : {}), ...(isStr(i.g) && /^[0-9a-z]{5}$/.test(i.g) ? { g: i.g } : {}), ...(isStr(i.rule) && /^RULE_[A-Z0-9_]{1,60}$/.test(i.rule) ? { rule: i.rule, ...(i.std === true ? { std: true as const } : {}) } : {}),
    ...(need.length ? { need } : {}), ...(want ? { want } : {}), ...(facts.some(Boolean) ? { facts } : {}), ...(where.length ? { in: where } : {}), ...(nums.length ? { nums } : {}), ...(cross.length && !more ? { cross } : {}),
    ...(said && typeof said === 'object' && isStr(said.v) && said.v ? { said: { v: line(said.v, MAX.name), still: said.still === true } } : {}), ...(isStr(i.fixed) && i.fixed ? { fixed: line(i.fixed, MAX.name) } : isStr(i.gone) && i.gone ? { gone: line(i.gone, MAX.name) } : {}), ...(i.every === true ? { every: true as const } : {}),
    ...(Array.isArray(i.left) && count(i.left[0]) && count(i.left[1]) > count(i.left[0]) ? { left: [count(i.left[0]), count(i.left[1]), ...(isStr(i.left[2]) && i.left[2] ? [line(i.left[2], MAX.name)] : [])] as [number, number, string?] } : {}), ...(Array.isArray(i.doubt) && count(i.doubt[1]) && count(i.doubt[2]) && count(i.doubt[0]) + count(i.doubt[2]) <= count(i.doubt[1]) && isStr(i.doubt[3]) && i.doubt[3] ? { doubt: [count(i.doubt[0]), count(i.doubt[1]), count(i.doubt[2]), line(i.doubt[3], MAX.name)] as [number, number, number, string] } : {}), ...(Array.isArray(i.were) && count(i.were[0]) && isStr(i.were[1]) && i.were[1] ? { were: [count(i.were[0]), line(i.were[1], MAX.name)] as [number, string] } : {}),
    ...((sum) => (sum.length ? { sum } : {}))((Array.isArray(i.sum) ? i.sum.slice(0, MAX.sum) : []).flatMap((x: unknown): Array<[string, number]> => (Array.isArray(x) && isStr(x[0]) && x[0].trim() && (x[1] === 0 || count(x[1])) ? [[line(x[0], MAX.name), count(x[1])]] : []))),
    ...(count(i.also) ? { also: count(i.also) } : {}), ...(count(i.whole) ? { whole: count(i.whole) } : {}), ...(Array.isArray(i.part) && count(i.part[0]) && (i.part[1] === 0 || count(i.part[1]) > count(i.part[0])) ? { part: [count(i.part[0]), count(i.part[1])] as [number, number] } : {}),
    ...(i.news === 'new' || i.news === 'back' ? { news: i.news } : {}), ...(told && WHATS.includes(told.what) && isStr(told.v) ? { told: { what: told.what as Told['what'], v: line(told.v, MAX.name), ...(note ? { note } : {}) } } : {}), ...(passed && WHATS.includes(passed.what) && isStr(passed.by) ? { passed: { by: line(passed.by, MAX.name), what: passed.what as Told['what'], ...(heard ? { note: heard } : {}) } } : {}), ...(i.twice === true ? { twice: true as const } : {}), ...(says ? { reply: { by: isStr(reply!.by) ? line(reply!.by, MAX.name) : '', text: says } } : {}),
  }
}

function readModels(v: unknown): SheetModel[] {
  if (!Array.isArray(v) || v.length > MAX.models) return []
  const out = (v as Array<Record<string, unknown>>).flatMap((m): SheetModel[] => (m && typeof m === 'object' && [m.t, m.v, m.file].every(isStr) && isMark(m.d)
    ? [{ t: /^[A-Z]$/.test(m.t as string) ? (m.t as string) : '', ...(isStr(m.p) && m.p ? { p: line(m.p, MAX.name) } : {}), v: line(m.v as string, MAX.name), file: line(m.file as string, 200), d: m.d, ...(PROGRAMS.includes(m.app as Program) ? { app: m.app as Program } : {}) }] : []))
  // The rest is told by its place in the list.
  return out.length === v.length ? out : []
}

/** Written as the difference with the one before, in base 36: "." is an element without one. */
function openNums(v: unknown): number[] {
  if (!isStr(v) || !/^[0-9a-z. -]+$/.test(v)) return []
  let last = 0
  const out: number[] = []
  for (const x of v.split(' ').slice(0, MAX.nums)) {
    if (x === '.') { out.push(0); continue }
    last += /^-?[0-9a-z]{1,10}$/.test(x) ? parseInt(x, 36) : NaN
    if (!Number.isSafeInteger(last) || last <= 0) return []
    out.push(last)
  }
  return out
}

// ── gzip and base64url ────────────────────────────────────────────────────────

/** Stops reading at `max` bytes: a small file can hold gigabytes of zeros. */
export async function pipe(bytes: Uint8Array, t: CompressionStream | DecompressionStream, max = Infinity): Promise<Uint8Array> {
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
/** What a link carries, still to be checked one by one. Throws for anything damaged: gzip ends with a sum of all of it. */
export async function unpack(packed: string): Promise<unknown> {
  if (!isStr(packed) || packed.length > MAX_OPEN || !/^[A-Za-z0-9_-]+$/.test(packed)) throw new Error('not a list')
  return JSON.parse(await inflate(packed))
}
async function inflate(packed: string): Promise<string> {
  const bin = atob(packed.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder('utf-8', { fatal: true }).decode(await pipe(Uint8Array.from(bin, (c) => c.charCodeAt(0)), new DecompressionStream('gzip'), MAX_JSON))
}
