// ─── A task that can be given ────────────────────────────────────────────────
// Well given, a colleague does it without asking, and so does an agent: what
// there is, what it should be, how it will be known, what is not included, what
// it is about and until when (docs/ASK_AND_CLAUDE.md, part 5). What is missing is
// said, and what is proposed comes from the project and says from where. Pure.

import type { Entry } from './work-all'

export interface About { kind: 'version' | 'document' | 'rules' | 'pieces' | 'scene' | 'file' | 'words'; id?: string; label: string }
/** What came in: it waits for an answer, it can be given, it needs a person, or it will not be done. */
export type Stand = 'answer' | 'ready' | 'person' | 'no'
export const STANDS: readonly Stand[] = ['ready', 'answer', 'person', 'no']
export interface Sort { as: Stand | ''; /** Of `person` and `no`. */ why?: string; /** The questions of `answer`. */ ask?: string[]; /** Who has to answer, by name. */ to?: string; /** An agent said it, and not a person. */ agent?: string }
/** One thing that can be checked, with what shows it. `ok` false: it could not be checked, and `proof` says why. */
export interface Point { text: string; ok: boolean; proof: string }
/** Somebody takes it, hands it in or leaves it, or it is sent back. */
export interface Turn { what: 'take' | 'hand' | 'back' | 'leave'; by: string; agent?: string; at: string; did?: string; points?: Point[]; /** What it did not look at. */ not?: string[]; why?: string }
export interface Parts { now: string; should: string; known: string[]; /** `-`: somebody said that nothing is left out. */ out: string; about: About[] }
export interface GivenSaid extends Parts { sort: Sort; turn: Turn; /** What had happened in the project it comes from. */ before: Turn[] }
export interface Given extends Parts { sort: Sort | null; turns: Turn[] }

export const NOTHING_OUT = '-'
const str = (v: unknown): string => (typeof v === 'string' ? v : ''), strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()) : [])
const isTurn = (v: unknown): v is Turn => { const t = v as Turn; return !!t && typeof t === 'object' && ['take', 'hand', 'back', 'leave'].includes(t.what) && typeof t.by === 'string' && typeof t.at === 'string' }
const aboutOf = (v: unknown): About[] => (Array.isArray(v) ? v.filter((x): x is About => !!x && typeof x === 'object' && typeof (x as About).label === 'string' && typeof (x as About).kind === 'string') : [])

/** What the lines of a row say of it. Null: nobody said anything. Each part is of its own, so two people that write two of them keep both. */
export function givenIn(v: Partial<GivenSaid>, lines: ReadonlyArray<{ at: string; undone?: string; set: Partial<GivenSaid> }>): Given | null {
  // One that went to another project and came back is told once.
  const turns = [...new Map([...(Array.isArray(v.before) ? v.before.filter(isTurn) : []), ...lines.flatMap((s) => (!s.undone && isTurn(s.set.turn) ? [s.set.turn] : []))].map((t) => [`${t.at}|${t.what}|${t.by}|${t.agent ?? ''}`, t])).values()].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  const sort = v.sort && typeof v.sort === 'object' && (v.sort.as === '' || STANDS.includes(v.sort.as as Stand)) ? v.sort : null
  const g: Given = { now: str(v.now), should: str(v.should), known: strs(v.known), out: str(v.out), about: aboutOf(v.about), sort: sort?.as ? sort : null, turns }
  return g.now || g.should || g.known.length || g.out || g.about.length || g.sort || turns.length ? g : null
}

export type Part = 'now' | 'should' | 'known' | 'out' | 'about' | 'until'
export const PARTS: readonly Part[] = ['now', 'should', 'known', 'out', 'about', 'until']
export type Told = Pick<Entry, 'due' | 'given'>
/** What nobody has said yet, in the order that it is asked. */
export function missing(e: Told): Part[] {
  const g = e.given
  return PARTS.filter((p) => (p === 'until' ? !e.due : !g || (p === 'known' ? !g.known.some((x) => x.trim()) : p === 'about' ? !g.about.length : !g[p].trim())))
}
/** What it is now. Called ready with something missing, it is not ready: somebody took a part away since. */
export function standOf(e: Told): Stand | null { const s = e.given?.sort?.as || null; return s === 'ready' && missing(e).length ? null : s }

export interface Hold { by: string; agent?: string; since: string; /** What it handed in, still to be looked at. */ handed: Turn | null; /** It was sent back, with this. */ back: Turn | null }
/** Who has it. Of two that took it at the same time it is of the first, in every computer. */
export function holdOf(g: Given | undefined): Hold | null {
  let h = null as Hold | null
  const same = (t: Turn): boolean => !!h && h.by === t.by && h.agent === t.agent
  for (const t of g?.turns ?? []) {
    if (t.what === 'take') { h ??= { by: t.by, ...(t.agent ? { agent: t.agent } : {}), since: t.at, handed: null, back: null } }
    else if (!h) continue
    else if (t.what === 'leave') { if (same(t) || !t.agent) h = null }
    else if (t.what === 'hand') { if (same(t)) h = { ...h, handed: t, back: null } }
    else h = { ...h, handed: null, back: t }
  }
  return h
}
/** Each point has what shows it, or why it could not be looked at. Null: all of them. */
export const unproved = (known: readonly string[], points: readonly Point[]): string | null => known.find((k) => !points.some((p) => p.text.trim() === k.trim() && p.proof.trim())) ?? null

/** Ready to be given and with nothing in front: what an agent asks for first. `by` has all the work. */
export const canStart = (e: Entry, by: ReadonlyMap<string, Entry>): boolean => e.col !== 'done' && standOf(e) === 'ready' && !holdOf(e.given) && e.after.every((k) => (by.get(k)?.col ?? 'done') === 'done')

// ── What the project already knows ────────────────────────────────────────────

export interface Know {
  text: string; list?: readonly string[]
  links?: ReadonlyArray<{ type: string; id: string; label: string }>
  papers?: ReadonlyArray<{ id?: string; name: string }>
  /** Of an issue: the check that found it, by its name, and its pieces. */ rule?: string; pieces?: number
  /** The version it was found in, or the last one of its project. */ version?: { id: string; label: string }
  goal?: string
}
export type Source = 'text' | 'list' | 'rule' | 'pieces' | 'version' | 'link' | 'paper' | 'goal'
export type Proposal = { part: 'now' | 'known' | 'until'; from: Source; text: string } | { part: 'known'; from: 'rule'; rule: string } | { part: 'about'; from: Source; about: About }

const ITEM = /^\s*(?:[-*•·–]|\d{1,2}[.)]|\[[ x]?\])\s+/i
export const itemsIn = (text: string): string[] => text.split(/\r?\n/).filter((l) => ITEM.test(l)).map((l) => l.replace(ITEM, '').trim()).filter(Boolean)
const KIND: Record<string, About['kind']> = { rules: 'rules', file: 'file', scene: 'scene', view: 'scene' }

/** For what is missing only. Where nothing is known nothing is proposed. */
export function proposals(e: Told, k: Know): Proposal[] {
  const miss = new Set(missing(e)), out: Proposal[] = [], prose = k.text.split(/\r?\n/).filter((l) => !ITEM.test(l)).join('\n').trim(), items = [...(k.list ?? []).map((x) => x.trim()).filter(Boolean), ...itemsIn(k.text)]
  if (miss.has('now') && prose) out.push({ part: 'now', from: 'text', text: prose })
  if (miss.has('known')) { for (const text of new Set(items)) out.push({ part: 'known', from: 'list', text }); if (k.rule) out.push({ part: 'known', from: 'rule', rule: k.rule }) }
  if (miss.has('about')) {
    const put = (from: Source, about: About): void => { out.push({ part: 'about', from, about }) }
    if (k.pieces) put('pieces', { kind: 'pieces', label: String(k.pieces) })
    if (k.version) put('version', { kind: 'version', id: k.version.id, label: k.version.label })
    for (const l of k.links ?? []) if (KIND[l.type]) put('link', { kind: KIND[l.type], id: l.id, label: l.label })
    for (const p of k.papers ?? []) put('paper', { kind: 'document', ...(p.id ? { id: p.id } : {}), label: p.name })
  }
  if (miss.has('until') && k.goal) out.push({ part: 'until', from: 'goal', text: k.goal })
  return out
}
