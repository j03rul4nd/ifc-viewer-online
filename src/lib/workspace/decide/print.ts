// ─── What was decided about, and whether it is still the same ────────────────
// Pure. A print says how a thing was when somebody decided. Later it is looked
// for by its elements, followed through their new ids, and compared with what
// was ACCEPTED, never with the version before: ten versions that each add 4 mm
// are 4 cm.
//
// The rule for every doubt: if it is not certain that this is the thing that was
// accepted, it was not accepted, and `why` says what was missing.

import { emptyProperty, groupOf } from '../projects/model'
import { isOption, officialOf } from '../projects/lines'
import type { ClashCause, ClashElement, ClashRun } from '../round-clash/types'
import type { RoundItem, UnknownWhy } from '../round/types'
import { isBlind, liveOf } from './line'
import { SAME, type ClashEnd, type ClashPrint, type Decision, type Print, type PrintDiff, type ProblemPrint, type Standing } from './types'

// ── Problems ──────────────────────────────────────────────────────────────────

const EMPTY_PROPERTY = 'RULE_EMPTY_PROPERTY_VALUE', DUPLICATE = 'RULE_DUPLICATE_GUID'
/** One line for each set that is missing: another set missing on the same element is another problem. */
const ONE_EACH = new Set(['RULE_MISSING_PROPERTY_SET'])
const cut = (s: string, max: number): string => (s.length > max ? s.slice(0, max) : s)

/** "None of the 45 pipes…", "12 more…": how many, taken out of the sentence. */
const howMany = (m: string): number | undefined => { const n = /\d+/.exec(m)?.[0]; return n ? Number(n) : undefined }

/**
 * What it said was wrong, with its values and without what changes on every
 * export: STEP numbers, how many elements the line speaks for (`count` has it),
 * and the share of proxies in the whole model, which is not about this element.
 * What is between quotes is somebody's text and stays as it is.
 */
export function sentence(rule: string, m: string): string {
  const said = m.replace(/"[^"]*"|\s*\(#\d+\)|#\d+/g, (x) => (x[0] === '"' ? x : x[0] === '#' ? '#' : ''))
  if (rule === EMPTY_PROPERTY) return said.replace(/ \(\d+ elements\)(?=\.?$)/, '')
  return rule === 'RULE_PROXY_OVERUSE' ? said.replace(/\d+(?:\.\d+)?%/, '%') : said
}

type Shape = 'element' | 'nameless' | 'property' | 'all' | 'more' | 'not-kept' | 'file'
function shapeOf(i: Pick<RoundItem, 'rule' | 'el' | 'm' | 'count'>): Shape {
  if (i.el) return i.el.g ? 'element' : 'nameless'
  if (!i.m) return 'not-kept'
  if (i.rule === EMPTY_PROPERTY) return emptyProperty(i) ? 'property' : 'more'
  return i.count ? 'all' : 'file'
}

/** The other element of a problem between two (their ids are in the id of the item), as "one~other", always in the same order. */
const pairIn = (i: RoundItem, g: string): string => { const m = /~([^|~]+)(?:\|\d+)?$/.exec(i.id); return m && i.id.startsWith(`${i.rule}|${g}~`) ? [g, m[1]].sort().join('~') : g }
const digits = (m: string): string => m.replace(/\d+(?:[.,]\d+)*/g, '#')

/**
 * How a problem is now. Two that cannot be told apart (the same rule and words
 * and no GlobalId, or a repeated one) say in `count` how many they are: use
 * printsOf(), which sees all of them. Alone, it is one.
 */
export function printOf(i: RoundItem, alike = 1): ProblemPrint {
  const { rule } = i, shape = shapeOf(i), g = i.el?.g || null, n = cut(i.el?.n ?? '', 300), c = cut(i.el?.c ?? '', 120)
  // The value it has goes with the reason: another wrong value is another problem.
  let m = cut(sentence(rule, i.m) + (i.v ? ` "${i.v.replace(/"/g, '”')}"` : ''), 4000), count: number | undefined = alike > 1 ? alike : undefined
  if (shape === 'property') count = groupOf({ n: `(${/\((\d+) elements\)\.?$/.exec(i.m)?.[1] ?? 1} elements)` })
  if (shape === 'all' || shape === 'more') { count = howMany(i.m); m = m.replace(/\d+/, '#') }
  if (shape === 'not-kept') count = i.count?.after ?? undefined
  const key = shape === 'element' ? pairIn(i, g!)
    : shape === 'property' ? emptyProperty(i)
      : shape === 'nameless' ? `${c}|${n}|${digits(m)}`
        : shape === 'all' ? '(all)' : shape === 'file' ? '(file)' : `(${shape})`
  return { k: 'problem', rule, key: cut(`${rule}|${key}`, 1900), g, n, c, m, ...(i.q ? { q: i.q } : {}), ...(count === undefined ? {} : { count }), ...(shape === 'property' && i.ids ? { ids: i.ids } : {}) }
}

/** The prints of a round, in its order. */
export function printsOf(items: readonly RoundItem[]): ProblemPrint[] {
  const all = items.map((i) => printOf(i)), times = new Map<string, number>(), like = (p: ProblemPrint): string => `${p.key}\n${p.m}`
  // One that is only known from the version before is not one more now.
  all.forEach((p, k) => { if (!items[k].old && isNow(items[k])) times.set(like(p), (times.get(like(p)) ?? 0) + 1) })
  return all.map((p) => { const n = times.get(like(p)) ?? 1; return n > 1 && p.count === undefined ? { ...p, count: n } : p })
}
/** It fails in this version, whatever happened before. */
export const isNow = (i: Pick<RoundItem, 'state' | 'old'>): boolean => i.state === 'new' || i.state === 'same' || (i.state === 'unknown' && !i.old)
/** Of the ones nobody could compare, the ones that do fail in this version. A line that only says how many were not listed may be of the version before alone. */
export const failsAnyway = (i: Pick<RoundItem, 'state' | 'old' | 'count'>): boolean => i.state === 'unknown' && !i.old && !(i.count && !i.count.after)

// ── Clashes ───────────────────────────────────────────────────────────────────

/** Its discipline: that of the current version, when an option took its place. */
const placeIn = (run: Pick<ClashRun, 'sides'>, e: ClashElement): string => officialOf(run.sides[e.d]?.stream ?? '')
const order = (a: ClashEnd, b: ClashEnd): number => (a.s < b.s ? -1 : a.s > b.s ? 1 : a.g < b.g ? -1 : a.g > b.g ? 1 : a.n < b.n ? -1 : a.n > b.n ? 1 : 0)
type Vec = [number, number, number]
const back = (r: Vec): Vec => [-r[0], -r[1], -r[2]]

export function printOfClash(run: Pick<ClashRun, 'sides' | 'clashes'>, i: number): ClashPrint {
  const x = run.clashes[i], end = (e: ClashElement): ClashEnd => ({ s: placeIn(run, e), g: e.g, n: cut(e.n, 300), c: cut(e.c, 120) })
  const a = end(x.a), b = end(x.b), flip = order(a, b) > 0
  return { k: 'clash', a: flip ? b : a, b: flip ? a : b, kind: x.kind, ...(x.depth === undefined ? {} : { depth: x.depth }), ...(x.rel ? { rel: flip ? back(x.rel) : x.rel } : {}), ...(x.size ? { size: x.size } : {}) }
}

/**
 * The name of a cause that does not change when crossings are added to it. By
 * what makes it one: never by its crossings, nor by how many there are. A lone
 * crossing and a group of the same kind on the same storey are one family.
 */
export function familyOf(cause: ClashCause, run: Pick<ClashRun, 'sides' | 'clashes'>): string {
  const x = run.clashes[cause.show] ?? run.clashes[cause.clashes[0]], s = (e: ClashElement): string => placeIn(run, e)
  const two = (f: (e: ClashElement) => string): string => [f(x.a), f(x.b)].sort().join('~')
  switch (cause.kind) {
    case 'moved-model': return `moved-model|${two(s)}`
    case 'duplicates': return `duplicates|${two(s)}`
    case 'one-element': { const m = cause.main ?? x.a, other = x.a.d === m.d && x.a.g === m.g ? x.b : x.a; return `one-element|${s(other)}|${s(m)}|${m.g || m.n}` }
    // Without its height: it is an average that moves with every crossing.
    case 'repeated': return `repeated|${two((e) => `${s(e)}/${e.c}/${e.t ?? ''}`)}|${cause.params.where ?? ''}`
    default: return `same|${two((e) => `${s(e)}/${e.c}`)}|${cause.storeys[0] ?? ''}`
  }
}

// ── What holds about one thing ────────────────────────────────────────────────

/** Where a thing is being looked at. Make it once for a whole list (./context): the log is put in order for it, and that order is kept with it. */
export interface Ctx {
  /** The GlobalId now of the element that had this one when it was decided; null when nobody can say. `stream`: its discipline. */
  rename(g: string, stream: string): string | null
  /** Why `rename` said null, or why its answer is only a guess. Null: there is no doubt (it was deleted, it kept its id). */
  why?(g: string, stream: string): UnknownWhy | null
  /** Today, yyyy-mm-dd, where the person is. */
  today: string
  deliveryId: string
  stream: string
  /** Has that version been followed by another of its own chain, here? */
  after(deliveryId: string): boolean
  /** By version, the degrees the building has turned as a whole since then (turnBetween). */
  turns?: ReadonlyMap<string, number>
  /** Is that chain an option of this discipline that became this version, or one before it? What was decided on it goes on here. */
  became?(stream: string): boolean
  /** Has that other discipline a version here, with a review of its own? Without it, it is taken not to. */
  asks?(stream: string): boolean
  /** Is this issue still open? Without it, one that was assigned is taken to be. */
  open?(issue: string): boolean
}

interface Line { d: Decision; prints: Print[] }
/** What the elements a line was about are called here. Decided in this very version: its own ids are the ones of now. The other end of a clash may have changed since. */
const nameIn = (d: Decision, k: Print['k'], ctx: Ctx) => (g: string, s: string): string | null => (d.deliveryId === ctx.deliveryId && (k === 'problem' || s === officialOf(ctx.stream)) ? g : ctx.rename(g, s || d.stream))
interface Index { slots: Map<string, Line[]>; doubts: Map<string, UnknownWhy> }

/** Where a print is looked for: the same elements and rule. What it says is compared after. */
function slotOf(p: Print, name: (g: string, s: string) => string | null, s: string): string | null {
  if (p.k === 'problem') {
    if (p.g === null || p.rule === DUPLICATE) return p.key
    const rest = p.key.slice(p.rule.length + 1), ids = (rest === p.g ? [rest] : rest.split('~')).map((g) => name(g, s))
    return ids.includes(null) ? null : `${p.rule}|${ids.sort().join('~')}`
  }
  const ends = [p.a, p.b].map((e) => { const g = e.g ? name(e.g, e.s) : `\u0000${e.c}/${e.n}`; return g === null ? null : `${e.s}|${g}` })
  return ends.includes(null) ? null : `${p.kind}:${ends.sort().join('~')}`
}
const idsIn = (p: Print): Array<[string, string]> => (p.k === 'clash' ? [p.a, p.b].flatMap((e): Array<[string, string]> => (e.g ? [[e.g, e.s]] : [])) : p.g === null || p.rule === DUPLICATE ? [] : p.key.slice(p.rule.length + 1).split('~').map((g) => [g, '']))
/** The same requirement under another name is found by what it asks. Null: it does not say. */
const askOf = (p: Print, slot: string | null): string | null => (p.k === 'problem' && p.q && p.g !== null && slot !== null ? `?${p.m}|${p.q.join('|')}|${slot.slice(p.rule.length + 1)}` : null)
/** What a thing looks like from outside: one whose way was lost may be any that looks like it. */
const looks = (p: Print): string => (p.k === 'problem' ? `${p.rule}|${p.c}|${p.n}` : [p.a, p.b].map((e) => `${e.s}|${e.c}|${e.n}`).sort().join('~'))

function build(log: readonly Decision[], ctx: Ctx): Index {
  const slots = new Map<string, Line[]>(), doubts = new Map<string, UnknownWhy>()
  for (const said of liveOf(log)) {
    // An option answers for itself, and for the version it became; the current version, for its options too.
    const on = isOption(said.stream) && said.stream !== ctx.stream
    if (on && !ctx.became?.(said.stream)) continue
    const d = on ? { ...said, stream: officialOf(said.stream) } : said
    const here = d.deliveryId === ctx.deliveryId
    for (const p of d.prints) {
      if (p.k === 'problem' && d.stream !== ctx.stream && d.stream !== officialOf(ctx.stream)) continue
      // Decided in this very version: its own ids are the ones of now. The other end of a clash may have changed since.
      const own = (s: string): boolean => here && (p.k === 'problem' || s === officialOf(ctx.stream)), slot = slotOf(p, nameIn(d, p.k, ctx), d.stream)
      if (d.what === 'accept') for (const [g, s] of idsIn(p)) { if (own(s)) continue; const w = ctx.why ? ctx.why(g, s || d.stream) : slot === null ? 'not-recognised' : null; if (w) doubts.set(looks(p), w) }
      if (d.what === 'accept' && p.k === 'clash' && !here && (!p.a.g || !p.b.g)) doubts.set(looks(p), 'not-recognised')
      if (slot === null) continue
      for (const k of [slot, askOf(p, slot)]) {
        if (k === null) continue
        const at = slots.get(k), last = at?.[at.length - 1]
        if (last?.d === d) last.prints.push(p)
        else if (at) at.push({ d, prints: [p] })
        else slots.set(k, [{ d, prints: [p] }])
      }
    }
  }
  return { slots, doubts }
}
const kept = new WeakMap<readonly Decision[], { rename: Ctx['rename']; deliveryId: string; stream: string; index: Index }>()
function indexOf(log: readonly Decision[], ctx: Ctx): Index {
  const k = kept.get(log)
  if (k && k.rename === ctx.rename && k.deliveryId === ctx.deliveryId && k.stream === ctx.stream) return k.index
  const index = build(log, ctx)
  kept.set(log, { rename: ctx.rename, deliveryId: ctx.deliveryId, stream: ctx.stream, index })
  return index
}

/** What is between quotes is one word: a name is not cut in two. */
const words = (s: string): string[] => s.split(/("[^"]*"|\s+)/).filter(Boolean), bare = (s: string): string => /^"([^"]*)"$/.exec(s)?.[1] || s
/** The part of two sentences that is different, in whole words. */
function between(a: string, b: string): { from: string; to: string } {
  const x = words(a), y = words(b)
  let i = 0, j = 0
  while (i < x.length && i < y.length && x[i] === y[i]) i++
  while (j < x.length - i && j < y.length - i && x[x.length - 1 - j] === y[y.length - 1 - j]) j++
  const f = x.slice(i, x.length - j).join('').trim(), t = y.slice(i, y.length - j).join('').trim()
  return f && t ? { from: bare(f), to: bare(t) } : { from: a, to: b }
}

type Verdict = { with: Print; diff: PrintDiff | null }
/** Null: it is not about this one. `taken`: accepted ones that are still there as they were, and so are not this one changed. */
function judge(was: readonly Print[], p: Print, here: boolean, taken?: ReadonlySet<Print>): Verdict | null {
  if (p.k === 'problem') {
    const list = was as readonly ProblemPrint[], exact = list.find((x) => x.m === p.m)
    // The element says the same: it is the rule that asks for another thing.
    if (exact?.q && p.q && exact.q.join('|') !== p.q.join('|')) { const same = list.find((x) => x.m === p.m && x.q?.join('|') === p.q!.join('|')); if (!same) return { with: exact, diff: { what: 'asks', of: p.q[0], from: exact.q[1], to: p.q[1] } } }
    if (exact) { const from = exact.count ?? 1, to = p.count ?? 1; return { with: exact, diff: to > from ? { what: 'more', from, to } : null } }
    if (ONE_EACH.has(p.rule)) return null
    const free = taken ? list.filter((x) => !taken.has(x)) : list, old = free.find((x) => digits(x.m) === digits(p.m)) ?? (free.length === 1 ? free[0] : null)
    return old && { with: old, diff: { what: 'value', ...between(old.m, p.m) } }
  }
  let best: Verdict | null = null
  for (const x of was as readonly ClashPrint[]) {
    const diff = clashDiff(x, p, here)
    if (!diff) return { with: x, diff }
    best ??= { with: x, diff }
  }
  return best
}

const EPS = 1e-9, mm = (v: number): number => Math.round(v * 1000) / 1000
function clashDiff(was: ClashPrint, p: ClashPrint, here: boolean): PrintDiff | null {
  if (was.depth !== undefined && p.depth !== undefined && p.depth > was.depth + SAME.depth + EPS) return { what: 'deeper', from: was.depth, to: p.depth }
  // Copies have no depth. Two that cross and could not be measured are the same only in the run they were accepted in.
  if ((was.depth === undefined) !== (p.depth === undefined) || (was.depth === undefined && p.kind === 'hard' && !here)) return { what: 'not-measured' }
  if ((was.rel === undefined) !== (p.rel === undefined)) return { what: 'not-measured' }
  if (!was.rel || !p.rel) return null
  // Seen from the other end when new ids changed which one goes first; between two disciplines that never happens.
  const off = (r: Vec): number => Math.hypot(...r.map((v, k) => v - p.rel![k])), by = was.a.s === was.b.s ? Math.min(off(was.rel), off(back(was.rel))) : off(was.rel)
  const better = Math.max(0, (was.depth ?? 0) - (p.depth ?? 0))
  if (by > SAME.rel + better + EPS) return { what: 'moved', by: mm(by) }
  // Kept since later than the rest: without it in both, there is nothing to say.
  const grew = was.size && p.size ? p.size.map((v, k) => v - was.size![k]) : [], most = grew.indexOf(Math.max(...grew))
  return most >= 0 && grew[most] > SAME.rel + EPS ? { what: 'bigger', from: was.size![most], to: p.size![most] } : null
}

const FAR = 0.25, DEG = 180 / Math.PI
/**
 * The whole building turned, seen from above, and nothing changed inside it. Not
 * a guess: where one element is from the other turned by the same angle in at
 * least three crossings and in nine of every ten. If only one of the two models
 * had turned, each crossing would have changed in its own way.
 *
 * Three at least, and not all looking the same way: a row of pipes that slid
 * together looks like a turn too.
 */
function turnOf(pairs: ReadonlyArray<readonly [Print | undefined, Print]>): number | null {
  const seen: Array<{ from: number; turn: number | null }> = []
  pairs.forEach(([was, p]) => {
    if (was?.k !== 'clash' || p.k !== 'clash' || !was.rel || !p.rel) return
    const d = clashDiff(was, p, false)
    if (d && d.what !== 'moved') return
    const [a, b] = [was.rel, p.rel], flat = Math.hypot(a[0], a[1])
    // One over the other: it looks the same from any side.
    if (flat < FAR) return
    const from = Math.atan2(a[1], a[0]) * DEG, same = Math.abs(Math.hypot(b[0], b[1]) - flat) <= SAME.rel && Math.abs(a[2] - b[2]) <= SAME.rel
    seen.push({ from, turn: same ? angle(Math.atan2(b[1], b[0]) * DEG - from) : null })
  })
  // The middle one, and how many agree with it. Those that did not turn are against it.
  const mid = seen.flatMap((x) => (x.turn === null ? [] : [x.turn])).sort((a, b) => a - b), by = mid[mid.length >> 1]
  if (by === undefined || Math.abs(by) < 0.5) return null
  const agree = seen.filter((x) => x.turn !== null && Math.abs(angle(x.turn - by)) <= 1)
  if (agree.length < 3 || agree.length < seen.length * 0.9 || !agree.some((x) => { const d = Math.abs(angle(x.from - agree[0].from)); return d > 20 && d < 160 })) return null
  return by
}
/** Degrees the building turned as a whole between two searches, seen in all they have in common, accepted or not. Null: it did not, or nobody can say. */
export function turnBetween(was: Pick<ClashRun, 'sides' | 'clashes'>, now: Pick<ClashRun, 'sides' | 'clashes'>, rename: Ctx['rename']): number | null {
  const then = new Map<string, Print>()
  was.clashes.forEach((c, i) => { const p = printOfClash(was, i), k = c.a.g && c.b.g ? slotOf(p, rename, '') : null; if (k !== null) then.set(k, p) })
  return turnOf(now.clashes.map((_, i) => { const p = printOfClash(now, i); return [then.get(slotOf(p, (g) => g, '')!), p] as const }))
}
/** As it would be now if the building had only turned. The box along the axes is another one then: it is not compared. */
const turnedBy = (p: ClashPrint, deg: number): ClashPrint => { const [x, y, z] = p.rel!, c = Math.cos(deg / DEG), s = Math.sin(deg / DEG), { size: _, ...rest } = p; return { ...rest, rel: [x * c - y * s, x * s + y * c, z] } }
const angle = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180

/**
 * A field that is empty in many elements, one by one: it holds for the ones it
 * was said of. Several decisions may cover it between them.
 */
function standEach(p: ProblemPrint, lines: readonly Line[], ctx: Ctx): (Standing & { with?: Print }) | null {
  const taken = new Set<string>(), idsOf = ({ d, prints }: Line): string[] => { const name = nameIn(d, 'problem', ctx); return prints.flatMap((x) => (x.k === 'problem' && x.ids) || []).map((g) => name(g, d.stream) ?? `?${g}`) }
  // The newest first: an element that was decided about again is of the later line, and of no other.
  const known = lines.map((l) => { const ids = new Set(idsOf(l).filter((g) => !taken.has(g))); ids.forEach((g) => taken.add(g)); return { ...l, ids } }), mine = known.find((l) => p.ids!.some((g) => l.ids.has(g)))
  if (!mine) return lines.some((l) => l.prints.some((x) => x.k === 'problem' && !x.ids)) ? null : { state: 'open' }
  const { d } = mine, all = known.filter((l) => l.d.what === d.what), had = p.ids!.filter((g) => all.some((l) => l.ids.has(g))).length
  // Ten were accepted, seven were filled in and one is new: 10 → 4, and not "one more than 3".
  const said = new Set(all.flatMap((l) => [...l.ids])), lost = [...said].filter((g) => g[0] === '?' && ctx.why?.(g.slice(1), d.stream)).length
  const diff: PrintDiff | undefined = had < p.ids!.length ? { what: 'more', from: said.size, to: p.ids!.length, stay: had, ...(lost ? { lost } : {}) } : undefined, was = mine.prints[0]
  if (d.what === 'accept') return diff ? { state: 'changed', by: d, diff, with: was } : { state: 'accepted', by: d, with: was }
  if (d.what === 'assign') return d.issue && ctx.open && !ctx.open(d.issue) ? { state: 'open' } : { state: 'assigned', by: d }
  const due = !!diff || (d.day ? ctx.today >= d.day : ctx.after(d.deliveryId))
  return { state: due ? 'due' : 'later', by: d, ...(diff ? { diff } : {}) }
}

function stand(p: Print, ix: Index, ctx: Ctx, taken?: ReadonlySet<Print>): Standing & { with?: Print } {
  const slot = slotOf(p, (g) => g, ''), ask = askOf(p, slot), at = slot === null ? undefined : ix.slots.get(slot) ?? (ask === null ? undefined : ix.slots.get(ask))
  if (p.k === 'problem' && at?.length) {
    if (p.ids) { const x = standEach(p, at, ctx); if (x) return x }
    // It was accepted one by one and now only the number is known: the number proves nothing.
    else if (at[0].d.deliveryId !== ctx.deliveryId && at.some((l) => l.prints.some((x) => x.k === 'problem' && x.ids))) return { state: 'open', why: 'no-snapshot' }
  }
  const noId = p.k === 'clash' && (!p.a.g || !p.b.g)
  for (const { d, prints } of at ?? []) {
    const here = d.deliveryId === ctx.deliveryId
    // Without a GlobalId it is known by its name and measures, and only in the search it was seen in.
    if (noId && !here) continue
    const v = judge(prints, p, here, taken)
    if (!v || (noId && v.diff)) continue
    // Decided later than what is on screen: it holds for what is the same, and says nothing of how this one "became".
    if (v.diff && !here && !ctx.after(d.deliveryId) && later(d, p, ctx)) continue
    const diff = v.diff ?? undefined, by = d
    if (d.what === 'accept') { if (isBlind(p)) continue; return diff ? { state: 'changed', by, diff, with: v.with } : { state: 'accepted', by, with: v.with } }
    if (d.what === 'assign') return d.issue && ctx.open && !ctx.open(d.issue) ? { state: 'open' } : { state: 'assigned', by }
    // What was put off was that; if it got worse, it does not wait. If not, it comes back where it was put off and not in the review of the other discipline too, as one that was assigned.
    const theirs = p.k === 'clash' && officialOf(d.stream) !== officialOf(ctx.stream) && !!ctx.asks?.(d.stream)
    const due = !!diff || (!theirs && (d.day ? ctx.today >= d.day : ctx.after(d.deliveryId)))
    return { state: due ? 'due' : 'later', by, ...(diff ? { diff } : {}) }
  }
  const why = isBlind(p) ? undefined : ix.doubts.get(looks(p))
  return { state: 'open', ...(why ? { why } : {}) }
}
/** Was it decided in a version that comes after the one on screen? Only known inside its chain: between two disciplines, a change of the other one is a change. */
const later = (d: Decision, p: Print, ctx: Ctx): boolean => p.k === 'problem' || d.stream === ctx.stream

const clean = ({ with: _, ...s }: Standing & { with?: Print }): Standing => s
/** What holds today about one thing. For a list, standings(). */
export const standing = (p: Print, log: readonly Decision[], ctx: Ctx): Standing => standings([p], log, ctx)[0]

/**
 * The same for everything there is in one version, in its order. It knows a
 * little more than one by one: an accepted problem that is still there as it was
 * is not also "the one that changed" into another on the same element, and a
 * building that turned as a whole has changed nothing of what was accepted.
 */
export function standings(prints: readonly Print[], log: readonly Decision[], ctx: Ctx): Standing[] {
  const ix = indexOf(log, ctx), out = prints.map((p) => stand(p, ix, ctx)), taken = new Set<Print>()
  for (const s of out) if (s.with && !s.diff) taken.add(s.with)
  const all = turnOf(out.map((s, i) => [s.with, prints[i]]))
  return out.map((s, i): Standing => {
    if (s.diff?.what === 'value' && s.with && taken.has(s.with)) return clean(stand(prints[i], ix, ctx, taken))
    const p = prints[i], turn = (s.by && ctx.turns?.get(s.by.deliveryId)) ?? all
    if (turn === null || s.state !== 'changed' || s.diff?.what !== 'moved' || s.with?.k !== 'clash' || p.k !== 'clash' || clashDiff(turnedBy(s.with, turn), p, false)) return clean(s)
    return { state: 'accepted', by: s.by, turned: Math.round(turn * 10) / 10 + 0 }
  })
}

/** A line that accepted something, with what it still says. `lost`: of that, what nobody can say whether it is here. */
export interface Accepting { d: Decision; prints: Print[]; lost: Print[] }
/**
 * What is accepted today, line by line, the newest first. What was decided again
 * later (two tabs at once, or another day) is told by the later line and by no
 * other: "Clara accepted 12" is false of 12 that were then given to Ana.
 */
export function acceptedOf(log: readonly Decision[], ctx: Ctx): Accepting[] {
  const said = new Map<string, Print[]>(), out: Accepting[] = []
  for (const d of liveOf(log)) {
    if (isOption(d.stream) && d.stream !== ctx.stream) continue
    const prints: Print[] = [], lost: Print[] = [], mine: Array<[string, Print]> = []
    for (const x of d.prints) {
      if (x.k === 'problem' && d.stream !== ctx.stream && d.stream !== officialOf(ctx.stream)) continue
      const name = nameIn(d, x.k, ctx), at = (g: string, s: string): string => name(g, s) ?? `?${g}`, unsure = (g: string, s: string): boolean => name(g, s) === null && (ctx.why ? !!ctx.why(g, s || d.stream) : true)
      const p: Print = x.k === 'problem' && x.ids ? { ...x, ids: x.ids.map((g) => at(g, d.stream)) } : x, slot = slotOf(x, at, d.stream)!, after = said.get(slot) ?? []
      mine.push([slot, p])
      if (d.what !== 'accept') continue
      if (p.k === 'problem' && x.k === 'problem' && p.ids) {
        if (after.some((y) => y.k === 'problem' && !y.ids)) continue
        const taken = new Set(after.flatMap((y) => (y.k === 'problem' && y.ids) || [])), left = p.ids.flatMap((g, k) => (taken.has(g) ? [] : [k]))
        if (!left.length) continue
        const far = left.filter((k) => unsure(x.ids![k], d.stream))
        prints.push({ ...p, ids: left.map((k) => p.ids![k]) }); if (far.length) lost.push({ ...p, ids: far.map((k) => p.ids![k]) })
        continue
      }
      // Several can be wrong in one element: only when they can be told apart is one still said by this line.
      if (after.some((y) => y.k === 'clash' || p.k === 'clash' || y.m === p.m) || (p.k === 'problem' && after.length === 1 && !ONE_EACH.has(p.rule) && d.prints.filter((y) => y.k === 'problem' && y.key === p.key).length === 1)) continue
      prints.push(p)
      if (idsIn(p).some(([g, s]) => unsure(g, s)) || (p.k === 'clash' && d.deliveryId !== ctx.deliveryId && (!p.a.g || !p.b.g))) lost.push(p)
    }
    for (const [slot, p] of mine) said.set(slot, [...(said.get(slot) ?? []), p])
    if (prints.length) out.push({ d, prints, lost })
  }
  return out
}
/** The two ends of a clash, as `ClashTrend.untold` writes them. */
export const pairNow = (p: ClashPrint, d: Decision, ctx: Ctx): string => slotOf(p, (g, s) => nameIn(d, 'clash', ctx)(g, s) ?? `?${g}`, d.stream)!.replace(/^\w+:/, '')

/** Every line about one thing, the newest first, with the ones taken back: its story. Two that were written at once are both here. */
export function storyOf(p: Print, log: readonly Decision[], ctx: Ctx): Array<{ d: Decision; undone?: Decision }> {
  const undone = new Map<string, Decision>()
  for (const d of liveOf(log, true)) if (d.what === 'undo' && d.of) undone.set(d.of, d)
  const plain = log.filter((d) => d.what !== 'undo'), slot = slotOf(p, (g) => g, '')
  return (slot === null ? [] : build(plain, ctx).slots.get(slot) ?? []).map(({ d }) => { const u = undone.get(d.id); return u ? { d, undone: u } : { d } })
}
