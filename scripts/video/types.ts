// The clip script format. A clip is data: where it starts, what is seeded
// before the page loads, and the beats a viewer sees. Every on-screen string
// is a key into scripts/video/copy/<lang>.json, so a new language is one file.
//
// Targets name the UI by its English text. In other languages the text is
// looked up in src/locales/<lang>/workspace.json (whose keys are the English
// strings), so the same script drives the Spanish interface.

import type { Page } from 'playwright-core'

export type Orientation = 'h' | 'v'
export type Point3 = [number, number, number]

export interface Target {
  /** Visible text of the element (English source string). */
  text?: string
  /** ARIA role plus accessible name (English source string). */
  role?: [string, string]
  /** The label of a form field (English source string). */
  label?: string
  /** A CSS selector, used as is. */
  css?: string
  /** Narrow to elements containing this English text. */
  has?: string
  exact?: boolean
  nth?: number | 'last'
}

export type Step = (
  | { do: 'click'; target: Target; dbl?: boolean }
  | { do: 'hover'; target: Target }
  | { do: 'type'; target?: Target; input: string; enter?: boolean }
  | { do: 'press'; keys: string; badge?: string[] }
  | { do: 'select'; target: Target; value: string }
  | { do: 'fill'; target: Target; value: string }
  | { do: 'drop'; target: Target; file: string; label?: string }
  | { do: 'upload'; css: string; files: string[] }
  /** cut: drop the frames of the wait from the video (a check running). */
  | { do: 'waitText'; text: string; timeout?: number; cut?: boolean }
  | { do: 'wait'; ms: number }
  | { do: 'scroll'; target?: Target; dy?: number }
  | { do: 'spot'; target: Target; ms?: number }
  | { do: 'zoom'; target: Target; scale?: number; ms?: number }
  | { do: 'caption'; off?: boolean }
  /** Mouse wheel over a point of the frame (fractions 0..1): zooms the 3D view. */
  | { do: 'wheel'; at: [number, number]; dy: number; n?: number }
  /** Click a point of the frame (fractions 0..1): picks in the 3D view. */
  | { do: 'tap'; at: [number, number] }
  /** Click a point of the model (scene metres): picks in the 3D view wherever the camera is. */
  | { do: 'tap3d'; at: Point3 }
  /** Move the camera on an eased path, from where it is to a position and target (scene metres). */
  | { do: 'fly'; to: Point3; look: Point3; ms?: number }
  /** Enlarge the whole page towards a control or a model point, eased; no target goes back to the full frame. */
  | { do: 'push'; target?: Target; at3d?: Point3; scale?: number; ms?: number }
  /** Setup the interface has no button for (cut the scene, put the camera at its start). */
  | { do: 'call'; run: (page: Page, copy: Copy) => Promise<void> }
  /** Drag between two points of the frame (fractions 0..1): orbits the 3D view. */
  | { do: 'drag'; from: [number, number]; to: [number, number]; ms?: number; button?: 'left' | 'right' | 'middle' }
) & {
  /** Caption key shown as this step starts (clips.<id>.beats.<say>). */
  say?: string
  /** This caption sits at the left, clear of a panel at the right. */
  sayLeft?: boolean
  /** Pause after the step, in ms (default 900). */
  hold?: number
  /** Run only in this orientation. */
  only?: Orientation
}

export interface Clip {
  id: string
  /** Record only in these orientations (the phone layout lacks some tools). Default both. */
  orients?: Orientation[]
  /** Size budget in bytes, when a dense model needs more than the default 4 MB. */
  budget?: number
  /** Path and query, without the language (added for you). */
  url: string
  /** Device pixels per CSS pixel in landscape (default 5/3, i.e. 1152×648 CSS). Higher = larger UI. */
  density?: number
  /** Same for the vertical phone recording (default 2.5, i.e. 432×768 CSS). */
  densityV?: number
  /** Workspace plan to switch the preview to before recording. */
  plan?: 'pro' | 'team'
  /** localStorage seed, applied before any page script. */
  local?: Record<string, unknown> | ((copy: Copy) => Record<string, unknown>)
  /** Text that must be on screen before recording starts. */
  ready: string
  /** Steps run before recording (setup the viewer does not see). */
  before?: Step[]
  steps: Step[]
  /** Third-party models (models.ts) this clip opens through {models}/<file>. */
  models?: string[]
  /** Small on-screen credit for a third-party model (licence attribution). */
  credit?: string
  /** The hook is already up on the first frame, and that frame is the poster. */
  hookFirst?: boolean
  /** How long the hook stays before the first step, in ms (default 2300). */
  hookMs?: number
  /** How long the end card stays, in ms (default 3000). */
  endMs?: number
  /** Every caption at the left, under the action. */
  captionLeft?: boolean
  /** Captions at the top, for screens whose action is in the lower panel. */
  captionTop?: boolean | 'left'
  /** Beats (caption keys) this clip lends to the launch film, in order. Default: all. */
  film?: string[]
}

export interface Copy {
  lang: string
  endcard: { product: string; url: string; cta: string; tagline?: string }
  film: { title: string; hook: string; cta: string }
  inputs: Record<string, string>
  /** UI strings the app's catalogues do not have, English text → this language. */
  ui?: Record<string, string>
  /** Seed data (tender register) English text → this language. */
  tender?: Record<string, string>
  clips: Record<string, { title: string; hook: string; cta?: string; tagline?: string; beats: Record<string, string> }>
  /** Persona stories (npm run video -- --set ads). */
  personas?: Record<string, { title: string; who: string; problem: string; payoff: string; cta?: string }>
  /** CDE explainers (npm run video -- --set cde): opening and end cards. */
  cde?: Record<string, { title: string; who: string; problem: string; payoff: string; cta?: string }>
}
