// What the viewer knows of what is mine: which version each model of the scene is,
// the scene that is on, what is being done and what could not be put.

import { create } from 'zustand'
import type { ViewerAPI } from '../viewer'
import type { SeeRule } from '../scene-doc/scene-show'
import type { Why } from './bring'
import type { Scene } from './scenes'

/** The version of a project that a model of the scene is. */
export interface Own { projectId: string; stream: string; deliveryId: string }
export type Told =
  | { k: 'rule'; rule: SeeRule; model: string }
  | { k: 'lost'; n: number; model: string }
  | { k: 'unread'; model: string }
  | { k: 'model'; name: string; why: Why }
  | { k: 'key'; of: 'layer' | 'device' | 'map'; name: string }
  | { k: 'map'; declined: boolean }
  | { k: 'data' }
  | { k: 'aside'; n: number }
export interface Step { name: string; /** 0–99 while it comes from the shared project; null: it is being opened. */ pct: number | null; what: 'bring' | 'open' | 'map' }

/** What App lends: its filters live in it. */
export interface Hands {
  api(): ViewerAPI | null
  filters(): { hidden: ReadonlySet<string>; isolated: string | null; element: number | null; elementModel: string | null; other: boolean }
  setFilters(f: { hidden: ReadonlySet<string>; isolated: string | null; element: number | null; elementModel: string | null }): void
}
interface MineState {
  of: Readonly<Record<string, Own>>
  now: Scene | null
  step: Step | null
  told: readonly Told[]
  /** What was switched off as a group, by model: it is still that when it is saved. */
  groups: Readonly<Record<string, readonly SeeRule[]>>
  set(p: Partial<Omit<MineState, 'set'>>): void
}
export const useMine = create<MineState>()((set) => ({ of: {}, now: null, step: null, told: [], groups: {}, set: (p) => set(p) }))

let hands: Hands | null = null
export const lend = (h: Hands): (() => void) => { hands = h; return () => { if (hands === h) hands = null } }
export const handsNow = (): Hands | null => hands
/** A model that is being opened from here was checked when it came to its project: its panel does not open by itself. */
let quiet = 0
export const isQuiet = (): boolean => quiet > 0
export async function quietly<T>(f: () => Promise<T>): Promise<T> { quiet++; try { return await f() } finally { setTimeout(() => { quiet-- }, 1500) } }
