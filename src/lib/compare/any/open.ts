// ─── "What do you compare it with?", from anywhere ───────────────────────────
// The one door of docs/COMPARE_ANYWHERE.md. Small on purpose: every page that
// shows an IFC has it, and the rest is loaded when somebody presses.

import { create } from 'zustand'
import type { ViewerAPI } from '../../viewer'
import type { Version } from './version'

/** Several versions at once, of models of a project (chains, streamOf). Of one: its versions. Of several: days, or the first of each, the second… */
export interface Several { about?: string[]; of?: string[]; days?: string[]; turns?: number[] }
export interface Asked {
  /** What is on screen; the first one is what is compared. The rest are of the same scene. */
  bases: Version[]
  /** Already dropped on it: they come ticked. */
  files?: File[]
  /** The viewer that is seen: it is paused, and the comparison opens where it is looking. */
  viewer?: ViewerAPI | null
  /** Already being compared: what is chosen is added to them. */
  keep?: Version[]
  /** The comparator with tolerances, reports, IDS and BCF. Absent where there is none. */
  classic?: (before?: File, after?: File) => void
  /** Of the project it is in: whoever is asked for a version, is asked in it. */
  projectId?: string
  several?: Several
  /** More than two, and somebody wants them two by two. */
  pairs?: boolean
}
export type Shown = Asked & { /** In the order they were chosen, the base first. */ list: Version[]; /** Goes back to the question. */ from: 'sheet' | 'direct' }

/** A file that looks like something on screen, waiting for a yes or a no. */
export interface Dropped { file: File; like: Version; /** What the page does with it when it is not to compare. */ add: () => void; asked: Asked }

interface Store { asked: Asked | null; shown: Shown | null; dropped: Dropped | null }
export const useCompareAny = create<Store>(() => ({ asked: null, shown: null, dropped: null }))

// From where it was opened: the focus goes back there at the end of all, not to a window that is no longer.
let opener: HTMLElement | null = null
const start = (): void => { const s = useCompareAny.getState(); if (!s.asked && !s.shown && !s.dropped && typeof document !== 'undefined') opener = document.activeElement as HTMLElement | null }
/** With `keep`, over the comparison that is open. */
export const askWhat = (a: Asked): void => { start(); useCompareAny.setState((s) => ({ asked: a, shown: a.keep ? s.shown : null, dropped: null })) }
export const askDropped = (d: Dropped): void => { start(); useCompareAny.setState({ dropped: d }) }
export const showCompared = (a: Asked, list: Version[], from: Shown['from'] = 'direct'): void => { start(); useCompareAny.setState({ asked: null, dropped: null, shown: { ...a, list, from } }) }
/** Only the question, when there is a comparison behind it. */
export const closeQuestion = (): void => { if (useCompareAny.getState().shown) useCompareAny.setState({ asked: null }); else closeCompare() }
export const closeCompare = (): void => {
  useCompareAny.setState({ asked: null, shown: null, dropped: null })
  const to = opener
  opener = null
  // After the page is within reach again.
  if (typeof window !== 'undefined') setTimeout(() => { if (to?.isConnected && to !== document.body) to.focus({ preventScroll: true }) }, 0)
}
