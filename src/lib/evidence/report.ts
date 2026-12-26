// ─── The report of a visit ───────────────────────────────────────────────────
// Pure. What the shift takes away: what was done, what is out of service and the
// photos by place. Nothing in it is written by us.

import type { Joined, Outage } from './connectors'
import type { Row } from './rows'
import { valueOf } from './rows'

export interface ShownPhoto { id: string; /** 2026-12-16T01:12:20, by its clock. */ at: string | null; note: string; /** Key of its level; null when nobody knows. */ level: string | null; /** A stair, a room or a zone. Null: only the level is known. */ place: string | null; /** It has its point on the plan, with a name or without it. */ placed: boolean; /** Nobody has said its level: there is no other. */ guess?: true; /** A person put it on the plan. */ hand?: true }
export interface Group { level: string | null; place: string | null; placed: boolean; photos: ShownPhoto[] }

/** By level from the top down, as one goes in; in each one its places in the order they were gone to. The ones with no level go last. */
export function byPlace(photos: readonly ShownPhoto[], levels: readonly string[]): Group[] {
  const out = new Map<string, Group>()
  for (const p of photos) { const k = `${p.level ?? ''}|${p.level === null ? '' : p.place ?? (p.placed ? '+' : '')}`, g = out.get(k); if (g) g.photos.push(p); else out.set(k, { level: p.level, place: p.level === null ? null : p.place, placed: p.level !== null && p.placed, photos: [p] }) }
  const at = (g: Group): number => (g.level === null ? Infinity : -levels.indexOf(g.level))
  return [...out.values()].map((g, i) => ({ g, i })).sort((a, b) => (at(a.g) === at(b.g) ? a.i - b.i : at(a.g) - at(b.g))).map((x) => x.g)
}

/** From eight in the evening to six in the morning, by its middle. */
export function isNight(from: string | null, to: string | null): boolean {
  if (!from || !to) return false
  const a = Date.parse(`${from}Z`), h = new Date((a + Date.parse(`${to}Z`)) / 2).getUTCHours(); return h >= 20 || h < 6
}

/**
 * The two days of a night, the evening first. The first photo alone does not say
 * it: a round of 01:30 is of the same night with one from 23:41 and without it.
 * Null: it is not a night, and its day is the one of its photos.
 */
export function nightOf(from: string | null, to: string | null): [eve: string, morning: string] | null {
  if (!isNight(from, to)) return null
  const middle = (Date.parse(`${from}Z`) + Date.parse(`${to}Z`)) / 2, day = (h: number): string => new Date(middle + h * 3_600_000).toISOString().slice(0, 10)
  return [day(-12), day(12)]
}

export const visitRow = (photo: string): string => `vi:${photo}`
const visitsIn = (rows: readonly Row[], ids: ReadonlySet<string>): Array<Row<'visit'>> => rows.flatMap((r) => (r.kind === 'visit' && ids.has(valueOf(r as Row<'visit'>)?.photo ?? '') ? [r as Row<'visit'>] : []))

/** `heads`: the ones that nobody has written over. More than one: two people wrote without seeing each other. `has`: every one that is kept. */
export interface Written { text: string; heads: string[]; has: ReadonlySet<string> }
/** What was written of a visit. Two visits that became one, two tabs and two copies keep both texts. */
export function writtenOf(rows: readonly Row[], ids: ReadonlySet<string>): Written {
  const mine = visitsIn(rows, ids), lines = mine.map((r) => r.said.filter((s) => !s.undone && s.set.text !== undefined)), over = new Set(lines.flat().flatMap((s) => s.set.after ?? []))
  // Before there was `after`, the last one of its row was the one.
  const heads = lines.flatMap((l) => l.filter((s, i) => !over.has(s.id) && !l.slice(i + 1).some((x) => !x.set.after))).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  return { text: bothTexts(heads.map((s) => s.set.text!)), heads: heads.map((s) => s.id), has: new Set(lines.flat().map((s) => s.id)) }
}
/**
 * Who signs it: the name somebody gave, and if not the ones who wrote it, in the order they came.
 * Never who is at the computer today: a colleague who opens the report has not written it. Empty: nobody yet.
 */
export function signedBy(rows: readonly Row[], ids: ReadonlySet<string>): string {
  const all = visitsIn(rows, ids).flatMap((r) => r.said.filter((s) => !s.undone)).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)), given = all.filter((s) => s.set.sign?.trim())
  return given.length ? given[given.length - 1].set.sign!.trim() : [...new Set(all.flatMap((s) => (s.set.text?.trim() && s.by.trim() ? [s.by.trim()] : [])))].join(', ')
}
/** Who wrote in it after it was signed, and is not who signs: that name says nothing of those words. */
export function wroteAfter(rows: readonly Row[], ids: ReadonlySet<string>): string[] {
  const all = visitsIn(rows, ids).flatMap((r) => r.said.filter((s) => !s.undone)).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)), k = all.reduce((a, s, i) => (s.set.sign?.trim() ? i : a), -1), who = k < 0 ? '' : all[k].set.sign!.trim()
  return k < 0 ? [] : [...new Set(all.slice(k + 1).flatMap((s) => (s.set.text !== undefined && s.by.trim() && s.by.trim() !== who ? [s.by.trim()] : [])))]
}
/** The sentences that are there now and were not when it was signed: who signs sees which ones are not theirs. */
export function newAfter(rows: readonly Row[], ids: ReadonlySet<string>): string[] {
  const mine = visitsIn(rows, ids), sign = mine.flatMap((r) => r.said.filter((s) => !s.undone && s.set.sign?.trim())).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).pop()
  if (!sign) return []
  const cut = (x: string): string[] => x.split(/(?<=[.!?])\s+|(?<=[。！？])|\n+/).map((l) => l.trim()).filter(Boolean)
  const then = new Set(cut(writtenOf(mine.map((r) => ({ ...r, said: r.said.filter((s) => s.at <= sign.at) })), ids).text))
  return cut(writtenOf(rows, ids).text).filter((l) => !then.has(l))
}
/** What they have in common goes once, up to the end of a sentence; the rest, one after another. */
export function bothTexts(texts: readonly string[]): string {
  const l = [...new Set(texts.map((x) => x.trimEnd()).filter((x) => x.trim()))]; if (l.length < 2) return l.length && texts.length === 1 ? texts[0] : l[0] ?? ''
  let n = 0; while (l.every((x) => n < x.length && x[n] === l[0][n])) n++
  const same = l.some((x) => x.length === n) ? n : Math.max(0, ...[...l[0].slice(0, n).matchAll(/[.!?。！？]\s+|\n+/g)].map((m) => m.index + m[0].length)), rest = l.map((x) => x.slice(same).trim()).filter(Boolean)
  return same ? [l[0].slice(0, same).trimEnd(), ...rest].join('\n') : rest.join('\n\n')
}

/** The photos that somebody took off the report. */
export const offOf = (rows: readonly Row[], ids: ReadonlySet<string>): Set<string> => new Set(visitsIn(rows, ids).flatMap((r) => { const v = valueOf(r); return v?.off ? [v.photo!] : [] }))

/**
 * What did not work on those days, the oldest first: also what works again today.
 * What broke afterwards and is still broken goes too, and it says that it was after.
 */
export const outOn = (joined: readonly Joined[], from: string, to: string): Array<{ c: Joined; o: Outage }> =>
  joined.flatMap((c) => c.outages.filter((o) => o.until === null || (o.until >= from && o.since.slice(0, 10) <= to)).map((o) => ({ c, o }))).sort((a, b) => (a.o.since < b.o.since ? -1 : 1))
