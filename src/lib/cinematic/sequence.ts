// ─── Sequences: shots back to back, joined by cuts or cross-fades ─────────────

import { applyEasing, clamp01 } from './easing'
import type { Bounds, CameraPose, Shot } from './path'
import { shotPoseAt } from './path'
import type { LayerTrack, ScalarKey } from './tracks'

export interface Transition {
  kind: 'cut' | 'crossfade'
  /** Seconds; centred on the boundary. Ignored for cuts. */
  duration: number
}

export interface TitleCard {
  text: string
  /** Seconds the card is fully visible; it fades in/out over `fade`. */
  from: number
  to: number
  fade?: number
  /** Vertical position, 0 = top, 1 = bottom. Default 0.5. */
  y?: number
}

export interface Sequence {
  shots: Shot[]
  /** transitions[i] joins shots[i] and shots[i+1]; missing = cut. */
  transitions: Transition[]
  tracks: LayerTrack[]
  /** Vignette radius over time: 0 = closed, 1 = touches the frame edge, >1 = gone. */
  vignette?: ScalarKey[]
  title?: TitleCard
}

export interface ShotSample {
  index: number
  /** Local progress 0–1 within the shot. */
  t: number
}

export interface SequenceSample {
  primary: ShotSample
  /** During a cross-fade: the incoming shot, drawn over primary at `alpha`. */
  secondary?: ShotSample & { alpha: number }
}

export function sequenceDuration(seq: Sequence): number {
  return seq.shots.reduce((s, sh) => s + Math.max(0, sh.duration), 0)
}

/** Start time (seconds) of every shot. */
export function shotStarts(seq: Sequence): number[] {
  const out: number[] = []
  let acc = 0
  for (const s of seq.shots) { out.push(acc); acc += Math.max(0, s.duration) }
  return out
}

/** Which shot(s) are on screen at time t, and how far through them. */
export function sampleSequence(seq: Sequence, time: number): SequenceSample {
  const n = seq.shots.length
  if (n === 0) return { primary: { index: 0, t: 0 } }
  const starts = shotStarts(seq)
  const total = sequenceDuration(seq)
  const t = Math.min(Math.max(0, time), total)
  let i = 0
  while (i < n - 1 && t >= starts[i + 1]) i++
  const local = (k: number) => (seq.shots[k].duration > 0 ? clamp01((t - starts[k]) / seq.shots[k].duration) : 1)

  // Cross-fade windows straddle the boundary before and after shot i.
  for (const k of [i - 1, i]) {
    if (k < 0 || k >= n - 1) continue
    const tr = seq.transitions[k]
    if (!tr || tr.kind !== 'crossfade' || tr.duration <= 0) continue
    const boundary = starts[k + 1]
    const half = tr.duration / 2
    if (t >= boundary - half && t < boundary + half) {
      const a = k, b = k + 1
      const at = (s: number) => (seq.shots[s].duration > 0 ? clamp01((t - starts[s]) / seq.shots[s].duration) : 1)
      return {
        primary: { index: a, t: at(a) },
        secondary: { index: b, t: at(b), alpha: applyEasing('smooth', (t - (boundary - half)) / tr.duration) },
      }
    }
  }
  return { primary: { index: i, t: local(i) } }
}

/** The camera pose(s) at time t. */
export function sequencePosesAt(seq: Sequence, bounds: Bounds, aspect: number, time: number): { a: CameraPose; b?: CameraPose; alpha: number } {
  const s = sampleSequence(seq, time)
  const a = shotPoseAt(seq.shots[s.primary.index], bounds, aspect, s.primary.t)
  if (!s.secondary) return { a, alpha: 0 }
  return { a, b: shotPoseAt(seq.shots[s.secondary.index], bounds, aspect, s.secondary.t), alpha: s.secondary.alpha }
}

/** Title card opacity at time t (0 when there is none). */
export function titleAlpha(title: TitleCard | undefined, t: number): number {
  if (!title || !title.text.trim()) return 0
  const f = Math.max(0.01, title.fade ?? 0.6)
  if (t < title.from - f || t > title.to + f) return 0
  if (t < title.from) return applyEasing('smooth', (t - (title.from - f)) / f)
  if (t > title.to) return 1 - applyEasing('smooth', (t - title.to) / f)
  return 1
}

/** Frame times for a fixed-timestep render (never the wall clock). */
export function frameTimes(seq: Sequence, fps: number): number[] {
  const n = Math.max(1, Math.round(sequenceDuration(seq) * fps))
  return Array.from({ length: n }, (_, i) => i / fps)
}
