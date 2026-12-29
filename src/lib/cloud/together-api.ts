// ─── Working at the same time: what the server says ─────────────────────────
// Its shapes (snake_case, as it sends them). The calls are in ./paid-client.

import type { Thing } from '../workspace/links/link'

export interface ApiColleague { id: string; name: string | null }
export interface ApiPassFile { h: string; n: string; s: number }
export interface ApiPassed {
  id: string; from: string; note: string; things: Array<{ thing: Thing; title: string }>; at: string; /** False: its files are on their way. */ sent: boolean; until: string
  taken_back: boolean; /** Its thirty days are over. */ over: boolean; edited: boolean
  /** Whoever received it sees only their own line. */
  to: Array<{ id: string; opened_at: string | null }>
  files: ApiPassFile[]
}
export type NoticeKind = 'passed' | 'given' | 'named' | 'answer' | 'look' | 'changed' | 'done' | 'hours'
export interface ApiNotice { id: string; kind: NoticeKind; from: string; project: string; thing: Thing | null; title: string; body: string; key: string; times: number; at: string; passed?: ApiPassed }
export type Hears = 'all' | 'mine' | 'none'
export interface ApiHow { projects: Record<string, 'all' | 'none'>; quiet_until: string | null; hidden: boolean }
export interface ApiTogether { company: string; me: string; now: string; people: ApiColleague[]; /** There is a room here: things can be heard at once. */ socket: boolean; settings: ApiHow; waits: ApiNotice[] }
export interface ApiTell { to: string; kind: 'given' | 'named' | 'answer' | 'look' | 'done' | 'hours'; key: string; thing: Thing; title: string; body?: string }
export interface ApiPass { id: string; to: string[]; note?: string; things?: Array<{ thing: Thing; title: string }>; files?: ApiPassFile[] }
