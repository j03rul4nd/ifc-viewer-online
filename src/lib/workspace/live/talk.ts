// The conversation of a project: rows that are only added, like all that is said
// of it (../../evidence/rows), so it goes with the project and two people
// writing at once lose nothing.

import { placesOf, tellRows, type Row } from '../../evidence/rows'
import { readMessages, type Message } from '../threads/model'

export interface TalkSaid { message: Message }
const ROW = 'c:project'
/** The place where it is, for an address or for who is there. */
export const TALK = 'talk'
export const talkOf = (rows: readonly Row[]): Message[] => readMessages(rows.filter((r) => r.kind === 'talk').flatMap((r) => (r as Row<'talk'>).said.flatMap((s) => (s.undone || !s.set.message ? [] : [s.set.message]))))
export const talkIn = async (project: string): Promise<Message[]> => talkOf((await placesOf(project)).rows)
/** False: there was no room for all of them. */
export async function sayTalk(project: string, l: readonly Message[]): Promise<boolean> {
  for (const message of l) if (await tellRows(project, message.by, 'person', [{ id: ROW, kind: 'talk', set: { message } }]) === null) return false
  return true
}
