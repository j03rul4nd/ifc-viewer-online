// ─── The sheet of one person, inside a link ──────────────────────────────────
// Pure. Projects live in one browser, so the list of one person travels in the
// address itself, after the #, compressed. Mail programs cut long links, so it
// always fits: LEVELS says in what order things are left out, what is wrong and
// where are the last, and the sheet says what is missing. Reading one is in
// link-open.

import { bareName } from '../round/element-name'
import type { Said } from '../decide/types'
import { checkAgainst, clashCheck, localDay, originStream, wordsOf, type Check, type Issue } from '../issues/model'
import { emptyProperty, latestIn, streamOf, type Delivery, type Project } from '../projects/model'
import type { Round } from '../round/types'
import { mustBeCurrent } from '../round/stale'
import { endsOf } from '../round-clash/pairs'
import { numbersHold, shortName, type Asked, type Known, type KnownElement } from './known'
import { sampleOf } from './examples'
import { askedText, clashText, leftOf, toldOf, type Left } from './left'
import { partText, refOf } from './name'
import { passedWith, repliesTo, saidBy } from './talk'
import { MAX, MAX_NOTE, line, lines, pipe } from './link-open'
import { issueMark, mark } from './mark'
import { RULE } from './rule-words'
import { asSent, withNewIds } from './send'
import type { Tr } from './strings'
import { MAX_LINK, type LinkSheet, type Parcel, type SheetModel } from './types'

/** What is left of MAX_LINK for the sheet once the address of the page is written. */
export const MAX_PACKED = MAX_LINK - 100

// ── Writing it ────────────────────────────────────────────────────────────────

type Item = LinkSheet['items'][number]

/** The fields a rule found empty, wrong or missing, the most common first. */
function needOf(rule: string, found: ReadonlyArray<{ r: string; m: string }>): string[] {
  const n = new Map<string, number>()
  for (const f of found) {
    if (f.r !== rule) continue
    const prop = /^Property "(.*)" in Pset "(.*)"$/.exec(emptyProperty(f)), field = prop ? `${prop[2]}.${prop[1]}` : /^Missing required property set "(.*)"/.exec(f.m)?.[1] ?? /^Name ".*" does not match pattern (.*)$/.exec(f.m)?.[1]
    if (field) n.set(field, (n.get(field) ?? 0) + 1)
  }
  return [...n].sort((a, b) => b[1] - a[1]).map(([f]) => f)
}

/**
 * Everything of the parcel, still without a limit. `round` gives the storeys and
 * the identifiers of now; `known` (./gather), all the rest: without it the list
 * is still good, with less in it. `title`: what the app calls a rule.
 */
export function sheetOf(parcel: Parcel, o: { project: Project; delivery: Delivery; by: string; round?: Round | null; known?: Known; title?: (rule: string) => string; /** Of those names. */ lang?: string; /** For what a model has no code for ("Option B"). */ tr?: Tr; /** By issue: the photos and files that stay here (./files). */ files?: ReadonlyMap<string, readonly [number, number]> }): LinkSheet {
  mustBeCurrent(o.project, o.round)
  const { project: p, delivery: d, known } = o, tr: Tr = o.tr ?? ((t, v) => t.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(v?.[k] ?? ''))), models: SheetModel[] = [], at = new Map<string, number>()
  const fromRound = new Map((o.round?.items ?? []).flatMap((x) => (x.el?.g ? [[x.el.g, x.el] as const] : [])))
  const indexOf = (stream: string): number | null => {
    const m = known?.models.get(stream)
    if (!m) return null
    if (!at.has(stream)) { at.set(stream, models.length); const ref = refOf(p, m.delivery), part = line(partText(tr, ref), MAX.name); models.push({ t: ref.t, ...(part ? { p: part } : {}), v: line(m.delivery.label, MAX.name), file: line(m.delivery.fileName, 200), d: mark(m.delivery.id), ...(m.app ? { app: m.app } : {}) }) }
    return at.get(stream)!
  }
  const items = parcel.issues.map((i): Item => {
    const rule = i.origin?.rule, stream = i.origin ? originStream(i.origin, p) : null, streams = i.clash ? new Map(i.clash.pairs.flatMap((x) => endsOf(x) ?? []).map((e) => [e.g, e.stream])) : null
    const m = stream === null ? undefined : known?.models.get(stream), round = m ? m.round : o.round
    // The elements of a clash have the identifiers of now in the rounds of their own disciplines.
    const sent = streams ? [...new Set(streams.values())].reduce((x, s) => withNewIds(x, known?.models.get(s)?.round?.renamed), i) : asSent(i, round)
    const homes = (known ? [...known.models] : []).filter(([s]) => (stream !== null ? s === stream : !streams || [...streams.values()].includes(s)))
    const now = checked(i, p, known), fixed = now?.state === 'fixed', none = fixed || now?.state === 'gone', sample = none ? null : sampleOf(i, m?.delivery, m?.findings, m?.round)
    // Nobody is sent to look for what this version no longer has.
    const els = (none ? [] : sample?.els.length ? sample.els : sent.elements).map((e) => { const home = homes.find(([, x]) => x.els.has(e.g)); const k = home?.[1].els.get(e.g), had = rule === 'RULE_EMPTY_NAME' && k && !k.n ? home?.[1].names?.get(e.g) : undefined; return { e, stream: home?.[0] ?? stream, k, facts: [k?.facts, had && `b${shortName(had, String(k!.num || ''))}`].filter(Boolean).join('\n') } })
    const where = els.map((x) => (x.stream === null ? null : indexOf(x.stream))), whole = !els.length && stream !== null ? indexOf(stream) : null
    const sure = where.length > 0 && where.every((x): x is number => x !== null), nums = sure ? els.map((x) => x.k?.num ?? 0) : [], one = new Set(where).size === 1
    // Each number is of one file: those of a model are only given when they can be trusted there.
    const held = new Set([...new Set(where)].filter((x) => x !== null && numbersHold(models[x].app, els.flatMap((e, k) => (where[k] === x ? [e.k] : []))))), given = nums.map((n, k) => (held.has(where[k]) ? n : 0))
    const ask: Asked | undefined = rule === undefined ? undefined : known?.asks.get(rule), need = (sample?.fields.length ? [] : ask ? ask.need : rule ? needOf(rule, m?.findings ?? []) : []).slice(0, MAX.need).map((x) => line(x, MAX.name))
    const mine = saidBy(i, parcel.who), said = saidIn(mine, i, p, known, now), replies = mine ? repliesTo(i, mine) : [], told = toldOf(i, leftOf(i, now)), news = parcel.news?.get(i.guid), some = !!parcel.news && !parcel.issues.every((x) => parcel.news!.get(x.guid) === news)
    const spot = new Map(els.map((x, k) => [x.e.g, k])), pairs = i.clash && !none && !i.clash.cause.startsWith('duplicates') ? (sent.clash?.pairs ?? []).map((x): [number, number] => { const e = endsOf(x); return [spot.get(e?.[0].g || '-') ?? -1, spot.get(e?.[1].g || '-') ?? -1] }) : []
    // One that crosses all the others is already in the title: the list is shorter, and says it.
    const cross = pairs.length > 1 && pairs.length <= MAX_CROSS && els.length <= 36 && !els.some((_, k) => pairs.every((x) => x.includes(k))) && pairs.every((x) => x[0] >= 0 && x[1] >= 0) && els.every((_, k) => pairs.some((x) => x.includes(k)))
    const title = i.title, passed = passedWith(i, parcel.who), its = o.files?.get(i.guid)
    return {
      n: i.n, title: line(title, MAX.title), priority: i.priority, ...(i.due ? { due: i.due } : {}), ...withText(lines([i.description.trim(), askedText(known?.asked?.get(i.guid), tr), clashText(i, p, known, tr, o.lang ?? 'en')].filter(Boolean).join(' '), MAX.text)),
      els: els.map(({ e, k }): [string, string, string, string] => [line(bareName(k ? k.n : e.n ?? ''), MAX.name), line(k?.c || e.c || '', 60), line((k?.storey || fromRound.get(e.g)?.storey) ?? '', MAX.name), e.g]),
      ...(its && its[0] + its[1] > 0 ? { files: [its[0], its[1]] as [number, number] } : {}), ...(known ? { g: issueMark(i.guid) } : {}), ...(rule && /^RULE_/.test(rule) ? { rule, ...(RULE[rule] && o.title?.(rule) === title ? { std: true as const } : {}) } : {}),
      ...(need.length ? { need } : {}), ...(ask?.want ? { want: lines(ask.want, 400) } : {}), ...(els.some((x) => x.facts) ? { facts: els.map((x) => lines(x.facts, 400)) } : {}),
      ...(whole !== null ? { in: [whole] } : sure ? { in: one ? [where[0] as number] : (where as number[]) } : {}), ...(given.some(Boolean) ? { nums: given } : {}), ...(said ? { said } : {}), ...(none && now ? { [fixed ? 'fixed' : 'gone']: line(now.label, MAX.name) } : {}), ...(sample?.every ? { every: true as const } : {}),
      ...(sample?.fields.length ? { sum: sample.fields.slice(0, MAX.sum).map(([f, n]): [string, number] => [line(f, MAX.name), n]) } : {}), ...(sample && Math.max(0, sample.fields.length - MAX.sum) + sample.more > 0 ? { also: Math.max(0, sample.fields.length - MAX.sum) + sample.more } : {}), ...(sample?.part ? { part: [sample.part.n, sample.part.of] as [number, number] } : {}), ...(sample?.whole ? { whole: sample.whole } : {}),
      ...(told.left?.is === 'some' ? { left: [told.left.n, told.left.of, line(told.left.label, MAX.name)] as [number, number, string] } : told.left?.is === 'part' ? { doubt: [told.left.n, told.left.of, told.left.unsure, line(told.left.label, MAX.name)] as [number, number, number, string] } : told.left?.is === 'unknown' && told.counted ? { were: [told.left.of, line(told.left.made, MAX.name)] as [number, string] } : {}), ...(news && some ? { news } : {}),
      ...(mine && (mine.what !== 'done' || replies.length) ? { told: { what: mine.what, v: line(mine.label, MAX.name), ...(mine.note ? { note: lines(mine.note, MAX_NOTE) } : {}) } } : {}),
      ...(passed ? { passed: { by: line(passed.by, MAX.name), what: passed.what, ...(passed.note ? { note: lines(passed.note, MAX_NOTE) } : {}) } } : {}), ...(i.clash?.cause.startsWith('duplicates') ? { twice: true as const } : {}), ...(cross ? { cross: pairs } : {}),
      ...(replies.length ? { reply: { by: line(replies[replies.length - 1].by, MAX.name), text: lines(replies.map((c) => c.text).join('\n'), MAX.text) } } : {}),
    }
  })
  const own = refOf(p, d), part = line(partText(tr, own), MAX.name)
  return {
    v: 1, project: line(p.name, MAX.name), version: line(d.label, MAX.name), date: localDay(), from: line(o.by, MAX.name), who: line(parcel.who, MAX.name),
    ...(known ? { ref: [mark(p.id), mark(d.id)] as [string, string] } : {}), ...(o.lang && items.some((i) => i.std) ? { lang: o.lang.slice(0, 2) } : {}), ...(models.length ? { models } : {}), ...(own.t || part ? { of: [own.t, part] as [string, string] } : {}), items,
  }
}

const withText = (text: string): { text?: string } => (text ? { text } : {})

/** What its newest version says of it. Null when there is none here to ask. */
function checked(i: Issue, p: Project, known: Known | undefined): Check | null {
  if (i.clash && !i.origin) return clashCheck(i, p, (id) => [...(known?.models.values() ?? [])].find((m) => m.delivery.id === id)?.round)
  const m = i.origin && known?.models.get(originStream(i.origin, p))
  return m ? checkAgainst(i, p, m.findings, m.round ?? null) : null
}

/** How many are left in the newest version of its discipline, as far as it is on this device. */
export const leftNow = (i: Issue, p: Project, known: Known | undefined): Left | null => leftOf(i, checked(i, p, known))

/** "You said it was done in v3", and whether the version of now still finds it. Null when nobody knows. */
function saidIn(last: Said | null, i: Issue, p: Project, known: Known | undefined, now: Check | null): Item['said'] | null {
  if (last?.what !== 'done') return null
  if (i.clash && !i.origin) {
    // Said about one of its disciplines: what they changed may be in any of the two.
    const said = p.deliveries.find((d) => d.id === last.deliveryId), newer = wordsOf(i, p).some((d) => d.at > (said?.at ?? last.at))
    return !newer ? { v: line(last.label, MAX.name), still: false } : now?.state === 'still' ? { v: line(last.label, MAX.name), still: true } : null
  }
  const m = i.origin && known?.models.get(originStream(i.origin, p))
  if (!m) return null
  if (last.deliveryId === m.delivery.id) return { v: line(last.label, MAX.name), still: false }
  return now?.state === 'still' ? { v: line(last.label, MAX.name), still: true } : null
}

/** They said it was done, and the version of now still has it: when, and in which one. */
export function stillAfter(i: Issue, who: string, p: Project, known: Known | undefined): { then: string; now: string } | null {
  const last = saidBy(i, who), now = checked(i, p, known)
  if (!last || now?.state !== 'still' || !saidIn(last, i, p, known, now)?.still) return null
  // A clash is of two models: both versions are of the one they spoke of, or "done in v1, and in v1 it is still there".
  const theirs = p.deliveries.find((d) => d.id === last.deliveryId), newest = theirs && latestIn(p, streamOf(theirs))
  return { then: last.label, now: newest && newest.id !== last.deliveryId ? newest.label : now.label }
}

// ── What is left out, and in what order ───────────────────────────────────────

/** More lines than these say less than the list of what is in them. */
const MAX_CROSS = 12
interface Level { /** Elements that keep their GlobalId, */ ids: number; /** that are listed, */ els: number; /** and that have their number for Revit. */ nums: number; how: boolean; text: number; name: number }
/** Letters of a reply that go in any case. */
const REPLY = 300
const ALL: Level = { ids: MAX.els, els: MAX.els, nums: MAX.nums, how: true, text: MAX.text, name: MAX.name }
/**
 * First the long identifiers, that few people use; then the elements beyond the
 * first ones; then how it is fixed; then the text. What is wrong and where the
 * first one is are never left out of an issue: what goes is the last issue. What
 * was replied to them is what they wait for, and what somebody else said is why
 * it is theirs now: they are cut last, and their own words go with the text.
 */
const LEVELS: readonly Level[] = [
  ALL, { ...ALL, ids: 4 }, { ...ALL, ids: 1 }, { ...ALL, ids: 0 },
  { ...ALL, ids: 0, els: 120 }, { ...ALL, ids: 0, els: 50 }, { ...ALL, ids: 0, els: 20 }, { ...ALL, ids: 0, els: 12, nums: 500 }, { ...ALL, ids: 0, els: 6, nums: 200 }, { ...ALL, ids: 0, els: 4, nums: 60 },
  ...[{ how: false, nums: 0, els: 4 }, { how: false, nums: 0, els: 3, text: 300 }, { how: false, nums: 0, els: 2, text: 80, name: 60 }, { how: false, nums: 0, els: 1, text: 0, name: 40 }].map((x) => ({ ...ALL, ids: 0, ...x })),
]

/** The numbers as link-open reads them. */
function wireNums(nums: readonly number[]): string {
  let last = 0
  return nums.map((n) => { if (!n) return '.'; const d = (n - last).toString(36); last = n; return d }).join(' ')
}

function shortItem({ text: t, more, els: all, facts, nums, in: where, want, need, rule, std, told, passed, reply, sum, also, cross, ...i }: Item, l: Level): { out: Record<string, unknown>; ids: boolean; how: boolean } {
  const els = all.slice(0, l.els), left = all.length - els.length + (more ?? 0), kept = nums?.slice(0, l.nums), size = Math.max(els.length, kept?.length ?? 0), here = facts?.slice(0, els.length), fields = sum?.slice(0, l.how ? MAX.sum : 2), unsaid = (sum?.length ?? 0) - (fields?.length ?? 0) + (also ?? 0)
  return {
    ids: all.length > l.ids && l.ids < MAX.els, how: !l.how && !!(nums || want || (rule && !std)),
    out: {
      ...i, ...(t && l.text ? { text: lines(t, l.text) } : {}), els: els.map(([n, c, s, g], k) => [line(n, l.name), c, s, k < l.ids ? g : '']), ...(left ? { more: left } : {}),
      // How many there are is never left out: without it the examples would be all.
      ...(fields ? { sum: fields } : {}), ...(unsaid ? { also: unsaid } : {}),
      ...(told ? { told: { what: told.what, v: told.v, ...(told.note && l.text ? { note: lines(told.note, l.text) } : {}) } } : {}), ...(passed ? { passed: { by: passed.by, what: passed.what, ...(passed.note ? { note: lines(passed.note, Math.max(l.text, REPLY)) } : {}) } } : {}), ...(reply ? { reply: { by: reply.by, text: lines(reply.text, Math.max(l.text, REPLY)) } } : {}),
      // With its own title, the rule is also what is wrong.
      ...(rule && (l.how || std) ? { rule, ...(std ? { std } : {}) } : {}), ...(need ? { need: l.how ? need : need.slice(0, 2) } : {}), ...(want && l.how ? { want } : {}), ...(here?.some(Boolean) ? { facts: here } : {}),
      ...(where ? { in: (where.length === 1 ? where : where.slice(0, size)).map((x) => x.toString(36)).join('') } : {}), ...(kept?.some(Boolean) ? { nums: wireNums(kept) } : {}), ...(cross && !left ? { cross: cross.flat().map((x) => x.toString(36)).join('') } : {}),
    },
  }
}

function shortened(s: LinkSheet, l: Level, keep: number): unknown {
  const left = s.items.length - keep + (s.more ?? 0), items = s.items.slice(0, keep).map((i) => shortItem(i, l)), ids = items.some((x) => x.ids), how = items.some((x) => x.how)
  return {
    v: 1, project: s.project, version: s.version, date: s.date, from: s.from, who: s.who, ...(s.ref ? { ref: s.ref } : {}), ...(s.lang ? { lang: s.lang } : {}), ...(s.look ? { look: s.look } : {}), ...(s.models ? { models: s.models } : {}), ...(s.of ? { of: s.of } : {}),
    items: items.map((x) => x.out), ...(left ? { more: left } : {}), ...(ids || how ? { cut: { ...(ids ? { ids } : {}), ...(how ? { how } : {}) } } : {}),
  }
}

/** `max` counts the characters of the sheet alone; the default leaves room for the address. */
export async function packSheet(s: LinkSheet, max = MAX_PACKED): Promise<string> {
  const top = Math.min(s.items.length, MAX.items), pack = (level: Level, keep: number): Promise<string> => deflate(JSON.stringify(shortened(s, level, keep)))
  // The logo goes when it takes the place of nothing: its colours are fifty letters.
  if (s.look?.l) { const p = await pack(ALL, top); if (p.length <= max) return p; s = { ...s, look: { c: s.look.c } } }
  for (const level of LEVELS) { const p = await pack(level, top); if (p.length <= max) return p }
  // Not even bare: the most urgent that fit.
  const bare = LEVELS[LEVELS.length - 1]
  let fits = 0, over = top, best = await pack(bare, 0)
  while (over - fits > 1) { const mid = (fits + over) >> 1, p = await pack(bare, mid); if (p.length <= max) { fits = mid; best = p } else over = mid }
  return best
}

// ── gzip and base64url ────────────────────────────────────────────────────────

export async function deflate(text: string): Promise<string> {
  const b = await pipe(new TextEncoder().encode(text), new CompressionStream('gzip'))
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
