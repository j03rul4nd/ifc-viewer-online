// ─── Asking somebody of the company for a version ────────────────────────────
// A request is a row of the project (../../evidence/rows): it travels and joins
// with the rest of it, and code from before carries it without knowing what it
// is (docs/COMPARE_ANYWHERE.md, "A request"). Nothing is sent to anybody.

import { tellRows, valueOf, type Row } from '../../evidence/rows'
import { isOption } from '../projects/lines'
import { streamOf, type Delivery, type Project } from '../projects/model'

export interface Who { id: string; name: string }
export interface AskSaid {
  what: string
  /** The chain of versions it is of ('' is the project's own); absent: nobody said it. */
  stream: string
  to: Who
  from: Who
  /** When it was asked. */
  at: string
  /** The version it will be compared with. */
  about: string
  done: { deliveryId: string; at: string }
  /** Withdrawn. */
  off: boolean
  /** Whoever asked has opened it. */
  seen: string
}
export interface Ask extends Pick<AskSaid, 'what' | 'to' | 'from' | 'at'>, Partial<Omit<AskSaid, 'what' | 'to' | 'from' | 'at'>> { id: string; projectId: string }

const isWho = (v: unknown): v is Who => { const w = v as Who; return !!w && typeof w.id === 'string' && typeof w.name === 'string' }

/** The requests of a project that are not withdrawn, the last ones first. One that cannot be read is left out, and stays as it is. */
export function asksIn(rows: readonly Row[]): Ask[] {
  return rows.flatMap((r) => {
    if ((r.kind as string) !== 'ask') return []
    const v = valueOf(r as Row<'ask'>)
    if (!v || typeof v.what !== 'string' || !isWho(v.to) || !isWho(v.from) || typeof v.at !== 'string') return []
    // Withdrawing wins, whatever the order it was written in.
    if ((r as Row<'ask'>).said.some((s) => !s.undone && s.set.off)) return []
    return [{ ...v, id: r.id, projectId: r.projectId } as Ask]
  }).sort((a, b) => b.at.localeCompare(a.at))
}

/**
 * The version that answers it: the one that came by its button, or the first of
 * that discipline that came later by any other way. Worked out, never written, so
 * it is the same in all the computers.
 */
export function answerTo(a: Ask, p: Pick<Project, 'deliveries'>): Delivery | null {
  const own = a.done && p.deliveries.find((d) => d.id === a.done!.deliveryId)
  if (own) return own
  return p.deliveries.filter((d) => d.at > a.at && (a.stream === undefined ? !isOption(streamOf(d)) : streamOf(d) === a.stream)).sort((x, y) => x.at.localeCompare(y.at))[0] ?? null
}
/** What it is compared with: the version it was asked about, or the one before the answer. */
export function beforeOf(a: Ask, answer: Delivery, p: Pick<Project, 'deliveries'>): Delivery | null {
  const about = a.about && p.deliveries.find((d) => d.id === a.about)
  if (about && about.id !== answer.id) return about
  const chain = p.deliveries.filter((d) => streamOf(d) === streamOf(answer)), i = chain.findIndex((d) => d.id === answer.id)
  return i > 0 ? chain[i - 1] : null
}

const newId = (): string => `ask:${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`}`
type New = Pick<AskSaid, 'what' | 'to' | 'from'> & Partial<Pick<AskSaid, 'stream' | 'about'>>
/** Null: it could not be kept. */
export async function askFor(projectId: string, a: New): Promise<string | null> {
  const id = newId(), what = a.what.replace(/\s+/g, ' ').trim().slice(0, 200)
  if (!what) return null
  return (await tellRows(projectId, a.from.name, 'person', [{ id, kind: 'ask', set: { ...a, what, at: new Date().toISOString() } }])) ? id : null
}
const more = async (a: Pick<Ask, 'id' | 'projectId'>, by: string, set: Partial<AskSaid>): Promise<boolean> => !!(await tellRows(a.projectId, by, 'person', [{ id: a.id, kind: 'ask', set }]))
export const withdraw = (a: Ask, by: string): Promise<boolean> => more(a, by, { off: true })
export const answered = (a: Pick<Ask, 'id' | 'projectId'>, by: string, deliveryId: string): Promise<boolean> => more(a, by, { done: { deliveryId, at: new Date().toISOString() } })
export const seen = (a: Ask, by: string): Promise<boolean> => more(a, by, { seen: new Date().toISOString() })
