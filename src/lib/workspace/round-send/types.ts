// ─── Sending a round: to each person what is theirs, to the client the minutes ─
// Everything is made in the browser and leaves it only when the person copies,
// downloads or sends it. Nothing here talks to a server.

import type { Issue } from '../issues/model'
import type { RoundItem } from '../round/types'

/** New problems of one rule that no open issue covers yet: one line to hand out. */
export interface ToAssign {
  rule: string
  severity: 'error' | 'warning' | 'info'
  items: RoundItem[]
  /** Who, and why we say it. Null = nobody to suggest. Never applied without a click. */
  suggest: { who: string; why: 'same-rule' | 'same-discipline' } | null
  /**
   * Nobody ever had this rule: these, that failed already in the version
   * before, go in the same issue. Absent when there are none.
   */
  also?: number
}

/** What one person gets. `who` '' = the ones nobody has. */
export interface Parcel {
  who: string
  /** Open issues of the project that are theirs, most urgent first. */
  issues: Issue[]
  /** Of those: made in this round, back in this round, already there. */
  fresh: number
  back: number
  waiting: number
}

/** The page a link opens. It travels inside the link itself, after the #, which browsers never send. */
export interface LinkSheet {
  v: 1
  project: string
  version: string
  /** yyyy-mm-dd */
  date: string
  from: string
  who: string
  items: Array<{
    n: number
    title: string
    priority: string
    due?: string
    text?: string
    /** Elements: name, class, storey, GlobalId. */
    els: Array<[string, string, string, string]>
    /** Elements left out to keep the link short. */
    more?: number
  }>
  /** Issues left out to keep the link short: they are in the BCF. */
  more?: number
}
/** Longer than this and mail programs start cutting it. */
export const MAX_LINK = 6000
