// ─── Threads: talking about one thing, and closing it ────────────────────────
// The same piece for rules, problems, tasks and deliveries. Messages are only
// ever added: correcting or withdrawing one is another message. That is why two
// people can write at the same time, or without connection, and joining both
// lists loses nothing and asks nothing. What is seen is worked out by reading
// them in order.
//
// Pure.

export interface Message {
  id: string
  by: string
  /** ISO, with time. */
  at: string
  text: string
  /** The part it is about: a rule, a line. Absent = the whole thing. */
  on?: string
  /** The first message of the thread it answers. */
  re?: string
  /** What it does to the thread `re`, or to the message `re` when it edits or withdraws it. */
  does?: 'resolve' | 'reopen' | 'edit' | 'withdraw'
}

export interface Shown { id: string; by: string; at: string; text: string; edited: boolean; withdrawn: boolean }
export interface Thread extends Shown { on?: string; replies: Shown[]; /** Who closed it, while it is closed. */ resolved: { by: string; at: string } | null; /** Last thing that happened. */ last: string }

export const MAX_TEXT = 4000
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()
/** By time, and by id when two have the same: every computer puts them in the same order. */
const order = (a: Message, b: Message): number => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

const make = (by: string, text: string, at: string, more: Partial<Message>): Message => ({ id: crypto.randomUUID(), by: by.trim(), at, text: text.trim().slice(0, MAX_TEXT), ...more })
const put = (l: readonly Message[], m: Message | null): Message[] => (m ? [...l, m] : [...l])
const now = (): string => new Date().toISOString()

/** Starts a thread, on a part or on everything. Nothing written, nothing added. */
export const start = (l: readonly Message[], by: string, text: string, on?: string, at = now()): Message[] => put(l, text.trim() ? make(by, text, at, on ? { on } : {}) : null)
export const reply = (l: readonly Message[], by: string, re: string, text: string, at = now()): Message[] => put(l, text.trim() ? make(by, text, at, { re }) : null)
/** With or without a last word. */
export const resolve = (l: readonly Message[], by: string, re: string, text = '', at = now()): Message[] => put(l, make(by, text, at, { re, does: 'resolve' }))
export const reopen = (l: readonly Message[], by: string, re: string, at = now()): Message[] => put(l, make(by, '', at, { re, does: 'reopen' }))
export const edit = (l: readonly Message[], by: string, re: string, text: string, at = now()): Message[] => put(l, text.trim() ? make(by, text, at, { re, does: 'edit' }) : null)
export const withdraw = (l: readonly Message[], by: string, re: string, at = now()): Message[] => put(l, make(by, '', at, { re, does: 'withdraw' }))

export function threadsOf(messages: readonly Message[]): Thread[] {
  const roots = new Map<string, Thread>(), all = new Map<string, Shown>(), rootOf = new Map<string, Thread>()
  const l = [...messages].sort(order)
  const shown = (m: Message): Shown => ({ id: m.id, by: m.by, at: m.at, text: m.text, edited: false, withdrawn: false })
  // First what was said and then what was done to it: a clock that runs late must not make an answer disappear.
  for (const m of l) if (!m.re && !m.does) { const t: Thread = { ...shown(m), ...(m.on ? { on: m.on } : {}), replies: [], resolved: null, last: m.at }; roots.set(m.id, t); all.set(m.id, t); rootOf.set(m.id, t) }
  for (const m of l) {
    if (!m.re || (m.does && !(m.does === 'resolve' && m.text))) continue
    const t = roots.get(m.re); if (!t) continue
    const s = shown(m); t.replies.push(s); all.set(m.id, s); rootOf.set(m.id, t)
  }
  const said = new Map([...all].map(([id, x]) => [id, x.text]))
  for (const m of l) {
    const t = m.re ? rootOf.get(m.re) : undefined, target = m.re ? all.get(m.re) : undefined
    if (!t || !target) continue
    if (m.does === 'resolve') t.resolved = { by: m.by, at: m.at }
    // Somebody goes on talking about it: it is not closed any more.
    else if (m.does === 'reopen' || !m.does) t.resolved = null
    // Only who wrote it: the words of another person are not changed.
    else if (same(m.by, target.by)) {
      // Written again after being withdrawn: who wrote it brought it back. With the same words, nothing was corrected.
      if (m.does === 'edit') { target.edited = target.edited || m.text !== (said.get(target.id) ?? target.text); target.text = m.text; target.withdrawn = false } else { target.text = ''; target.withdrawn = true }
    }
    else continue
    if (m.at > t.last) t.last = m.at
  }
  // Withdrawn and without answers: nothing is left to see.
  return [...roots.values()].filter((t) => !t.withdrawn || t.replies.some((r) => !r.withdrawn))
}

/** What somebody wrote and took away in the last days, with its last words: only its author sees it, and can put it back. */
export function takenAway(messages: readonly Message[], me: string, days = 30, today = now()): Array<{ id: string; text: string; at: string }> {
  if (!me.trim()) return []
  const since = new Date(Date.parse(today) - days * 864e5).toISOString(), mine = new Map<string, { id: string; text: string; at: string; gone: boolean }>()
  for (const m of [...messages].sort(order)) if (!m.does && same(m.by, me)) mine.set(m.id, { id: m.id, text: m.text, at: '', gone: false })
  for (const m of [...messages].sort(order)) { const x = m.re && same(m.by, me) ? mine.get(m.re) : undefined; if (x && m.does === 'edit') { x.text = m.text; x.gone = false } else if (x && m.does === 'withdraw') { x.gone = true; x.at = m.at } }
  return [...mine.values()].filter((x) => x.gone && x.text && x.at >= since).map(({ id, text, at }) => ({ id, text, at })).reverse()
}

export const openThreads = (messages: readonly Message[], on?: string): Thread[] => threadsOf(messages).filter((t) => !t.resolved && (on === undefined || t.on === on))

/** Both lists, each message once. */
export function join(a: readonly Message[], b: readonly Message[]): Message[] {
  const have = new Set(a.map((m) => m.id))
  return [...a, ...b.filter((m) => !have.has(m.id))].sort(order)
}

/** The people of the list named with @ in a text: "@Marta Vidal", "@marta". The longest name wins. */
export function named(text: string, people: readonly string[]): string[] {
  const low = text.toLowerCase(), out = new Set<string>(), first = new Map<string, string[]>()
  for (const p of people) { const f = p.trim().toLowerCase().split(/\s+/)[0]; if (f) first.set(f, [...(first.get(f) ?? []), p]) }
  for (let i = low.indexOf('@'); i >= 0; i = low.indexOf('@', i + 1)) {
    // An address of mail names nobody.
    if (i > 0 && /[\p{L}\p{N}._-]/u.test(low[i - 1])) continue
    const rest = low.slice(i + 1), ends = (n: string): boolean => rest.startsWith(n) && !/^[\p{L}\p{N}]/u.test(rest.slice(n.length))
    const whole = people.filter((p) => p.trim() && ends(p.trim().toLowerCase())).sort((a, b) => b.length - a.length)[0]
    if (whole) { out.add(whole); continue }
    // Only the first name, when it is the first name of one person alone.
    for (const [f, l] of first) if (l.length === 1 && ends(f)) out.add(l[0])
  }
  return [...out]
}

const str = (v: unknown): v is string => typeof v === 'string'
const DOES = ['resolve', 'reopen', 'edit', 'withdraw']
/** What can be trusted of stored or received text. */
export function readMessages(v: unknown): Message[] {
  if (!Array.isArray(v)) return []
  const seen = new Set<string>()
  return v.flatMap((x): Message[] => {
    if (!x || typeof x !== 'object') return []
    const m = x as Record<string, unknown>
    if (!str(m.id) || !m.id || seen.has(m.id) || !str(m.by) || !str(m.at) || Number.isNaN(Date.parse(m.at)) || !str(m.text)) return []
    if ((m.does !== undefined && !DOES.includes(m.does as string)) || (m.does !== undefined && !str(m.re))) return []
    seen.add(m.id)
    return [{ id: m.id, by: m.by, at: m.at, text: m.text.slice(0, MAX_TEXT), ...(str(m.on) ? { on: m.on } : {}), ...(str(m.re) ? { re: m.re } : {}), ...(m.does ? { does: m.does as Message['does'] } : {}) }]
  })
}

/** For a list that knows nothing of conversations: each thing that was said, as it is now, without what only closes or corrects. */
export function spoken<T extends { guid: string; at: string; by: string; text: string; in?: string; does?: Message['does'] }>(l: readonly T[]): T[] {
  if (!l.some((c) => c.in || c.does)) return [...l]
  const now = new Map(threadsOf(l.map((c) => ({ id: c.guid, by: c.by, at: c.at, text: c.text, ...(c.in ? { re: c.in } : {}), ...(c.does ? { does: c.does } : {}) }))).flatMap((t) => [t, ...t.replies]).map((s) => [s.id, s]))
  return l.flatMap((c) => { const s = now.get(c.guid); return s && !s.withdrawn && s.text ? [s.text === c.text ? c : { ...c, text: s.text }] : [] })
}
