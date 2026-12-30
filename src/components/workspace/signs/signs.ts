// ─── One sign for each kind of thing ──────────────────────────────────────────
// The only place that says which sign a kind has: ours, or one of the library
// when everybody already knows it. No sign means two things (signs.test.ts).

import { BookOpen, CalendarDays, Camera, CircleCheck, CloudSun, FileText, Globe, MessageSquare, Presentation, UserRound, Video, type LucideIcon } from 'lucide-react'
import type { LinkKind } from '../../../lib/workspace/links/link'
import type { Entry } from '../../../lib/workspace/work/work-all'
import { kindKey } from '../sections/round/viewer/clash-strings'
import { PIECES, STATES, THINGS, type Drawing } from './draw'

export type Thing = keyof typeof THINGS | 'task' | 'document' | 'photo' | 'video' | 'day' | 'person' | 'meeting' | 'talk' | 'weather' | 'map' | 'help'
export type State = keyof typeof STATES
export type Piece = keyof typeof PIECES

export const SIGNS: Record<Thing, Drawing | LucideIcon> = {
  ...THINGS,
  task: CircleCheck, document: FileText, photo: Camera, video: Video, day: CalendarDays, person: UserRound,
  meeting: Presentation, talk: MessageSquare, weather: CloudSun, map: Globe, help: BookOpen,
}
export const isOurs = (s: Drawing | LucideIcon): s is Drawing => Array.isArray(s)

/** What a link leads to. */
const OF_LINK: Record<LinkKind, Thing> = {
  project: 'project', version: 'version', review: 'version', compare: 'compare', task: 'task', question: 'find', issue: 'issue', delivery: 'delivery',
  document: 'document', photo: 'photo', plan: 'plan', day: 'day', rules: 'rule', scene: 'scene', meeting: 'meeting', options: 'option',
}
export const ofLink = (k: LinkKind): Thing => OF_LINK[k]
/** What waits in the list of work. */
export const ofWork = (k: Entry['kind'], as?: Entry['as']): Thing => (as === 'review' ? 'asked' : as ? as : k === 'problem' ? 'issue' : k === 'question' ? 'find' : k)

const OF_CLASS: Record<string, Piece> = {
  COLUMN: 'column', BEAM: 'beam', MEMBER: 'beam', WALL: 'wall', SLAB: 'slab', ROOF: 'roof', FOOTING: 'footing', PILE: 'pile', CURTAINWALL: 'facade', DOOR: 'door', WINDOW: 'window',
  STAIR: 'stair', RAMP: 'ramp', RAILING: 'railing', COVERING: 'covering', DUCTSEGMENT: 'duct', DUCTFITTING: 'duct', AIRTERMINAL: 'duct', PIPESEGMENT: 'pipe', PIPEFITTING: 'pipe',
  CABLECARRIERSEGMENT: 'tray', CABLECARRIERFITTING: 'tray', EQUIPMENT: 'machine', FURNITURE: 'furniture', DECKSLAB: 'deck', SPACE: 'room',
}
/** Of an IFC class. Null: it has none, and its word is enough. */
export const ofClass = (c: string): Piece | null => OF_CLASS[kindKey(c)] ?? null
