// ─── What they said, and what was answered ───────────────────────────────────
// Pure. An answer belongs to who gave it: given to somebody else, the issue
// brings none along. A reply is a comment that says which answer it is to
// (Comment.re); it travels in the next message to that person, and the other
// comments stay here.

import type { Said } from '../decide/types'
import { isOpen, type Comment, type Issue } from '../issues/model'
import { personKey } from './person'
import type { Parcel } from './types'

const last = <T>(l: readonly T[]): T | null => l[l.length - 1] ?? null

/** The last thing this person said about it. */
export const saidBy = (i: Issue, who: string): Said | null => (who.trim() ? last((i.said ?? []).filter((x) => personKey(x.by) === personKey(who))) : null)
/** The last thing the person who has it said; when they said nothing, the last thing anybody did. */
export const saidNow = (i: Issue): Said | null => saidBy(i, i.assignee) ?? last(i.said ?? [])
/** What the one it was taken from said of it, for who has it now and has not spoken: why it comes to them. "Done" is no reason to pass it on. */
export const passedWith = (i: Issue, who: string): Said | null => { const s = who.trim() && !saidBy(i, who) ? last(i.said ?? []) : null; return s && s.what !== 'done' ? s : null }
export const repliesTo = (i: Issue, s: Said): Comment[] => i.comments.filter((c) => c.re === s.id)
/** Said by the one who has it: only then there is a next message to take a reply. */
export const isTheirs = (i: Issue, s: Said): boolean => personKey(i.assignee) === personKey(s.by)

/** Nobody has to do anything about this answer any more. A comment that is not a reply, or another date, is not an answer to it. */
export function isAnswered(i: Issue, s: Said): boolean {
  if (!isOpen(i) || repliesTo(i, s).length > 0) return true
  if (isTheirs(i, s)) return false
  // It is of somebody else now: what is "not theirs" was right, and a question waits only if it came after, for who cannot get it in a list.
  const since = s.kept ?? s.at
  return s.what === 'not-mine' || i.comments.some((c) => c.at > since) || i.events.some((e) => e.what === 'assignee' && e.at > since)
}

/** When the reply that their next message takes was written; '' when there is none. */
export const replyAt = (i: Issue, who = i.assignee): string => { const s = isOpen(i) ? saidBy(i, who) : null; return (s && last(repliesTo(i, s))?.at) ?? '' }

/** When it was put in the name of who has it; '' when it was theirs from the start. */
export const givenAt = (i: Issue): string => last(i.events.filter((e) => e.what === 'assignee' && personKey(e.to ?? '') === personKey(i.assignee)))?.at ?? ''
/** Taken from somebody who answered, and given to another: they do not know until their message is copied after this. '' when it was not. */
export const passedAt = (i: Issue): string => (isOpen(i) && i.assignee.trim() && (i.said ?? []).some((s) => !isTheirs(i, s)) ? givenAt(i) : '')

/** Something in the list of this person is newer than the message that was copied. */
export const changedSince = (p: Pick<Parcel, 'who' | 'issues'>, at: string): boolean => p.issues.some((i) => i.created > at || replyAt(i, p.who) > at || i.events.some((e) => e.what === 'assignee' && e.at > at && personKey(e.to ?? '') === personKey(p.who)))
