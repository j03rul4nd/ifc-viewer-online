// ─── What the owners of the work do not keep ─────────────────────────────────
// Rows beside them (../../evidence/rows): lines that are only added, that join
// between two people and that are undone. Nothing here is a copy of what an issue,
// a task or a version already says (docs/ONE_WORK_LIST.md). Pure, but for `say`.

import type { OwnSaid } from '../theirs/fields'
import { tellRows, valueOf, type Row, type Telling } from '../../evidence/rows'
import { personKey } from '../round-send/person'
import { readMessages, type Message } from '../threads/model'
import { givenIn, type Given, type GivenSaid } from './given'
import { readAs, readOn, type As, type OnBar } from '../build-people/said'

/** Where the rows of what is of no project go. No project has this id. */
export const NO_PROJECT = '-'

export type Every = 'day' | 'week' | '2weeks' | 'month'
export const EVERIES: readonly Every[] = ['day', 'week', '2weeks', 'month']
export interface WorkSaid extends /** A task that can be given (./given). */ GivenSaid {
  /** It comes back: when it is finished the next one is written (./repeat). '' = it was said that it does not. */
  every: Every | ''
  /** Order on the board, smallest first. */
  rank: number
  /** First day of its bar, yyyy-mm-dd. '' = only its day. */
  start: string
  hours: number
  /** Keys of what has to end before it. */
  after: string[]
  /** When somebody asked for a look at it; with `!` in front, when somebody took it out of there. '' = nobody said. Only for problems: the others have a state for it. */
  look: string
  /** What it is, when its store has no word for it. '' = what its store says. */
  as: As | ''
  /** Key of the stage it goes in. '' = none. */
  in: string
  /** The step of the company it is in, inside of its column (../theirs/steps). '' = the first. */
  step: string
  /** Where in the job it was put, and on what (../build-people/said). */
  on: OnBar
}

export type HandoverKind = 'progress' | 'fixes' | 'opinion' | 'final'
export const HANDOVER_KINDS: readonly HandoverKind[] = ['progress', 'fixes', 'opinion', 'final']
export interface HandoverSaid {
  what: string
  why: string
  type: HandoverKind
  /** Whose it is, by name. */
  by: string
  /** Asked to look at it, by name. */
  who: string[]
  due: string
  /** Guids of the problems it says it fixes. */
  fixes: string[]
  /** What its author did last. The rest is worked out (`handoverOf`). */
  state: 'draft' | 'ready' | 'closed'
  answer: { who: string; ok: boolean; why: string }
  message: Message
}
export interface RoomSaid { who: string; hours: number }
export interface GoalSaid { day: string }

export type HandoverState = 'draft' | 'ready' | 'returned' | 'accepted' | 'closed'
export interface Answer { who: string; ok: boolean; why: string; at: string }
export interface Handover {
  id: string; what: string; why: string; type: HandoverKind; by: string; who: string[]; due: string; fixes: string[]
  state: HandoverState
  /** The last answer of each one since it was last sent. */
  answers: Answer[]
  /** When it was last sent to be looked at. '' = never. */
  sent: string
  /** The last thing that happened. */
  at: string
  /** When it was accepted or closed. */
  ended: string
  messages: Message[]
  history: Array<{ at: string; by: string; what: 'draft' | 'ready' | 'closed' | 'ok' | 'back'; why?: string }>
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const strs = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && !!x))] : [])
const str = (v: unknown): string => (typeof v === 'string' ? v : '')

export function handoverOf(r: Row<'handover'>): Handover | null {
  const v = valueOf(r), lines = r.said.filter((s) => !s.undone).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  if (!v || !lines.length) return null
  const state = v.state === 'ready' || v.state === 'closed' ? v.state : 'draft', turns = lines.filter((s) => s.set.state), sent = turns.filter((s) => s.set.state === 'ready').pop()?.at ?? ''
  const by = new Map<string, Answer>()
  for (const s of lines) { const a = s.set.answer; if (a && typeof a.who === 'string' && s.at >= sent) by.set(personKey(a.who), { who: a.who, ok: a.ok === true, why: str(a.why), at: s.at }) }
  const who = strs(v.who), author = str(v.by), answers = [...by.values()], says = (w: string): Answer | undefined => by.get(personKey(w))
  // Without anybody asked, who sent it decides alone, and the screen says that.
  const need = who.length ? who : [author], back = answers.some((a) => !a.ok), all = need.every((w) => says(w)?.ok)
  const now: HandoverState = state !== 'ready' ? state : back ? 'returned' : all ? 'accepted' : 'ready'
  return {
    id: r.id.replace(/^h:/, ''), what: str(v.what), why: str(v.why), type: HANDOVER_KINDS.includes(v.type!) ? v.type! : 'progress', by: author, who, due: isDay(v.due) ? v.due : '', fixes: strs(v.fixes),
    state: now, answers, sent, at: lines[lines.length - 1].at,
    ended: now === 'accepted' ? answers.reduce((m, a) => (a.at > m ? a.at : m), '') : now === 'closed' ? turns[turns.length - 1].at : '',
    messages: readMessages(lines.flatMap((s) => (s.set.message ? [s.set.message] : []))),
    history: lines.flatMap((s): Handover['history'] => [...(s.set.state ? [{ at: s.at, by: s.by, what: s.set.state }] : []), ...(s.set.answer ? [{ at: s.at, by: s.set.answer.who, what: s.set.answer.ok ? 'ok' as const : 'back' as const, ...(s.set.answer.why ? { why: s.set.answer.why } : {}) }] : [])]),
  }
}

export interface Extras {
  work: Map<string, Partial<WorkSaid> & { given?: Given }>
  handover: Map<string, Handover>
  /** Hours a week, by person key. The last thing said in any project counts. */
  room: Map<string, RoomSaid & { /** Who said it. */ by?: string }>
  goal: Map<string, string>
  /** What was written in the fields of the company, by thing (../theirs/fields). */
  own: Map<string, OwnSaid>
}
export const noExtras = (): Extras => ({ work: new Map(), handover: new Map(), room: new Map(), goal: new Map(), own: new Map() })

/** Of every project, whatever else their rows hold. */
export function extrasOf(rows: readonly Row[]): Extras {
  const out = noExtras(), when = new Map<string, string>()
  for (const r of rows) {
    if (r.kind === 'work') {
      const v = valueOf(r as Row<'work'>); if (!v) continue
      const as = readAs(v.as), on = readOn(v.on), given = givenIn(v, (r as Row<'work'>).said)
      out.work.set(r.id.replace(/^w:/, ''), {
        ...(typeof v.rank === 'number' && Number.isFinite(v.rank) ? { rank: v.rank } : {}), ...(isDay(v.start) ? { start: v.start } : {}),
        ...(typeof v.hours === 'number' && v.hours > 0 ? { hours: v.hours } : {}), after: strs(v.after), look: str(v.look), ...(EVERIES.includes(v.every as Every) ? { every: v.every } : {}),
        ...(as ? { as } : {}), ...(str(v.in) ? { in: str(v.in) } : {}), ...(str(v.step) ? { step: str(v.step) } : {}), ...(on ? { on } : {}), ...(given ? { given } : {}),
      })
    } else if (r.kind === 'handover') { const h = handoverOf(r as Row<'handover'>); if (h) out.handover.set(h.id, h) }
    else if (r.kind === 'room') {
      const v = valueOf(r as Row<'room'>), last = r.said.reduce<{ at: string; by: string } | null>((m, s) => (!s.undone && (!m || s.at > m.at) ? s : m), null), at = last?.at ?? ''; if (!v || typeof v.who !== 'string') continue
      const k = personKey(v.who); if (at >= (when.get(k) ?? '')) { when.set(k, at); if (typeof v.hours === 'number' && v.hours > 0) out.room.set(k, { who: v.who, hours: v.hours, by: last?.by }); else out.room.delete(k) }
    } else if (r.kind === 'own') { const v = valueOf(r as Row<'own'>); if (v) out.own.set(r.id.replace(/^m:/, ''), v as OwnSaid) }
    else if (r.kind === 'goal') { const v = valueOf(r as Row<'goal'>); if (v && isDay(v.day)) out.goal.set(r.projectId, v.day) }
  }
  return out
}

/** What is kept in `look` when a problem goes to a column, a moment after its own change. The last one who decides is the one that counts. */
export const lookAt = (review: boolean, at: string): string => `${review ? '' : '!'}${new Date(Date.parse(at) + 1).toISOString()}`
export const workRow = (key: string): string => `w:${key}`
export const handoverRow = (deliveryId: string): string => `h:${deliveryId}`
export const roomRow = (who: string): string => `p:${personKey(who).replace(/\|/g, ' ')}`

/** Null: it could not be kept. If not, what takes it back (`untellRows`). */
export const say = (projectId: string, by: string, what: readonly Telling[]): Promise<string | null> => tellRows(projectId || NO_PROJECT, by, 'person', what)
export const sayWork = (projectId: string, by: string, key: string, set: Partial<WorkSaid>): Promise<string | null> => say(projectId, by, [{ id: workRow(key), kind: 'work', set }])
export const sayHandover = (projectId: string, by: string, deliveryId: string, set: Partial<HandoverSaid>): Promise<string | null> => say(projectId, by, [{ id: handoverRow(deliveryId), kind: 'handover', set }])
