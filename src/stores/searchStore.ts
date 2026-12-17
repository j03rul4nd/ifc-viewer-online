// ─── Search box store ─────────────────────────────────────────────────────────
// Whether the box is open, what was used lately, and the one request it leaves
// for the Validation panel (which owns the fix dialogs and their re-check).

import { create } from 'zustand'
import { commandById, type CommandId } from '../lib/command-search/commands'

/** A fix the box asked for. The panel takes it, so a fix runs through the same
 *  preview, re-validation and undo as one started there. */
export type FixRequest =
  | { kind: 'safe'; ruleId?: string }
  | { kind: 'names'; ruleId: 'RULE_DUPLICATE_NAME' | 'RULE_EMPTY_NAME' }
  | { kind: 'confirm'; ruleId: string; modelId: string }

const KEY = 'ifc-search-recent:v1'
const MAX_RECENT = 5

function loadRecent(): CommandId[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is CommandId => typeof x === 'string' && !!commandById(x)).slice(0, MAX_RECENT) : []
  } catch { return [] }
}

interface SearchState {
  open: boolean
  /** Typed for the person by a link (`?find=`). Shown, never run. */
  initial: string
  /** Commands only: never what was typed, nor the name of an element. */
  recent: CommandId[]
  fixRequest: FixRequest | null
  setOpen: (open: boolean, initial?: string) => void
  used: (id: CommandId) => void
  requestFix: (r: FixRequest) => void
  clearFix: () => void
}

export const useSearchStore = create<SearchState>()((set, get) => ({
  open: false,
  initial: '',
  recent: loadRecent(),
  fixRequest: null,
  setOpen: (open, initial = '') => set({ open, initial: initial.slice(0, 200) }),
  used: (id) => {
    const recent = [id, ...get().recent.filter((x) => x !== id)].slice(0, MAX_RECENT)
    set({ recent })
    try { localStorage.setItem(KEY, JSON.stringify(recent)) } catch { /* private mode */ }
  },
  requestFix: (fixRequest) => set({ fixRequest }),
  clearFix: () => set({ fixRequest: null }),
}))
