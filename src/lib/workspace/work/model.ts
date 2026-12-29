// ─── Tasks and reviews ────────────────────────────────────────────────────────
// How a small team hands work over, modelled on what people know from GitHub:
// a task has assignees, labels, a due date and a history; a review is the pull
// request of a model: it asks named people to approve a file or a scene, and
// only an approved one is published. Every item links to what it is about (a
// file, a scene, one saved view), so opening it lands on the thing itself.
//
// Pure: `(items, …) → items`. The screen and the future server store share it.

export type WorkState = 'open' | 'doing' | 'review' | 'done'
export const WORK_STATES: readonly WorkState[] = ['open', 'doing', 'review', 'done']
export type WorkKind = 'task' | 'review'
export type WorkPriority = 'low' | 'normal' | 'high'
export type LinkType = 'file' | 'scene' | 'view' | 'project' | 'page' | /** A set of rules (../rules/store). */ 'rules' | /** The solutions of a discipline side by side: `id` is any version of one, `parent` its project. */ 'options'
/** What has to be done with a set of rules, an IDS, an EIR or the problems of a BCF. */
export type JobDo = 'write' | 'fix' | 'review' | 'withdraw' | 'send'
export type JobOf = 'rules' | 'ids' | 'eir' | 'bcf'
export interface Job { do: JobDo; of: JobOf; /** Version of the set in force when it was chosen: a later one is what the task waited for. */ from?: number }
export const JOB_DO: readonly JobDo[] = ['write', 'fix', 'review', 'withdraw', 'send']
export const JOB_OF: readonly JobOf[] = ['rules', 'ids', 'eir', 'bcf']

export interface WorkLink {
  type: LinkType
  id: string
  label: string
  /** For a view: the scene it belongs to. */
  parent?: string
}

export type Vote = 'pending' | 'approved' | 'changes'
export interface ReviewVote { who: string; state: Vote; at?: string }
export interface CheckItem { text: string; done: boolean }

export interface WorkEvent {
  at: string
  who: string
  what: 'created' | 'assigned' | 'unassigned' | 'state' | 'comment' | 'approved' | 'changes' | 'requested' | 'due' | 'published' | 'title' | 'text'
  /** A member id, a state or a date, depending on `what`. */
  to?: string
  body?: string
  /** Of a title or a text: the words that were before, and of whom when two wrote at once. */
  was?: string; of?: string
  /** Of a comment in a conversation (../threads/model). */
  id?: string; re?: string; does?: 'resolve' | 'reopen' | 'edit' | 'withdraw'
}

export interface WorkItem {
  n: number
  kind: WorkKind
  title: string
  body: string
  state: WorkState
  priority: WorkPriority
  assignees: string[]
  reviewers: ReviewVote[]
  labels: string[]
  checklist: CheckItem[]
  due?: string
  projectId?: string
  links: WorkLink[]
  /** A question: it waits for an answer and not for a job. Said when it is made, and never changed. */
  ask?: true
  job?: Job
  author: string
  created: string
  updated: string
  events: WorkEvent[]
  /** When somebody last wrote what has no line in the history: two copies are joined by it. Absent in the ones that nobody changed since 27 December 2026. */
  wrote?: Partial<Record<Wrote, string>>
}
export type Wrote = 'title' | 'body' | 'priority' | 'labels' | 'checklist' | 'projectId' | 'links' | 'job'
/** Who goes on writing the same text does not leave a line each time that they stop. */
const SAME_TEXT_MS = 6e5
export const WROTE: readonly Wrote[] = ['title', 'body', 'priority', 'labels', 'checklist', 'projectId', 'links', 'job']

export interface Person { id: string; name: string; initials: string; title?: string; guest?: boolean }

export type NewWork = Partial<Omit<WorkItem, 'n' | 'events' | 'created' | 'updated'>> & { title: string; author: string }

const stamp = () => new Date().toISOString()
export const dayOf = (iso: string) => iso.slice(0, 10)
/** Local calendar day, so "today" is the user's and not UTC's. */
export const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function createWork(items: WorkItem[], w: NewWork, now = stamp()): [WorkItem[], WorkItem] {
  const n = items.reduce((m, i) => Math.max(m, i.n), 0) + 1
  const assignees = [...new Set(w.assignees ?? [])]
  const reviewers = w.reviewers ?? []
  const kind = w.kind ?? 'task'
  const item: WorkItem = {
    n, kind, title: w.title.trim().slice(0, 200) || 'Task', body: w.body?.trim() ?? '',
    state: w.state ?? (kind === 'review' ? 'review' : 'open'), priority: w.priority ?? 'normal',
    assignees, reviewers, labels: [...new Set((w.labels ?? []).map(cleanLabel).filter(Boolean))],
    checklist: w.checklist ?? [], links: w.links ?? [], author: w.author, created: now, updated: now,
    ...(w.due ? { due: w.due } : {}), ...(w.projectId ? { projectId: w.projectId } : {}), ...(w.ask ? { ask: true as const } : {}), ...(w.job ? { job: w.job } : {}),
    events: [
      { at: now, who: w.author, what: 'created' },
      ...assignees.map((to): WorkEvent => ({ at: now, who: w.author, what: 'assigned', to })),
      ...reviewers.map((r): WorkEvent => ({ at: now, who: w.author, what: 'requested', to: r.who })),
    ],
  }
  return [[item, ...items], item]
}

export const cleanLabel = (s: string) => s.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-').slice(0, 24)

/** Never before what is written already: the clock of a colleague may be ahead, and what is changed after theirs has to say so. */
export const after = (at: string, last: string | undefined): string => (last && at <= last ? new Date(Date.parse(last) + 1).toISOString() : at)
const edit = (items: WorkItem[], n: number, given: string, f: (i: WorkItem, now: string) => WorkItem) =>
  items.map((i) => { if (i.n !== n) return i; const now = after(given, i.updated), next = f(i, now); return next === i ? i : { ...next, updated: now } })

export function setState(items: WorkItem[], n: number, state: WorkState, who: string, now = stamp()): WorkItem[] {
  return edit(items, n, now, (i, now) => (i.state === state ? i : { ...i, state, events: [...i.events, { at: now, who, what: 'state', to: state }] }))
}

/** Sets exactly these assignees, noting who came and who went. */
export function setAssignees(items: WorkItem[], n: number, ids: string[], who: string, now = stamp()): WorkItem[] {
  return edit(items, n, now, (i, now) => {
    const next = [...new Set(ids)]
    const added = next.filter((x) => !i.assignees.includes(x)), gone = i.assignees.filter((x) => !next.includes(x))
    if (!added.length && !gone.length) return i
    return { ...i, assignees: next, events: [...i.events,
      ...added.map((to): WorkEvent => ({ at: now, who, what: 'assigned', to })), ...gone.map((to): WorkEvent => ({ at: now, who, what: 'unassigned', to }))] }
  })
}

/** Asks these people to review. Someone who already voted keeps their vote. */
export function setReviewers(items: WorkItem[], n: number, ids: string[], who: string, now = stamp()): WorkItem[] {
  return edit(items, n, now, (i, now) => {
    const next = [...new Set(ids)].map((id) => i.reviewers.find((r) => r.who === id) ?? { who: id, state: 'pending' as Vote })
    const added = next.filter((r) => !i.reviewers.some((o) => o.who === r.who))
    if (!added.length && next.length === i.reviewers.length) return i
    return { ...i, reviewers: next, events: [...i.events, ...added.map((r): WorkEvent => ({ at: now, who, what: 'requested', to: r.who }))] }
  })
}

export function patchWork(items: WorkItem[], n: number, p: Partial<Pick<WorkItem, 'title' | 'body' | 'priority' | 'labels' | 'checklist' | 'projectId' | 'links' | 'job'>>, now = stamp(), who = 'm1', over = ''): WorkItem[] {
  return edit(items, n, now, (i, now) => {
    const next = { ...i, ...p, ...(p.labels ? { labels: [...new Set(p.labels.map(cleanLabel).filter(Boolean))] } : {}) }, changed = WROTE.filter((k) => k in p && JSON.stringify(next[k] ?? null) !== JSON.stringify(i[k] ?? null))
    const events = (['title', 'body'] as const).flatMap((k): WorkEvent[] => {
      const what = k === 'body' ? 'text' as const : k, last = i.events.filter((e) => e.what === what).pop()
      return !changed.includes(k) || (!over && last && last.who === who && Date.parse(now) - Date.parse(last.at) <= SAME_TEXT_MS) ? [] : [{ at: now, who, what, ...(i[k] ? { was: i[k] } : {}), ...(over.trim() && i[k] ? { of: over } : {}) }]
    })
    return changed.length ? { ...next, ...(events.length ? { events: [...i.events, ...events] } : {}), wrote: { ...i.wrote, ...Object.fromEntries(changed.map((k) => [k, now])) } } : i
  })
}

export function setDue(items: WorkItem[], n: number, due: string | undefined, who: string, now = stamp()): WorkItem[] {
  return edit(items, n, now, (i, now) => {
    if ((i.due ?? '') === (due ?? '')) return i
    const next = { ...i, events: [...i.events, { at: now, who, what: 'due' as const, to: due ?? '' }] }
    if (due) next.due = due; else delete next.due
    return next
  })
}

export function comment(items: WorkItem[], n: number, body: string, who: string, now = stamp()): WorkItem[] {
  const text = body.trim()
  return text ? edit(items, n, now, (i, now) => ({ ...i, events: [...i.events, { at: now, who, what: 'comment', body: text }] })) : items
}

/** A reviewer's verdict. "Changes" sends the item back to whoever is doing it. */
export function vote(items: WorkItem[], n: number, who: string, state: 'approved' | 'changes', body = '', now = stamp()): WorkItem[] {
  return edit(items, n, now, (i, now) => {
    const had = i.reviewers.some((r) => r.who === who)
    const reviewers = had ? i.reviewers.map((r) => (r.who === who ? { who, state, at: now } : r)) : [...i.reviewers, { who, state, at: now }]
    return { ...i, reviewers, state: state === 'changes' ? 'doing' : i.state === 'done' ? i.state : 'review',
      events: [...i.events, { at: now, who, what: state, ...(body.trim() ? { body: body.trim() } : {}) }] }
  })
}

/** Back to review after changes: earlier "changes" votes are asked again, approvals stay. */
export function requestAgain(items: WorkItem[], n: number, who: string, now = stamp()): WorkItem[] {
  return edit(items, n, now, (i, now) => ({
    ...i, state: 'review', reviewers: i.reviewers.map((r) => (r.state === 'changes' ? { who: r.who, state: 'pending' } : r)),
    events: [...i.events, ...i.reviewers.filter((r) => r.state === 'changes').map((r): WorkEvent => ({ at: now, who, what: 'requested', to: r.who }))],
  }))
}

export type Decision = 'none' | 'pending' | 'changes' | 'approved'
export function decision(i: Pick<WorkItem, 'reviewers'>): Decision {
  if (!i.reviewers.length) return 'none'
  if (i.reviewers.some((r) => r.state === 'changes')) return 'changes'
  return i.reviewers.every((r) => r.state === 'approved') ? 'approved' : 'pending'
}

/** Closes an approved review. The caller publishes the linked file. No-op until everyone approved. */
export function publishWork(items: WorkItem[], n: number, who: string, now = stamp()): WorkItem[] {
  return edit(items, n, now, (i, now) => (decision(i) !== 'approved' || i.state === 'done' ? i
    : { ...i, state: 'done', events: [...i.events, { at: now, who, what: 'published' }, { at: now, who, what: 'state', to: 'done' }] }))
}

export const isOpen = (i: WorkItem) => i.state !== 'done'
export const isLate = (i: WorkItem, today: string) => isOpen(i) && !!i.due && i.due < today
export const needsMyReview = (i: WorkItem, me: string) => isOpen(i) && i.state === 'review' && i.reviewers.some((r) => r.who === me && r.state === 'pending')

// ── The query bar ─────────────────────────────────────────────────────────────
// `is:open assignee:@me label:mep review:needed corridor`: the few qualifiers
// that answer real questions; anything else is searched as text.

export interface WorkQuery {
  is?: 'open' | 'done' | 'late' | 'review'
  assignee?: string
  author?: string
  label?: string
  review?: 'needed' | 'approved' | 'changes'
  /** A word of the project's name, or none. */
  project?: string
  text: string
}

export function parseQuery(q: string): WorkQuery {
  const out: WorkQuery = { text: '' }
  const rest: string[] = []
  for (const tok of q.trim().split(/\s+/).filter(Boolean)) {
    const m = /^(is|assignee|author|label|review|project):(.+)$/i.exec(tok)
    if (!m) { rest.push(tok); continue }
    const v = m[2].toLowerCase().replace(/^@/, '')
    switch (m[1].toLowerCase()) {
      case 'is': if (['open', 'done', 'late', 'review'].includes(v)) out.is = v as WorkQuery['is']; break
      case 'assignee': out.assignee = v; break
      case 'author': out.author = v; break
      case 'label': out.label = cleanLabel(v); break
      case 'review': if (['needed', 'approved', 'changes'].includes(v)) out.review = v as WorkQuery['review']; break
      case 'project': out.project = v; break
    }
  }
  out.text = rest.join(' ')
  return out
}

const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
const isPerson = (p: Person | undefined, v: string) => !!p && (p.id === v || fold(p.name).split(' ').some((w) => w.startsWith(fold(v))))

export function runQuery(items: WorkItem[], q: WorkQuery, ctx: { me: string; today: string; people: Person[]; projects?: ReadonlyArray<{ id: string; name: string }> }): WorkItem[] {
  const inProject = (i: WorkItem): boolean => {
    const ids = [i.projectId, ...i.links.filter((l) => l.type === 'project').map((l) => l.id)].filter(Boolean)
    if (q.project === 'none') return !ids.length
    return ids.some((id) => fold(ctx.projects?.find((p) => p.id === id)?.name ?? '').split(/\s+/).some((w) => w.startsWith(fold(q.project!))))
  }
  const who = (id: string, v: string) => (v === 'me' ? id === ctx.me : isPerson(ctx.people.find((p) => p.id === id), v))
  const text = fold(q.text)
  return items.filter((i) => {
    if (q.is === 'open' && !isOpen(i)) return false
    if (q.is === 'done' && isOpen(i)) return false
    if (q.is === 'late' && !isLate(i, ctx.today)) return false
    if (q.is === 'review' && i.kind !== 'review') return false
    if (q.assignee === 'none' ? i.assignees.length > 0 : q.assignee ? !i.assignees.some((a) => who(a, q.assignee!)) : false) return false
    if (q.author && !who(i.author, q.author)) return false
    if (q.label && !i.labels.includes(q.label)) return false
    if (q.project && !inProject(i)) return false
    if (q.review === 'needed' && !i.reviewers.some((r) => r.state === 'pending')) return false
    if (q.review === 'approved' && decision(i) !== 'approved') return false
    if (q.review === 'changes' && decision(i) !== 'changes') return false
    return !text || fold(`#${i.n} ${i.title} ${i.labels.join(' ')} ${i.links.map((l) => l.label).join(' ')}`).includes(text)
  })
}

/** What to look at first: late, then high priority, then nearest date, then newest. */
export function byUrgency(today: string) {
  const p = { high: 0, normal: 1, low: 2 } as const
  return (a: WorkItem, b: WorkItem) => Number(isLate(b, today)) - Number(isLate(a, today)) || p[a.priority] - p[b.priority]
    || (a.due ?? '9999').localeCompare(b.due ?? '9999') || b.n - a.n
}

// ── Quick add ─────────────────────────────────────────────────────────────────
// One line becomes a task: "Review duct clashes @pau #mep friday !". Dates are
// read in the user's own language: the weekday and "tomorrow" words come from
// Intl, so no list of words per language has to be kept.

export interface Quick { title: string; assignees: string[]; labels: string[]; due?: string; priority: WorkPriority }

const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

export function dateWords(locale: string, now: Date): Map<string, string> {
  const out = new Map<string, string>()
  for (const loc of new Set([locale, 'en'])) {
    try {
      const rel = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' })
      for (const n of [0, 1, 2]) { const w = fold(rel.format(n, 'day')); if (!/\d/.test(w)) out.set(w, localDay(addDays(now, n))) }
      for (let n = 1; n <= 7; n++) {
        const d = addDays(now, n)
        for (const style of ['long', 'short'] as const) {
          const w = fold(new Intl.DateTimeFormat(loc, { weekday: style }).format(d)).replace(/\.$/, '')
          if (w.length >= (style === 'short' ? 3 : 2) && !out.has(w)) out.set(w, localDay(d))
        }
      }
    } catch { /* unknown locale: English words still work */ }
  }
  return out
}

function explicitDate(tok: string, now: Date): string | undefined {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tok)
  const dm = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(tok)
  const [y, m, d] = iso ? [+iso[1], +iso[2], +iso[3]] : dm ? [dm[3] ? (dm[3].length === 2 ? 2000 + +dm[3] : +dm[3]) : now.getFullYear(), +dm[2], +dm[1]] : [0, 0, 0]
  if (!y) return undefined
  const dt = new Date(y, m - 1, d)
  if (dt.getMonth() !== m - 1 || dt.getDate() !== d) return undefined
  // "3/1" typed in December means next January; "10/12" typed on the 18th is last week, and late.
  if (dm && !dm[3] && localDay(dt) < localDay(addDays(now, -60))) dt.setFullYear(y + 1)
  return localDay(dt)
}

/** Words that only lead in to a date at the end of a line, in the ten languages. */
const LEAD_IN = new Set(['on', 'by', 'until', 'before', 'due', 'el', 'del', 'para', 'hasta', 'antes', 'le', 'du', 'pour', 'avant', 'jusqu\'au', 'am', 'bis', 'zum', 'vor', 'il', 'entro', 'prima', 'no', 'na', 'ate', 'fins', 'abans'])

const OF = new Set(['of', 'del', 'de', 'du', 'vom', 'von', 'di', 'do', 'da'])
export function parseQuick(line: string, people: Person[], locale = 'en', now = new Date()): Quick {
  const out: Quick = { title: '', assignees: [], labels: [], priority: 'normal' }
  const words = dateWords(locale, now)
  const keep: string[] = []
  let byWord = false, said = ''
  const toks = line.trim().split(/\s+/).filter(Boolean)
  toks.forEach((tok, i) => {
    if (/^@.{2,}/.test(tok)) {
      const p = people.find((x) => isPerson(x, tok.slice(1)))
      if (p) { if (!out.assignees.includes(p.id)) out.assignees.push(p.id); return }
    }
    if (/^#[^\d#].*/.test(tok)) { const l = cleanLabel(tok); if (l) { if (!out.labels.includes(l)) out.labels.push(l); return } }
    if (tok === '!' || tok === '!!') { out.priority = 'high'; return }
    // A date word counts only at the end of what is said: "Friday meeting notes" keeps its Friday.
    const rest = toks.slice(i + 1).every((t) => /^[@#!]/.test(t))
    const date = explicitDate(tok, now)
    if (date) { out.due = date; byWord = rest; return }
    const w = rest ? words.get(fold(tok)) : undefined
    if (w && keep.length) { out.due = w; byWord = true; said = tok; return }
    keep.push(tok)
  })
  // "before the meeting on friday": the date takes its little word with it.
  // "The minutes of monday's meeting", "la reunión del lunes": there the day is part of the name, and it stays in it.
  const lead = byWord && keep.length > 1 ? fold(keep[keep.length - 1]) : ''
  if (said && OF.has(lead)) keep.push(said); else if (LEAD_IN.has(lead)) keep.pop()
  out.title = keep.join(' ')
  return out
}

// ── Who should take it ────────────────────────────────────────────────────────
// Three things a coordinator weighs without thinking: whose discipline it is,
// who already worked on this file or label, and who has room. The reason is
// returned, so the screen says why instead of asking for trust.

export type SuggestReason = 'discipline' | 'history' | 'free'
export interface Suggestion { id: string; reason: SuggestReason; score: number; open: number }

const DISCIPLINES: Array<[RegExp, RegExp]> = [
  [/(^|[^a-z])(mep|hvac|duct\w*|pipe\w*|sprinkler\w*|electr\w*|instalacion\w*|conducto\w*|tuberia\w*|climatiz\w*|fontaner\w*|ins)([^a-z]|$)/, /mep|instal|hvac/],
  [/(^|[^a-z])(est|str|struct\w*|estruct\w*|beam\w*|column\w*|slab\w*|rebar|viga\w*|pilar\w*|forjado\w*|armado\w*)([^a-z]|$)/, /struct|estruct/],
  [/(^|[^a-z])(arq|arc|arch\w*|arqui\w*|door\w*|room\w*|wall\w*|facade\w*|puerta\w*|fachada\w*|tabique\w*|sala\w*)([^a-z]|$)/, /arch|arqui/],
]

export const openLoad = (items: WorkItem[], id: string) => items.filter((i) => isOpen(i) && i.assignees.includes(id)).length

export function suggestAssignees(items: WorkItem[], people: Person[], about: { text?: string; labels?: string[]; fileIds?: string[] }, limit = 3): Suggestion[] {
  const hay = fold(`${about.text ?? ''} ${(about.labels ?? []).join(' ')}`)
  const wanted = DISCIPLINES.filter(([re]) => re.test(hay)).map(([, t]) => t)
  const team = people.filter((p) => !p.guest)
  const loads = team.map((p) => openLoad(items, p.id))
  const least = Math.min(...loads, Infinity)
  const out = team.map((p, k): Suggestion => {
    const title = fold(p.title ?? '')
    const discipline = wanted.some((t) => t.test(title)) ? 5 : 0
    const past = items.filter((i) => i.assignees.includes(p.id))
    const history = Math.min(4, 3 * past.filter((i) => i.links.some((l) => l.type === 'file' && about.fileIds?.includes(l.id))).length
      + past.filter((i) => i.labels.some((l) => about.labels?.includes(l))).length)
    const free = loads[k] === least ? 1 : 0
    return { id: p.id, open: loads[k], score: discipline + history + free - loads[k] * 0.4, reason: discipline >= history && discipline ? 'discipline' : history ? 'history' : 'free' }
  })
  return out.filter((s) => s.reason !== 'free' || s.open === least).sort((a, b) => b.score - a.score || a.open - b.open).slice(0, limit)
}

/** The words that somebody wrote over, back in their place; the ones that go stay in the history in their turn. */
export const putBackWork = (items: WorkItem[], n: number, e: Pick<WorkEvent, 'what' | 'was'>): WorkItem[] => (e.was === undefined || (e.what !== 'title' && e.what !== 'text') ? items : patchWork(items, n, e.what === 'title' ? { title: e.was } : { body: e.was }))
/** Of two that wrote at once one stayed: the words of the other go to the history, whichever of the two is here now. */
export const lostWords = (i: WorkItem, what: 'title' | 'text', was: string, of: string, now = new Date().toISOString()): WorkItem => ({ ...i, updated: now > i.updated ? now : i.updated, events: [...i.events, { at: now, who: 'm1', what, was, ...(of ? { of } : {}) }] })
