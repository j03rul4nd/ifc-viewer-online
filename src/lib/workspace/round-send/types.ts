// ─── Sending a round: to each person what is theirs, to the client the minutes ─
// Everything is made in the browser and leaves it only when the person copies,
// downloads or sends it. Nothing here talks to a server.

import type { LinkLook } from '../../brand/link-look'
import type { Said } from '../decide/types'
import type { Issue } from '../issues/model'
import type { RoundItem } from '../round/types'
import type { Taken } from './copied'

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
  /** Which ones, by guid. */
  news?: ReadonlyMap<string, 'new' | 'back'>
  /** The last time their list was taken to them, from any version of the project. */
  taken?: Taken
  /** Something in it is newer than that. */
  stale?: boolean
  /** Never taken, or not since something changed or this version came. */
  waits?: boolean
}

/** Programs we have steps for (i18n/rule-remediation). */
export type Program = 'revit' | 'archicad' | 'tekla' | 'allplan' | 'civil3d'
export const PROGRAMS: readonly Program[] = ['revit', 'archicad', 'tekla', 'allplan', 'civil3d']

/** One of the models the elements of a sheet are in. */
export interface SheetModel {
  /** Discipline, a code of lib/federation; '' when it is not known. */
  t: string
  /** What tells it from another of its discipline (FAC, beside INT), as whoever sends it calls it. */
  p?: string
  /** Version of that model. */
  v: string
  file: string
  /** The program it was exported from, when the file says so for certain. */
  app?: Program
  /** Mark of that delivery (./mark). */
  d: string
}

/**
 * What tells an element apart from the others like it, one fact in each line.
 * The first letter says which: `s` the space it is in, `w` what it is set in
 * (the wall of a door), `p` what it is a part of, `t` its type, `k` its mark,
 * `b` what it was called before it lost its name.
 * Only what the IFC says.
 */
export type Facts = string

/** The page a link opens. It travels inside the link itself, after the #, which browsers never send. */
export interface LinkSheet {
  v: 1
  project: string
  version: string
  /** yyyy-mm-dd */
  date: string
  from: string
  who: string
  /** Marks of the project and of the delivery it was made from (./mark). A sheet without it can only be answered in words. */
  ref?: [project: string, delivery: string]
  /** Language of the titles that are not written by a person. */
  lang?: string
  /** How the company that sends it looks (lib/brand/link-look). */
  look?: LinkLook
  models?: SheetModel[]
  /** The model that `version` is of: its discipline and, when there are two, its name. */
  of?: [t: string, p: string]
  items: Array<{
    n: number
    title: string
    priority: string
    due?: string
    text?: string
    /** Elements: name, class, storey, GlobalId ('' when it was left out). */
    els: Array<[string, string, string, string]>
    /** Elements left out to keep the link short. */
    more?: number
    /** Photos and files that it has, and that are not in the link. An old page leaves it out. */
    files?: [photos: number, files: number]
    // ── Since batch 2. An old page leaves these out, and an old link has none. ──
    /** Mark of the issue (./mark). */
    g?: string
    /** The rule it was made from: the page says what is expected and how to fix it in the language of the reader. */
    rule?: string
    /** The title is the one the app gives to that rule: the page says it in the language of the reader. */
    std?: true
    /** Fields that are missing or wrong: "Pset_WallCommon.FireRating". */
    need?: string[]
    /** What was asked for, in the words of whoever wrote the requirement. */
    want?: string
    /** Of each element of `els`. */
    facts?: Facts[]
    /** Index in `models` of each element, or one for all of them. */
    in?: number[]
    /** Numbers that find the elements in Revit, in the order of `els` and then the ones of the elements left out. 0 = it has none. Only when they can be trusted (./revit). */
    nums?: number[]
    /** They said it was done, in this version; and whether a later one still finds it. */
    said?: { v: string; still: boolean }
    /** Still open, but this version no longer has the problem in any of its elements, so none are listed. */
    fixed?: string
    /** Still open, and its elements are not in this version any more: not the same as fixed. */
    gone?: string
    /** How many are left in the version of now, and of how many it was made. Absent when all of them are. */
    left?: [n: number, of: number, v?: string]
    /** Some still fail and of others nobody can tell: a word of its own, so that a page of before says nothing instead of "5 of 8 left". */
    doubt?: [n: number, of: number, unsure: number, v: string]
    /** The number of the title is of another day and nobody knows how many are left: the ones there were, and in which version. */
    were?: [of: number, v: string]
    /** New in this version, or failing again. Only when not all of the list is. */
    news?: 'new' | 'back'
    /** The last thing they said, when it was not "done" or it was replied to. */
    told?: { what: Said['what']; v: string; note?: string }
    /** What the one who had it before said of it, when it was passed to this person. */
    passed?: { by: string; what: Said['what']; note?: string }
    /** Two are drawn in the same place: the page explains it and says how it is fixed. */
    twice?: true
    /** Of several clashes, which one crosses which: places in `els`. Only when it says it of all the ones listed. */
    cross?: Array<[number, number]>
    /** Properties that are empty and in how many elements, 0 when it is not known: the elements listed are only one of each (./examples). */
    /** With `sum`: the elements are all the ones there are, and not examples. */
    every?: true
    sum?: Array<[field: string, n: number]>
    /** Empty properties that are not in `sum`. */
    also?: number
    /** The check found `of` and only `n` are kept; `of` 0: it stops at `n`. */
    part?: [n: number, of: number]
    /** So many elements, that nobody lists one by one. */
    whole?: number
    /** What was replied to that. */
    reply?: { by: string; text: string }
  }>
  /** Issues left out to keep the link short: they are in the BCF. */
  more?: number
  /** Of which some GlobalIds, or how to fix them, had to be left out. */
  cut?: { ids?: true; how?: true }
}
/** Longer than this and mail programs start cutting it. */
export const MAX_LINK = 6000
