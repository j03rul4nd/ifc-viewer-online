// What waits for a person today, and in which order. Pure: ./TodayPage reads and
// words it. The order is one list, below, and every line carries its reason, so
// nobody has to guess why one is above another.

import type { NextStep } from '../../../../lib/workspace/context/next-steps'
import { asideOf, countedIn, isOpen, isOverdue, localDay, originStream, type Issue } from '../../../../lib/workspace/issues/model'
import { official, officialOf, openOptions } from '../../../../lib/workspace/projects/lines'
import { latestIn, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import type { Said } from '../../../../lib/workspace/decide/types'
import type { Entry } from '../../../../lib/workspace/round/folder'
import { lookKey } from '../../../../lib/workspace/round-send/copied'
import { personKey } from '../../../../lib/workspace/round-send/person'
import { givenAt, isAnswered, passedAt, replyAt, saidBy, saidNow } from '../../../../lib/workspace/round-send/talk'
import type { Handover } from '../../../../lib/workspace/work/extra'
import type { RuleSet } from '../rules/rules-lib'
import { threadsOf } from '../../../../lib/workspace/threads/model'
import type { VersionRead } from './reads'

/**
 * From the most urgent to the least:
 * - `late`: its date has passed. `today`: it is due today.
 * - `question`: somebody cannot go on until they are answered.
 * - `reply`: it was answered here, or given to somebody else, and the message that tells them is not copied yet.
 * - `returned`: a delivery of this person was sent back. `look`: somebody asked them to look at a delivery, or at rules.
 * - `back`: something that was done fails again.
 * - `half`: a review that was started and not finished.
 * - `approval`: files that wait for this person to approve, publish or correct them.
 * - `choose`: there is more than one solution of the same thing, and nobody has said which one stays.
 * - `wrong`: what a version says cannot be trusted until something is put right.
 * - `arrived`: a file in a watched folder that nobody has added yet.
 * - `unsent`: issues given to somebody who does not know it yet. Before what is only one's own.
 * - `review`: a version with something to decide.
 * - `again`: somebody said it was done, and a later version still has it. They do not know: it goes away when they are told.
 * - `silent`: they were told a week ago or more, and have not said anything.
 * - `said`: somebody says it is done; the next version confirms it.
 * - `compare`: a version that was never compared with the one before.
 * - `backup`: the copy nobody has made.
 */
export type Why = 'late' | 'today' | 'question' | 'returned' | 'look' | 'again' | 'reply' | 'back' | 'half' | 'approval' | 'choose' | 'wrong' | 'arrived' | 'review' | 'unsent' | 'silent' | 'said' | 'compare' | 'backup'
export const ORDER: readonly Why[] = ['late', 'today', 'question', 'returned', 'look', 'again', 'reply', 'back', 'half', 'approval', 'choose', 'wrong', 'arrived', 'unsent', 'review', 'silent', 'said', 'compare', 'backup']

export interface LateTask { key: string; title: string; who: readonly string[]; due: string; projectId?: string }
export interface Look { id: string; why: 'returned' | 'look'; what: 'delivery' | 'rules'; /** Of the set of rules, or of the version. */ name: string; /** Who asks, or who sent it back. */ by: string; note: string; due: string; project?: Project; delivery?: Delivery }
interface Base { id: string; why: Why; project?: Project }
export type Wait = Base & (
  | { about: 'issues'; issues: Issue[]; /** Of options that do not count: in a line of their own, and in no number of the project. */ aside?: true; /** Overdue too, and said in another line: they look fixed, or there is an answer. */ also?: number }
  | { about: 'answers'; issues: Issue[]; who: string; what: Said['what'] }
  | { about: 'again'; issues: Issue[]; who: string; /** The version that still has it. */ label: string }
  /** Given to this person, or asked to look at, in any project, and their message was not copied since: one message says it all. */
  | { about: 'unsent'; issues: Issue[]; looks: readonly Untold[]; projects: Project[]; who: string }
  | { about: 'silent'; issues: Issue[]; who: string; /** Since when, in days. */ days: number }
  | { about: 'replies'; issues: Issue[]; who: string; /** Of them, the ones that were given to this person and they do not know. */ passed: number }
  /** `also`: the other versions of its project that wait to be reviewed, in their order. The end of a review goes on to the next. */
  | { about: 'version'; read: VersionRead; asks: Asks; decided: number; of: number; later: number; also?: VersionRead[] }
  /** The options of one discipline that wait for a decision, and the last version of each. */
  | { about: 'options'; project: Project; stream: string; versions: Delivery[] }
  | { about: 'folder'; folder: string; files: readonly Entry[] }
  | { about: 'step'; step: NextStep }
  | { about: 'check'; text: string; due: string }
  /** What others have to do and is late: the person's own is a step. */
  | { about: 'tasks'; tasks: readonly LateTask[] }
  | { about: 'look'; look: Look }
  | { about: 'backup'; last: string | null }
)

/** What a version still asks for, in decisions and never in elements: 1,787 walls without a type are one. The numbers add up to what is left. */
export type Asks = Record<'built' | 'back' | 'due' | 'changed' | 'data' | 'causes' | 'close' | 'unknown' | 'unsure', number>
export function asksOf(v: Pick<VersionRead, 'left'>): Asks {
  const out: Asks = { built: 0, back: 0, due: 0, changed: 0, data: 0, causes: 0, close: 0, unknown: 0, unsure: 0 }
  for (const x of v.left) if (!x.done) out[x.group === 'new' ? (x.about === 'cause' ? 'causes' : 'data') : x.about === 'issue' ? x.group : x.group === 'back' ? 'due' : x.group === 'unknown' ? 'unsure' : x.group]++
  return out
}
/**
 * What a project still asks for, each thing once: a clash between two disciplines is in the list of
 * both, and deciding it in one settles it in the other. `twice`: how many of them are in more than one.
 */
export function togetherOf(l: ReadonlyArray<Pick<VersionRead, 'left'> & { d: { id: string } }>): { left: number; twice: number } {
  const seen = new Map<string, number>(), done = new Set<string>()
  for (const v of l) for (const x of v.left) { const k = x.about === 'cause' ? x.id : x.issue ? `issue:${x.issue.guid}` : `${v.d.id}|${x.id}`; if (x.done) done.add(k); else seen.set(k, (seen.get(k) ?? 0) + 1) }
  const left = [...seen].filter(([k]) => !done.has(k))
  return { left: left.length, twice: left.filter(([, n]) => n > 1).length }
}
/** What a person has decided in this version, of all it asked. Put off is not decided. */
export function decidedOf(v: Pick<VersionRead, 'left'>): { decided: number; of: number; later: number } {
  const mine = v.left.filter((x) => !x.done || x.done.person), later = mine.filter((x) => x.done?.what === 'later').length
  return { decided: mine.filter((x) => x.done).length - later, of: mine.length, later }
}
/** Why a version is in the list, or null when it asks for nothing. */
export function whyOf(v: VersionRead): Why | null {
  if (v.state === 'stale' || v.state === 'other' || v.state === 'lost') return 'wrong'
  if (v.state === 'none') return 'compare'
  const left = v.left.filter((x) => !x.done)
  if (!left.length) return null
  if (left.some((x) => x.group === 'back' && x.about === 'issue')) return 'back'
  const { decided, later } = decidedOf(v)
  return decided || later ? 'half' : 'review'
}

/** The last thing its person said about an open issue, while it still waits for somebody here. */
export function pendingAnswer(i: Issue, p: Project | undefined): Said | null {
  const last = saidNow(i)
  if (!last || !isOpen(i)) return null
  // A comment for oneself, or another date, does not reach who asked: only a reply does, or giving it to somebody else.
  if (last.what !== 'done') return isAnswered(i, last) ? null : last
  // Counted from when it came in here: what was written before that is not a reply to it.
  const since = last.kept ?? last.at
  if (i.comments.some((c) => c.at > since) || i.events.some((e) => e.at > since)) return null
  // A later version says by itself what became of it: it is in its review.
  const d = p && i.origin ? latestIn(p, originStream(i.origin, p)) : undefined
  return d && d.id !== last.deliveryId && d.at > last.at ? null : last
}

/** Whose turn it is with what one person gives another to look at. Without a name nobody knows what is theirs. */
export function looksOf(o: { me: string; projects: readonly Project[]; handover: ReadonlyMap<string, Handover>; sets: readonly RuleSet[] }): Look[] {
  const me = personKey(o.me), out: Look[] = []
  if (!me) return out
  for (const p of o.projects) for (const d of official(p)) {
    const h = o.handover.get(d.id)
    // A newer version of the same discipline took its place: nobody has to look at this one.
    if (!h || latestIn(p, streamOf(d))?.id !== d.id) continue
    const back = h.answers.find((a) => !a.ok), said = h.answers.some((a) => a.ok && personKey(a.who) === me), base = { id: d.id, what: 'delivery' as const, name: d.label, due: h.due, project: p, delivery: d }
    if (h.state === 'returned' && personKey(h.by) === me && back) out.push({ ...base, why: 'returned', by: back.who, note: back.why })
    else if (h.state === 'ready' && !said && personKey(h.by) !== me && h.who.some((w) => personKey(w) === me)) out.push({ ...base, why: 'look', by: h.by, note: h.what })
  }
  for (const s of o.sets) {
    const v = s.versions[s.versions.length - 1]
    if (!v || s.withdrawn) continue
    // Changes were asked for: it is a draft again, and what was said is still open.
    const asked = v.status === 'draft' && personKey(v.author) === me ? threadsOf(s.talk ?? []).filter((t) => !t.on && !t.resolved && !t.withdrawn && personKey(t.by) !== me && t.at.slice(0, 10) >= v.date).pop() : undefined
    if (asked) out.push({ id: s.id, why: 'returned', what: 'rules', name: s.name, by: asked.by, note: asked.text, due: '' })
    if (v.status === 'review' && v.author.trim() && personKey(v.author) !== me) out.push({ id: s.id, why: 'look', what: 'rules', name: s.name, by: v.author, note: v.note, due: '' })
  }
  return out
}

export interface Untold { project: Project; delivery: Delivery; who: string[]; due: string }
/** Deliveries this person sent to be looked at, with who does not know it yet: nobody else tells them. `told`: when their message was copied, by lookKey(). */
export function untoldOf(o: { me: string; projects: readonly Project[]; handover: ReadonlyMap<string, Handover>; told: (key: string, who: string) => string }): Untold[] {
  const me = personKey(o.me)
  return o.projects.flatMap((project) => official(project).flatMap((delivery) => {
    const h = o.handover.get(delivery.id)
    if (!h || h.state !== 'ready' || personKey(h.by) !== me || latestIn(project, streamOf(delivery))?.id !== delivery.id) return []
    const who = h.who.filter((w) => personKey(w) !== me && !h.answers.some((a) => personKey(a.who) === personKey(w)) && o.told(lookKey(delivery.id), w) < h.sent)
    return who.length ? [{ project, delivery, who, due: h.due }] : []
  }))
}

export interface TodayInput {
  /** What has arrived in the folders that are watched. */
  folders?: ReadonlyArray<{ id: string; folder: string; files: readonly Entry[] }>
  /** The person's own: no example, none archived. */
  projects: readonly Project[]
  versions: readonly VersionRead[]
  issues: readonly Issue[]
  /** From lib/workspace/context: only the ones that wait. */
  steps: readonly NextStep[]
  /** Overdue lines of their checklists. */
  checks: ReadonlyArray<{ id: string; text: string; due: string }>
  /** Overdue tasks and questions that somebody else has. */
  tasks?: readonly LateTask[]
  looks?: readonly Look[]
  tells?: readonly Untold[]
  /** Versions put away until there is a newer one. */
  gone: ReadonlySet<string>
  /** The last time a message was copied for somebody of a project, '' when it is not known that it was (round-send/copied). Without it, nothing is said of replies. */
  copied?: (p: Project, who: string) => string
  /** The name of the person here: nobody writes to themselves. */
  me?: string
  /** Day of today, yyyy-mm-dd. */
  day: string
  backup: { due: boolean; last: string | null }
}

/** Days without a word before it is said. */
const SILENT = 7
/** Days in which what was given to somebody is still news. */
// Two weeks was too little: what nobody sent went away from Today in silence.
const LATELY = 60
const STEP: Partial<Record<NextStep['kind'], Why>> = { late: 'late', today: 'today', review: 'approval', publish: 'approval', fix: 'approval' }

type Known = Pick<TodayInput, 'projects' | 'issues' | 'versions' | 'copied'>
/** Of the issues here, what each one waits for: "again", they said it was done and a version still has it; an answer; or nothing of that. */
function stateOf(o: Known) {
  const home = new Map(o.projects.map((p) => [p.id, p]))
  // Issues without a project count too; the ones of a project that is not here (archived, the example) do not.
  const mine = o.issues.filter((i) => !i.projectId || home.has(i.projectId)), fixed = new Set(o.versions.flatMap((v) => v.fixed))
  // Said to be done, and the version that came after still has it. Each issue is in one line only.
  const still = new Map(o.versions.flatMap((v) => (v.checked?.still ?? []).map((x) => [x.guid, { d: v.d, who: x.said.by || x.assignee }] as const))), told = (i: Issue, who: string): string => { const p = home.get(i.projectId ?? ''); return p && o.copied && who ? o.copied(p, who) : '' }
  const again = new Set(mine.filter((i) => { const s = still.get(i.guid); return s && told(i, i.assignee || s.who) < s.d.at }).map((i) => i.guid))
  // A search for clashes has the last word about the ones it speaks of, as the check has about the others.
  const looked = new Set(o.versions.flatMap((v) => (v.project ? v.said : [])))
  const answers = new Map(mine.flatMap((i) => { const s = still.has(i.guid) || (i.clash && looked.has(i.guid)) ? null : pendingAnswer(i, home.get(i.projectId ?? '')); return s ? [[i.guid, s] as const] : [] }))
  return { home, mine, still, told, again, answers, loose: (i: Issue): boolean => !fixed.has(i.guid) && !again.has(i.guid) && !answers.has(i.guid) }
}
/** Overdue by its date, but it looks fixed or somebody has answered: nobody has to be chased for it. Wherever overdue ones are counted, these are said apart, as in Today. */
export function settledLate(o: Known & { day: string }): Set<string> {
  const { mine, loose } = stateOf(o); return new Set(mine.filter((i) => isOverdue(i, o.day) && !loose(i)).map((i) => i.guid))
}

export function waiting(o: TodayInput): Wait[] {
  const { home, mine, still, told, again, answers, loose } = stateOf(o), out: Wait[] = []
  const perProject = (list: readonly Issue[], key: (i: Issue) => string = () => ''): Issue[][] => {
    const by = new Map<string, Issue[]>()
    for (const i of list) { const k = `${i.projectId ?? ''}|${key(i)}`, a = by.get(k); if (a) a.push(i); else by.set(k, [i]) }
    return [...by.values()]
  }
  const isAside = (i: Issue): boolean => !!asideOf(i, home.get(i.projectId ?? ''))
  const dated = (why: 'late' | 'today', list: Issue[]): void => { for (const l of perProject(list, (i) => (isAside(i) ? 'aside' : ''))) out.push({ id: `${why}:${l[0].projectId ?? ''}${isAside(l[0]) ? ':aside' : ''}`, ...(isAside(l[0]) ? { aside: true as const } : {}), why, project: home.get(l[0].projectId ?? ''), about: 'issues', issues: l.sort((a, b) => (a.due ?? '').localeCompare(b.due ?? '') || a.n - b.n), ...(why === 'late' && !isAside(l[0]) ? alsoLate(l[0].projectId) : {}) }) }

  for (const l of perProject(mine.filter((i) => again.has(i.guid)), (i) => personKey(i.assignee || still.get(i.guid)!.who))) { const s = still.get(l[0].guid)!; out.push({ id: `again:${l[0].projectId}:${personKey(l[0].assignee || s.who)}`, why: 'again', project: home.get(l[0].projectId ?? ''), about: 'again', issues: l, who: l[0].assignee || s.who, label: s.d.label }) }
  const alsoLate = (project: string | undefined): { also?: number } => { const n = mine.filter((i) => i.projectId === project && isOverdue(i, o.day) && !loose(i) && !isAside(i)).length; return n ? { also: n } : {} }
  dated('late', mine.filter((i) => isOverdue(i, o.day) && loose(i)))
  dated('today', mine.filter((i) => isOpen(i) && i.due === o.day && loose(i)))
  for (const l of perProject(mine.filter((i) => answers.has(i.guid)), (i) => { const s = answers.get(i.guid)!; return `${s.what}|${personKey(s.by)}` })) {
    const { by, what } = answers.get(l[0].guid)!
    out.push({ id: `said:${l[0].projectId ?? ''}:${what}:${personKey(by)}`, why: what === 'done' ? 'said' : 'question', project: home.get(l[0].projectId ?? ''), about: 'answers', issues: l, who: by, what })
  }
  const untold = (i: Issue, at: string): boolean => { const p = home.get(i.projectId ?? ''); return !!p && !!at && !!o.copied && o.copied(p, i.assignee) < at }, passed = new Set(mine.filter((i) => untold(i, passedAt(i)))), written = mine.filter((i) => passed.has(i) || untold(i, replyAt(i)))
  for (const l of perProject(written, (i) => personKey(i.assignee))) out.push({ id: `reply:${l[0].projectId}:${personKey(l[0].assignee)}`, why: 'reply', project: home.get(l[0].projectId!), about: 'replies', issues: l, who: l[0].assignee, passed: l.filter((i) => passed.has(i)).length })

  // Given to somebody who has not got it. Of who never got a list from here, only what was given since the version of now came or in the last two months (before that, other ways were used; and a file that comes before the message is sent does not send it) and what came out of a photo of the site: that has no other way.
  const unsent = mine.filter((i) => {
    const p = home.get(i.projectId ?? ''), at = givenAt(i) || i.created
    if (!p || !o.copied || !isOpen(i) || !i.assignee.trim() || personKey(i.assignee) === personKey(o.me ?? '') || !loose(i) || written.includes(i) || isOverdue(i, o.day) || i.due === o.day || saidBy(i, i.assignee)) return false
    const had = o.copied(p, i.assignee)
    return had ? at > had : !!i.site || at >= (official(p).reduce((m, d) => (d.at > m ? d.at : m), '') || '9') || (p.deliveries.length > 0 && at >= new Date(Date.parse(o.day) - LATELY * 864e5).toISOString())
  })
  const share = new Map<string, { who: string; issues: Issue[]; looks: Untold[] }>(), shareOf = (who: string): { issues: Issue[]; looks: Untold[] } => { const k = personKey(who); if (!share.has(k)) share.set(k, { who, issues: [], looks: [] }); return share.get(k)! }
  for (const i of unsent) shareOf(i.assignee).issues.push(i)
  for (const x of o.tells ?? []) if (home.has(x.project.id)) for (const who of x.who) shareOf(who).looks.push(x)
  for (const [k, l] of share) { const projects = [...new Set([...l.looks.map((x) => x.project.id), ...l.issues.map((i) => i.projectId!)])].flatMap((id) => home.get(id) ?? []); out.push({ id: `unsent:${k}`, why: 'unsent', about: 'unsent', ...(projects.length === 1 ? { project: projects[0] } : {}), projects, ...l }) }

  // Nobody is chased for what they answered, for what is late (it is above) or for what they do not know yet.
  const days = (i: Issue): number => { const at = told(i, i.assignee); return at ? Math.floor((Date.parse(o.day) - Date.parse(localDay(new Date(at)))) / 864e5) : 0 }
  const quiet = mine.filter((i) => isOpen(i) && !!i.assignee.trim() && !(i.said ?? []).some((s) => personKey(s.by) === personKey(i.assignee)) && i.created <= told(i, i.assignee) && !isOverdue(i, o.day) && loose(i) && !written.includes(i) && days(i) >= SILENT)
  for (const l of perProject(quiet, (i) => personKey(i.assignee))) out.push({ id: `silent:${l[0].projectId}:${personKey(l[0].assignee)}`, why: 'silent', project: home.get(l[0].projectId!), about: 'silent', issues: l, who: l[0].assignee, days: days(l[0]) })

  for (const v of o.versions) {
    const why = whyOf(v)
    if (why && !o.gone.has(v.d.id)) out.push({ id: `version:${v.d.id}`, why, project: v.project, about: 'version', read: v, asks: asksOf(v), ...decidedOf(v) })
  }
  for (const p of home.values()) for (const stream of new Set(p.deliveries.map((d) => officialOf(streamOf(d))))) {
    const versions = openOptions(p, stream).map((s) => latestIn(p, s)!)
    if (versions.some((d) => !o.gone.has(d.id))) out.push({ id: `options:${p.id}:${stream}`, why: 'choose', project: p, about: 'options', stream, versions })
  }
  for (const { id, folder, files } of o.folders ?? []) if (files.length && home.has(id)) out.push({ id: `folder:${id}`, why: 'arrived', project: home.get(id), about: 'folder', folder, files })
  for (const s of o.steps) { const why = STEP[s.kind]; if (why) out.push({ id: s.id, why, about: 'step', step: s }) }
  for (const c of o.checks) out.push({ id: `check:${c.id}`, why: 'late', about: 'check', text: c.text, due: c.due })
  const byProject = new Map<string, LateTask[]>()
  for (const x of o.tasks ?? []) { const k = x.projectId ?? ''; if (!k || home.has(k)) byProject.set(k, [...(byProject.get(k) ?? []), x]) }
  for (const [k, l] of byProject) out.push({ id: `tasks:${k}`, why: 'late', project: home.get(k), about: 'tasks', tasks: l.sort((a, b) => a.due.localeCompare(b.due)) })
  for (const x of o.looks ?? []) if (!x.project || home.has(x.project.id)) out.push({ id: `look:${x.id}`, why: x.why, project: x.project, about: 'look', look: x })
  if (o.backup.due) out.push({ id: 'backup', why: 'backup', about: 'backup', last: o.backup.last })
  return together(out.sort(byOrder))
}

/** The versions of one project that nobody has begun are one thing to do, not four. */
function together(list: Wait[]): Wait[] {
  const heads = new Map<string, VersionRead[]>()
  return list.flatMap((w): Wait[] => {
    if (w.about !== 'version' || w.why !== 'review') return [w]
    const also = heads.get(w.read.project.id)
    if (also) { also.push(w.read); return [] }
    const mine: VersionRead[] = []
    heads.set(w.read.project.id, mine)
    return [{ ...w, also: mine }]
  })
}

/** The date it was due; the ones without a date go last. */
const dueOf = (w: Wait): string => (w.about === 'issues' ? w.issues[0].due : w.about === 'tasks' ? w.tasks[0].due : w.about === 'check' ? w.due : w.about === 'step' ? w.step.due : w.about === 'look' ? w.look.due : w.about === 'unsent' ? w.looks.reduce((m, x) => (x.due && (!m || x.due < m) ? x.due : m), '') : '') || '9999'
const errors = (w: Wait): number => (w.about === 'version' ? w.read.left.filter((x) => !x.done && x.severity === 'error').length : 0)
const depth = (w: Wait): number => (w.about === 'version' ? w.read.deepest?.m ?? 0 : 0)
/** The whole model is somewhere else: it is known before anything of it is decided. */
const shifted = (w: Wait): boolean => w.about === 'version' && !!w.read.moved
const since = (w: Wait): string => (w.about === 'version' ? w.read.d.at : '')
/** By reason. Then, what is late the longest; versions, the ones that moved whole, the ones with errors, then the ones with the deepest clash and then the newest. The rest as it came. */
export const byOrder = (a: Wait, b: Wait): number =>
  ORDER.indexOf(a.why) - ORDER.indexOf(b.why) || dueOf(a).localeCompare(dueOf(b)) || Number(shifted(b)) - Number(shifted(a)) || Number(errors(b) > 0) - Number(errors(a) > 0) || depth(b) - depth(a) || since(b).localeCompare(since(a))

/** What was looked at to say that nothing waits, and what nobody can answer for. */
export interface Checked {
  versions: number
  projects: number
  issues: number
  /** Versions never compared here: nobody knows what is new in them. */
  uncompared: VersionRead[]
  /** Projects of several disciplines where clashes were not looked for with the versions of today. */
  unsearched: Project[]
  /** Versions put away by the person, that asked for something. */
  away: number
}
export function checkedOf(o: Pick<TodayInput, 'projects' | 'versions' | 'issues' | 'gone'>, clashes: ReadonlyMap<string, { state: string }>): Checked {
  const home = new Set(o.projects.map((p) => p.id))
  return {
    versions: o.versions.length, projects: o.projects.length, issues: countedIn(o.issues.filter((i) => isOpen(i) && (!i.projectId || home.has(i.projectId))), o.projects).ours.length,
    uncompared: o.versions.filter((v) => v.state === 'none' || v.state === 'stale' || v.state === 'other' || v.state === 'lost'),
    unsearched: o.projects.filter((p) => ['never', 'old'].includes(clashes.get(p.id)?.state ?? '')), away: o.versions.filter((v) => o.gone.has(v.d.id) && whyOf(v)).length,
  }
}
