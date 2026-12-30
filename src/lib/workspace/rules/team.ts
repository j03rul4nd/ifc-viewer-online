// ─── A rule set that several people write ────────────────────────────────────
// Copies that remember where they come from, tags, filters, and joining what two
// people changed at the same time. Nothing here decides for a person: what one
// alone touched is taken from who touched it, and what both changed is shown.
//
// Pure.

import type { EirRule } from '../../eir/eir-types'
import type { RuleSet, RuleSetVersion, SetStatus } from '../../../components/workspace/sections/rules/rules-lib'
import { join, openThreads, type Message } from '../threads/model'

const eq = (a: unknown, b: unknown): boolean => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b))
/** The order in which the fields were written says nothing. */
function sorted(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sorted)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)]))
  return v
}
const last = (s: RuleSet): RuleSetVersion => s.versions[s.versions.length - 1]

// ── State ────────────────────────────────────────────────────────────────────

/** What a list shows: a set taken out of use is that before anything else. */
export type SetState = SetStatus | 'withdrawn'
export const stateOf = (s: RuleSet): SetState => (s.withdrawn ? 'withdrawn' : last(s).status)

/** Back to who wrote it. Only while it waits for somebody's yes. */
export const backToDraft = (s: RuleSet): RuleSet =>
  last(s).status === 'review' ? { ...s, versions: [...s.versions.slice(0, -1), { ...last(s), status: 'draft' }] } : s
/** Projects that use it keep it; it is not offered to new ones. */
export const setWithdrawn = (s: RuleSet, by: string | null, at: string): RuleSet => {
  const { withdrawn: _, ...rest } = s
  return by === null ? rest : { ...rest, withdrawn: { by, at } }
}
/** Notes and questions that nobody has closed, on the set or on a rule it still has. */
export const openOf = (s: RuleSet): number => {
  const has = new Set(last(s).rules.map((r) => r.id))
  return openThreads(s.talk ?? []).filter((t) => !t.on || has.has(t.on)).length
}

/** Something written in it, and not only a state that was changed: what would be lost by going back to `base`. */
export const wroteIn = (base: RuleSet, s: RuleSet): boolean => {
  const of = (x: RuleSet): unknown => [x.name, x.discipline, x.tags ?? [], (x.talk ?? []).filter((m) => !m.does), x.comments, x.versions.map((v) => [v.version, v.rules])]
  return !eq(of(base), of(s))
}

// ── Tags and filters ─────────────────────────────────────────────────────────

export const MAX_TAGS = 12
const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
/** "Fire, FIRE , hospital" is two tags. The first way of writing it stays. */
export function cleanTags(l: readonly string[]): string[] {
  const out = new Map<string, string>()
  for (const x of l) { const t = x.trim().replace(/^#/, '').replace(/\s+/g, ' ').slice(0, 40); if (t && !out.has(fold(t))) out.set(fold(t), t) }
  return [...out.values()].slice(0, MAX_TAGS)
}
/** All the tags in use, the most used first. */
export function tagsOf(sets: readonly RuleSet[]): string[] {
  const n = new Map<string, { t: string; n: number }>()
  for (const s of sets) for (const t of new Set([...(s.tags ?? []), ...last(s).rules.flatMap((r) => r.tags ?? [])])) { const k = fold(t), h = n.get(k); if (h) h.n++; else n.set(k, { t, n: 1 }) }
  return [...n.values()].sort((a, b) => b.n - a.n || a.t.localeCompare(b.t)).map((x) => x.t)
}
export interface SetFilter { q?: string; tag?: string; state?: SetState; /** Ids of the sets the chosen project uses. */ only?: ReadonlySet<string> }
/** `text` gives what a rule says on the screen, so that people find what they read. */
export function filterSets(sets: readonly RuleSet[], f: SetFilter, text: (r: EirRule) => string = () => ''): RuleSet[] {
  const words = fold(f.q ?? '').split(/\s+/).filter(Boolean), tag = f.tag && fold(f.tag)
  return sets.filter((s) => {
    const rules = last(s).rules
    if (f.state ? stateOf(s) !== f.state : s.withdrawn && !words.length) return false
    if (f.only && !f.only.has(s.id)) return false
    if (tag && !(s.tags ?? []).some((t) => fold(t) === tag) && !rules.some((r) => r.tags?.some((t) => fold(t) === tag))) return false
    if (!words.length) return true
    const own = fold([s.name, s.discipline, ...(s.tags ?? []), last(s).author].join(' '))
    const rest = words.filter((w) => !own.includes(w))
    return !rest.length || rules.some((r) => { const x = fold([text(r), r.entity, ...(r.tags ?? []), r.message ?? ''].join(' ')); return rest.every((w) => x.includes(w)) })
  })
}

// ── Copies ───────────────────────────────────────────────────────────────────

/** A set of its own that remembers which version it comes from. The rules keep their ids: that is how a later change of the original is recognised. */
export function copySet(s: RuleSet, v: RuleSetVersion, name: string, author: string, date: string, note: string): RuleSet {
  return {
    id: crypto.randomUUID(), name, discipline: s.discipline, ...(s.tags?.length ? { tags: [...s.tags] } : {}),
    versions: [{ version: 1, author, date, status: 'draft', note, rules: v.rules.map((r) => ({ ...r })) }], comments: [],
    from: { set: s.id, name: s.name, version: v.version },
  }
}

/** What a version is compared with: the one before it, or for the first of a copy, the version of the original it came from. */
export function beforeOf(s: RuleSet, v: RuleSetVersion, sets: readonly RuleSet[]): { rules: EirRule[]; version: number; original?: string } | null {
  const prev = s.versions[s.versions.indexOf(v) - 1]
  if (prev) return { rules: prev.rules, version: prev.version }
  const o = s.from && sets.find((x) => x.id === s.from!.set), w = o?.versions.find((x) => x.version === (s.from!.start ?? s.from!.version))
  return o && w ? { rules: w.rules, version: w.version, original: o.name } : null
}
/** A long list of data where one name went away: only what went away and what came, not twenty names twice. null when most of it is new. */
export function partsChanged(before: string, after: string): { gone: string[]; came: string[] } | null {
  const cut = (t: string): string[] => t.slice(t.indexOf(': ') + 1).split(/, | · |、/).map((x) => x.trim()).filter(Boolean), b = cut(before), a = cut(after)
  const gone = b.filter((x) => !a.includes(x)), came = a.filter((x) => !b.includes(x))
  return b.length > 3 && gone.length + came.length > 0 && gone.length + came.length <= Math.max(b.length, a.length) / 2 && before.slice(0, before.indexOf(': ')) === after.slice(0, after.indexOf(': ')) ? { gone, came } : null
}

export interface News { kind: 'added' | 'changed' | 'removed'; id: string; /** As it is now in the original. */ rule: EirRule; /** The copy has changed it too: taking the news loses that change. */ touched: boolean }
/** What the last approved version of the original has and the copy has not looked at yet. */
export function newsFor(copy: RuleSet, sets: readonly RuleSet[]): { version: number; list: News[] } | null {
  const from = copy.from, s = from && sets.find((x) => x.id === from.set)
  if (!from || !s) return null
  const base = s.versions.find((v) => v.version === from.version), now = [...s.versions].reverse().find((v) => v.status === 'approved')
  if (!base || !now || now.version <= from.version) return null
  const was = new Map(base.rules.map((r) => [r.id, r])), is = new Map(now.rules.map((r) => [r.id, r])), mine = new Map(last(copy).rules.map((r) => [r.id, r]))
  const list: News[] = []
  for (const r of now.rules) {
    const b = was.get(r.id), m = mine.get(r.id)
    if (eq(b, r) || eq(m, r)) continue
    // It was taken out of the copy on purpose, and it is still the same thing: it stays out, but the change is told.
    list.push({ kind: b ? 'changed' : 'added', id: r.id, rule: r, touched: !!b && !eq(b, m) })
  }
  for (const r of base.rules) if (!is.has(r.id) && mine.has(r.id)) list.push({ kind: 'removed', id: r.id, rule: r, touched: !eq(r, mine.get(r.id)) })
  return { version: now.version, list }
}
/** The copy's rules after taking the news a person ticked. */
export function takeNews(rules: readonly EirRule[], news: readonly News[]): EirRule[] {
  const out = [...rules]
  for (const n of news) {
    const i = out.findIndex((r) => r.id === n.id)
    if (n.kind === 'removed') { if (i >= 0) out.splice(i, 1) }
    else if (i >= 0) out[i] = n.rule
    else out.push(n.rule)
  }
  return out
}

// ── Two people at once ───────────────────────────────────────────────────────

/** Both changed it, and not in the same way. `undefined` = that side deleted it. */
export interface Clash { id: string; mine?: EirRule; theirs?: EirRule }
export interface Joined { set: RuleSet; clashes: Clash[]; /** This person sent or approved a version that somebody was changing: it was not done, and has to be said. */ notDone?: true }

/** `pick`: what somebody chose for a clash; until then the one that was already saved stays. */
function joinRules(base: readonly EirRule[], mine: readonly EirRule[], theirs: readonly EirRule[], pick: ReadonlyMap<string, 'mine' | 'theirs'>): { rules: EirRule[]; clashes: Clash[] } {
  const b = new Map(base.map((r) => [r.id, r])), m = new Map(mine.map((r) => [r.id, r])), t = new Map(theirs.map((r) => [r.id, r]))
  const clashes: Clash[] = [], rules: EirRule[] = []
  const add = (r: EirRule | undefined): void => { if (r) rules.push(r) }
  for (const id of new Set([...theirs.map((r) => r.id), ...mine.map((r) => r.id), ...base.map((r) => r.id)])) {
    const x = b.get(id), y = m.get(id), z = t.get(id)
    if (eq(y, z)) add(z)
    else if (eq(x, y)) add(z)
    else if (eq(x, z)) add(y)
    else {
      const p = pick.get(id)
      if (!p) clashes.push({ id, ...(y ? { mine: y } : {}), ...(z ? { theirs: z } : {}) })
      // Not chosen yet and one of them deleted it: it is kept, because bringing it back is harder than deleting it.
      add(p === 'mine' ? y : p === 'theirs' ? z : z ?? y)
    }
  }
  return { rules, clashes }
}

const three = <T,>(base: T | undefined, mine: T, theirs: T): T => (eq(mine, theirs) || eq(base, mine) ? theirs : eq(base, theirs) ? mine : theirs)
const joinWords = (base: readonly string[], mine: readonly string[], theirs: readonly string[]): string[] =>
  cleanTags([...theirs, ...mine]).filter((x) => { const k = fold(x), has = (l: readonly string[]): boolean => l.some((y) => fold(y) === k); return has(base) ? has(mine) && has(theirs) : true })

/**
 * `base`: the set as both had it, `theirs`: what is saved, `mine`: what this
 * person wants to save. An approved version is never touched: what was written on
 * top of it becomes a new draft.
 */
export function joinSets(base: RuleSet | undefined, mine: RuleSet, theirs: RuleSet, pick: ReadonlyMap<string, 'mine' | 'theirs'> = new Map()): Joined {
  const talk = join(mine.talk ?? [], theirs.talk ?? [])
  const said = new Set(theirs.comments.map((c) => JSON.stringify(sorted(c))))
  const tags = joinWords(base?.tags ?? [], mine.tags ?? [], theirs.tags ?? [])
  const { withdrawn: _w, talk: _t, tags: _g, ...rest } = theirs
  const withdrawn = three(base?.withdrawn, mine.withdrawn, theirs.withdrawn)
  const set: RuleSet = {
    ...rest, name: three(base?.name, mine.name, theirs.name), discipline: three(base?.discipline, mine.discipline, theirs.discipline),
    comments: [...theirs.comments, ...mine.comments.filter((c) => !said.has(JSON.stringify(sorted(c))))],
    ...(tags.length ? { tags } : {}), ...(talk.length ? { talk } : {}), ...(withdrawn ? { withdrawn } : {}),
  }
  const m = last(mine), t = last(theirs), old = base?.versions.find((v) => v.version === Math.min(m.version, t.version)) ?? (base && last(base))
  // Sending it or approving it goes on the version that was seen, if it still says the same.
  let notDone = false
  set.versions = theirs.versions.map((v) => {
    const x = mine.versions.find((y) => y.version === v.version), b = base?.versions.find((y) => y.version === v.version)
    if (!x || !b || x.status === b.status || x.status === v.status || v.status === 'approved') return v
    if (!eq(x.rules, v.rules)) { if (eq(x.rules, b.rules)) notDone = true; return v }
    return { ...v, status: x.status, ...(x.approvedBy ? { approvedBy: x.approvedBy } : {}) }
  })
  const done = (clashes: Clash[]): Joined => ({ set, clashes, ...(notDone ? { notDone: true as const } : {}) })
  if (eq(m, t) || (base && eq(last(base).rules, m.rules) && last(base).version === m.version)) return done([])
  // They have not touched the versions since: mine are the ones.
  if (base && eq(base.versions, theirs.versions)) { set.versions = mine.versions; return done([]) }
  const { rules, clashes } = joinRules(old?.rules ?? [], m.rules, t.rules, pick)
  if (eq(rules, t.rules) && !clashes.length) return done(clashes)
  const names = [...new Set([t.author, m.author].map((x) => x.trim()).filter(Boolean))].join(', ')
  const open = t.status === 'draft'
  const v: RuleSetVersion = open ? { ...t, author: names, date: m.date > t.date ? m.date : t.date, note: t.note === m.note || !m.note ? t.note : t.note ? `${t.note} · ${m.note}` : m.note, rules }
    : { version: t.version + 1, author: m.author, date: m.date, status: 'draft', note: m.note, rules }
  set.versions = open ? [...set.versions.slice(0, -1), v] : [...set.versions, v]
  return done(clashes)
}

/** The comments written before threads existed, as messages. They are read this way and stay as they were saved. */
export const oldComments = (s: RuleSet): Message[] => s.comments.map((c, i) => ({ id: `old-${i}`, by: c.author, at: `${c.date.slice(0, 10)}T00:00:00.000Z`, text: c.text }))
