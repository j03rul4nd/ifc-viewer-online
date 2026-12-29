// ─── What can be done here, once ─────────────────────────────────────────────
// Every act that a person does by hand has a name, what it needs, who may do it,
// whether it looks, changes or deletes, and how it is undone. The search box, the
// shortcuts and an agent call the same ones, and they call the functions of the
// buttons (docs/ASK_AND_CLAUDE.md, part 1). Nothing here knows of a screen.

import type { Project } from '../projects/model'
import type { Draft, Made } from '../work/make'
import type { Person } from '../work/model'
import type { Entry } from '../work/work-all'
import type { Change, Undo } from '../work/write'

/** What somebody may do, with the names of the roles of the company. */
export type May = 'read' | 'comment' | 'issue.create' | 'issue.edit'
/** `open`: its place is opened and nothing else: it goes outside, costs money or cannot come back. */
export type Does = 'look' | 'change' | 'delete' | 'open'

interface Any { /** What goes in it, for whoever fills it without seeing a screen. */ says: string; optional?: true }
export type Field = Any & (
  /** One thing or several: the key (`t-…`, `i-…`), `#12`, `task 12` or its title. */
  | { type: 'thing' } | { type: 'things' }
  /** By name. `me` is who asks. */
  | { type: 'person' } | { type: 'people' }
  | { type: 'project' } | { /** yyyy-mm-dd */ type: 'day' } | { type: 'text' } | { type: 'texts' } | { type: 'number' } | { type: 'yes' }
  | { type: 'one'; of: readonly string[] }
  | { /** What was checked, one by one: its text, whether it could be, and what shows it. */ type: 'points' })
export type Needs = Record<string, Field>
export interface ProofIn { text: string; ok: boolean; proof: string }
type Of<F extends Field> = F['type'] extends 'things' | 'people' | 'texts' ? string[] : F['type'] extends 'number' ? number : F['type'] extends 'yes' ? boolean : F['type'] extends 'points' ? ProofIn[] : string
export type Input<N extends Needs> = { [K in keyof N as N[K] extends { optional: true } ? never : K]: Of<N[K]> } & { [K in keyof N as N[K] extends { optional: true } ? K : never]?: Of<N[K]> }

/** Why it was not done. Nothing was changed. */
export type Why =
  /** There is no such thing, person, project or day. */ | 'none'
  /** It could be several. */ | 'which'
  /** Something that it needs was not said. */ | 'needs'
  /** This person may not. */ | 'may'
  /** It is so already. */ | 'already'
  /** An agent never closes, approves or deletes: a person does. */ | 'person'
  /** Somebody has it. */ | 'taken'
  /** It cannot be given yet: something is missing. */ | 'missing'
  /** Of an issue: it has one person, and no more. */ | 'one'
  /** It was not saved: this browser has no room left. */ | 'full'
  /** It needs the workspace open: a model, the 3D. */ | 'tab'
export type Done =
  | { ok: true; /** The keys of what it touched or found, the first one the one that was asked for. */ things: string[]; undo?: Undo; /** Where it is seen. */ path?: string; /** What it found, small and plain. */ found?: unknown; /** What moved with it. */ also?: string[]; /** What was not looked at: said, and never left out in silence. */ unseen?: string[] }
  | { ok: false; why: Why; /** The field, and what was said in it. */ field?: string; said?: string; /** The ones that it could be, or what is missing. */ could?: string[] }

export interface World {
  entries: readonly Entry[]
  by: ReadonlyMap<string, Entry>
  projects: readonly Project[]
  /** Everybody that is known here. Who asks is `ME`. */
  people: readonly Person[]
  name: (id: string) => string
}
/** Where the things are and how they are written. The workspace has one over this browser (./browser); a server can have its own. */
export interface Desk {
  /** The name of who asks, or ''. */
  me: string
  today: string
  /** An agent does it for them, and which one. Null: they do it by hand. */
  agent: string | null
  may: (x: May) => boolean
  /** The workspace is open: there are models to look at. */
  tab: boolean
  read: () => Promise<World>
  /** What changes, with what moves with it. Null: it was not saved. */
  write: (w: World, list: ReadonlyArray<readonly [Entry, Change]>) => Promise<{ undo: Undo; also: string[] } | null>
  make: (d: Draft) => Promise<Pick<Made, 'key' | 'undo'> | null>
  say: (e: Entry, text: string) => Promise<Undo | null>
  /** Ties papers that the project already has to a thing. */
  attach: (e: Entry, papers: readonly string[]) => Promise<Undo | null>
  papers: (projectId: string) => Promise<Array<{ id: string; name: string }>>
  erase: (list: readonly Entry[]) => Promise<Undo | null>
}

export interface Act<N extends Needs = Needs> {
  name: string
  /** One sentence, for whoever chooses among all of them. */
  says: string
  does: Does
  may: May
  /** Closing, approving and deleting: an agent does not. */
  person?: true
  needs: N
  run: (i: Input<N>, d: Desk, w: World) => Promise<Done>
}
export const act = <const N extends Needs>(a: Act<N>): Act => a as unknown as Act
export const no = (why: Why, field?: string, said?: string, could?: string[]): Done => ({ ok: false, why, ...(field ? { field } : {}), ...(said !== undefined ? { said } : {}), ...(could ? { could } : {}) })
