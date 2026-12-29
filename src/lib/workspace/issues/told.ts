// What is told in a BCF as comments because it has no other place there. Only
// what a person wrote goes with their name: a button that somebody pressed is
// told by the app, and who closed an issue is in its status and its last change.

import type { BcfTopic } from '../../../types'
import type { Said } from '../decide/types'
import type { Comment, Issue } from './model'

export const APP = 'IFC Viewer Online'
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
/** Always the same one for the same words: sent twice, it is one comment and not two. */
export function guidOf(text: string): string {
  if (UUID.test(text)) return text
  const hex = [0x811c9dc5, 0x1b873593, 0xcc9e2d51, 0x85ebca6b].map((seed) => { let h = seed; for (let k = 0; k < text.length; k++) h = Math.imul(h ^ text.charCodeAt(k), 0x01000193); return (h >>> 0).toString(16).padStart(8, '0') }).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`
}
const WORD: Record<Said['what'], string> = { done: 'Done', question: 'Question', 'not-mine': 'Not mine' }

/** What was answered by message: a BCF has no other place for it than its comments. */
export const toldAsComments = (i: Issue): BcfTopic['comments'] => (i.said ?? []).flatMap((s) => [
  ...(s.note ? [{ guid: guidOf(s.id), date: s.at, author: s.by, text: s.note }] : []),
  // Of a question, or of something done and explained, the words say it already.
  ...(!s.note || s.what === 'not-mine' ? [{ guid: guidOf(s.note ? `${s.id}|${s.what}` : s.id), date: s.at, author: APP, text: `${s.by.trim() ? `${s.by.trim()}: ` : ''}${s.word ?? WORD[s.what]}` }] : []),
])

/** A comment as it is today for the others: what its author corrected here afterwards wins over what somebody changed outside before. */
export function asNow(i: Issue, c: Comment): Comment {
  const last = i.comments.filter((x) => x.does === 'edit' && x.in === c.guid && x.by.trim().toLowerCase() === c.by.trim().toLowerCase() && x.at > (c.changed?.at ?? '') && x.at > (c.stays?.at ?? '')).sort((a, b) => a.at.localeCompare(b.at)).pop(); if (!last) return c
  const { changed, ...own } = c; return { ...own, stays: { of: changed?.at ?? c.stays?.of ?? '', at: last.at, by: c.by } }
}
/** Its author took it off here. */
export const takenOff = (i: Issue, c: Comment): boolean => i.comments.some((x) => x.does === 'withdraw' && x.in === c.guid && x.by.trim().toLowerCase() === c.by.trim().toLowerCase())

/** The comments "Closed" and "Resolved" that this app wrote before in the name of who closed it: they come back in files of then, and nobody said them. */
export const neverSaid = (i: Issue): Set<string> => new Set(i.events.flatMap((e) => (e.what === 'status' && (e.to === 'closed' || e.to === 'resolved') ? [guidOf(`${i.guid}|${e.at}|${e.to}`)] : [])))
