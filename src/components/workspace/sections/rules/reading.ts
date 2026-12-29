// The documents somebody is going through, each with what they ticked, corrected
// and added, until it is saved: opening another one, going to another page or
// closing the browser does not take it away. In this browser, as the other notes
// of work in progress, and a row for each: two tabs with two documents keep both.

import type { EirRule } from '../../../../lib/eir/eir-types'
import type { AskAnswers, AskVersion } from '../../../../lib/requirements/asks/asks'
import type { Annex } from '../../../../lib/requirements/annex/open-annex'
import { changeRow, doing } from '../round/doing'

/** The row of when there was only one; the ones of now go on with the id. */
const ROW = '#reading'
export interface Reading {
  /** `source`: the published set it comes from, by its id. */
  doc: { name: string; annex: Annex; source?: string } | null
  hand: Record<string, boolean>; mark: string; loose: boolean; name: string | null; version: AskVersion | null
  answers: Record<string, AskAnswers>; fixed: Record<string, EirRule | null>; added: EirRule[]
  /** They went on to another, or back to the start: it is offered, and it does not open by itself. */
  left?: boolean
  /** Of its row. The one of when there was only one has none. */
  id?: string
  /** How many were ticked when it was left, to say it next to its name. */
  ticked?: number
  /** When it was last touched. */
  at?: number
}
interface Row { id: string; v: 1; reading: Reading }

/** Whether there is anything to lose. */
export const worth = (x: Reading): boolean => !!x.doc || x.added.length > 0 || Object.keys(x.hand).length > 0 || Object.keys(x.fixed).length > 0
const rowOf = (id: string | undefined): string => (id ? `${ROW}:${id}` : ROW)

/** All of them, the last one touched first. */
export async function readings(): Promise<Reading[]> {
  const l = await doing<Row[]>('readonly', (os) => os.getAll(IDBKeyRange.bound(ROW, `${ROW}:\uffff`)))
  return (l ?? []).flatMap((r) => (r?.v === 1 && r.reading && worth(r.reading) ? [r.reading] : [])).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
}
/** The one to go on with: the one that was open, or else the last one left. */
export const readingNow = async (): Promise<Reading | null> => { const l = await readings(); return l.find((x) => !x.left) ?? l[0] ?? null }
export const keepReading = (x: Reading): Promise<void> => changeRow<Row>(rowOf(x.id), () => ({ id: rowOf(x.id), v: 1, reading: { ...x, at: Date.now() } }))
export const dropReading = (id: string | undefined): Promise<void> => changeRow<Row>(rowOf(id), () => null)

/** The same file, read again: the same name and the same words, so what was ticked in it still means the same. */
export function sameDocument(a: Reading['doc'], b: Reading['doc']): boolean {
  if (!a || !b || a.name !== b.name || a.source !== b.source) return false
  const of = ({ annex: x }: NonNullable<Reading['doc']>): string => JSON.stringify([x.found, x.sets, x.said, x.loose, x.pages])
  return of(a) === of(b)
}
