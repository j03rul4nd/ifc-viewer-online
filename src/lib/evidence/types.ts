// ─── Proofs: photos, videos, panoramas, scans and documents ──────────────────
// One record for all of them (docs/SITE_EVIDENCE.md). What the file says is
// kept as it was read and never changed; what comes later goes on top, each
// thing with its own undo. Every answer says where it comes from and how far
// off it may be.

import type { PhotoCamera } from './camera'
import type { Reading } from './meta'
import type { OwnGround } from './own-ground'

export type From = 'file' | 'person' | 'deduced'

/** Why we say it. The words are of the screen. */
export type How =
  | 'camera-clock' | 'clock-corrected' | 'file-name' | 'by-hand'
  | 'device-place' | 'device-compass' | 'drone-camera'
  | 'only-storey' | 'whole-visit' | 'walk' | 'repeated' | 'at-connector' | 'over-model' | 'in-scan'

export interface Fact<T> {
  value: T
  from: From
  how: How
  /** How far off it may be: metres, degrees or seconds, as the value. Null: nobody knows. */
  margin: number | null
  /** The margin is only a part of it: it may be off by more, and nobody says how much. */
  atLeast?: true
}

/** In metres of the project, as the plan is drawn: x and y of the IFC. */
export interface PlanPoint { x: number; y: number }

interface SaidBy { id: string; at: string; by: string; undone?: string }
/** What a proof is about. `at` says where inside it: a page and a point of a PDF, a second of a video, a row of a sheet. */
export interface Link { to: 'version' | 'element' | 'issue' | 'task' | 'zone' | 'day' | 'proof' | 'connector'; id: string; at?: { page?: number; x?: number; y?: number; second?: number; row?: string }; /** What it was called when it was said: its model may be gone. */ name?: string; /** The version it was seen in, of an element. */ d?: string; /** And where it was along an axis, as its numbers say: from, to, and to its right. */ along?: [number, number, number] }
/** `sheet`: its name; '' in a CSV. `head`: row of its headings, from 1. `column`: its heading as it is written. */
export interface TableJoin { sheet: string; head: number; column: string; by: 'guid' | 'tag' | 'name' | 'storey' | 'zone' }
/** Added on top of what the file says. The last one that nobody undid is the one that counts. */
export type Said = SaidBy & (
  | { what: 'when'; value: string; how: 'by-hand' | 'clock-corrected' }
  /** `d`: the version whose metres they are. */
  | { what: 'where'; value: PlanPoint; d: string; margin: number; /** Of the photo it repeats, or of the stair, lift or zone it was said to be at. */ how?: 'repeated' | 'at-connector' | 'over-model' | /** The scan that has it inside says it. */ 'in-scan' }
  /** Degrees clockwise from the y of the project. */
  | { what: 'look'; value: number; margin: number; how?: 'repeated' | 'over-model' | 'in-scan' }
  /** Laid over the model, by the same corners pressed in both (camera.ts): its place, its direction and its floor come from here. `d`: the version whose corners they are. Null: it is taken off, and what was said before counts again. */
  | { what: 'camera'; value: PhotoCamera | null; d: string }
  /** `value`: its name, that the code of before levels reads too. `level`: which one it is (levels.ts); it wins. */
  | { what: 'storey'; value: string; level?: string; how: 'by-hand' | 'whole-visit' | 'repeated' | /** A walk was drawn on it. */ 'walk' }
  /** The way somebody walked, drawn on one floor: all the photos that were told so in one go share it, and each one is on it by its hour (walk.ts). */
  | { what: 'walk'; value: { path: PlanPoint[]; storey: string; level?: string }; d: string }
  /** What was done or what is seen, in the words of whoever writes it. Empty: taken off. */
  | { what: 'note'; value: string }
  /** What was written of it is mended, or needs no more watching. `value`: the first proof of the visit in whose report it was said. Empty: it is watched again. */
  | { what: 'settled'; value: string }
  /** How serious what is written of the photo is, for an inspector ('none': it is no damage). Empty: it is not said any more. */
  | { what: 'level'; value: string }
  /** Links are many: each one counts until it is undone. `deduced`: proposed, and nobody has said yes. */
  | { what: 'link'; value: Link; from: 'person' | 'deduced' }
  /** Of a document: the other one, with a name like its own, is not a version of it. */
  | { what: 'apart'; value: string }
  /** A table joined with the model: where its headings are, which column names the elements, and by what (../workspace/tables). Null: it is not any more. */
  | { what: 'table'; value: TableJoin | null }
)

export interface Proof {
  v: 1
  /** SHA-256 of the original: the same file dropped twice, with another name, is one. */
  id: string
  projectId: string
  kind: 'photo' | 'video' | 'panorama' | 'scan' | 'document'
  name: string
  type: string
  bytes: number
  addedAt: string
  by: string
  /** The folder it came in, with the ZIP it was inside of. It is only looked for and shown, and never handed over. */
  from?: string
  read: Reading
  said: Said[]
  /** What of it is in this browser besides this record. */
  kept: { work: boolean; original: boolean }
}

/** A storey as the plan knows it. `key` is its name, or its height when it has none. */
export interface Storey { key: string; name: string; /** Metres, in the heights of the model. */ z: number }

/** What a project has under and over its plans. One for each project. */
export interface SiteMap {
  v: 1
  projectId: string
  /** The ground: id of a source of `lib/geo`. Null: none, and nobody outside is asked for anything. */
  base: { id: string; opacity: number } | null
  /** Grounds by their address, without their keys (own-ground.ts). */
  own?: OwnGround[]
  /** Sheets laid on its floors; the first one is the lowest. */
  over?: Over[]
  /** Data that says by itself where it is (land.ts). It goes over every floor. */
  land?: Land[]
  /** Pieces of a floor with a name, drawn by somebody. The rooms of the model are not here: they are read from it. */
  zones?: Zone[]
  /** Where somebody put the project on the map: the points they pressed on both. It wins over what the file says. */
  place?: { pairs: Array<{ from: PlanPoint; to: { lat: number; lon: number } }>; /** Version whose metres they are. */ d: string; at: string; by: string } | null
}

export interface Zone {
  id: string
  name: string
  storey: string
  level?: string
  /** x, y of each corner, in metres of the project. */
  ring: number[]
  /** Version whose metres they are. */
  d: string
  at: string
  by: string
}

/** A PDF, a picture or a drawing laid on a floor. What is kept is what somebody pressed: where it falls is worked out each time (place.ts). */
export interface Land {
  id: string
  /** The proof that is its file. */
  proof: string
  name: string
  on: boolean
  /** The server it was asked for, and if it had more than it gave. Never its address: it may have a key. */
  from?: { host: string; more?: boolean }
  /** When it was brought. */
  at: string
  by: string
}
export interface Over {
  id: string
  /** The proof that is its file, and its page. */
  proof: string
  page: number
  name: string
  storey: string
  level?: string
  /** Version whose metres they are. */
  d: string
  pairs: Array<{ from: PlanPoint; to: PlanPoint }>
  /** It was photographed at an angle: it is straightened with its points, four or more (tilt.ts). */
  tilt?: true
  /** Nobody knows a length of it: it is only looked at. It has no pairs, and nothing is put on it, so nothing has to be moved the day somebody says one. */
  loose?: true
  /** A scan that was put where its walls fall on the plan: how much of it does, 0 to 1. Nobody pressed its points. */
  fit?: number
  /** Its points when there was no model. What was put on it then is still in those metres, until somebody says whether it goes along (carry.ts). */
  was?: Array<{ from: PlanPoint; to: PlanPoint }>
  /** Of which sheet it is a version: the id of the first one. Without it, it is the only one. */
  doc?: string
  /** Day from which it counts, 2026-11-03. Without it, the day it was brought. */
  since?: string
  opacity: number
  on: boolean
  at: string
  by: string
}
