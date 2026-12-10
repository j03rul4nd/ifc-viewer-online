// ─── Guided workflows and checklists: kept in this browser ───────────────────
// One JSON blob per kind under localStorage. Anything read back is checked;
// a broken value is dropped rather than crashing the workspace.

import type { KvStore } from '../quality-gate/policy-store'
import type { Checklist, Goal } from './checklists'
import type { WorkflowRun } from './runner'
import type { WorkflowTemplate } from './templates'
import { sanitizeTemplate, type ClientTemplate } from './client-templates'

export const KEYS = { runs: 'ifc-ws-workflow-runs', templates: 'ifc-ws-workflow-templates', lists: 'ifc-ws-checklists', goals: 'ifc-ws-goals', clients: 'ifc-ws-client-templates' } as const
export const STORE_EVENT = 'ifc-ws-workflows'

function kv(s?: KvStore): KvStore | null {
  if (s) return s
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isStr = (v: unknown): v is string => typeof v === 'string'

function read<T>(key: string, ok: (v: unknown) => v is T, s?: KvStore): T[] | null {
  try {
    const raw = kv(s)?.getItem(key)
    if (raw == null) return null
    const v: unknown = JSON.parse(raw)
    return Array.isArray(v) ? v.filter(ok) : []
  } catch { return [] }
}

function write(key: string, v: unknown, s?: KvStore): void {
  try { kv(s)?.setItem(key, JSON.stringify(v)) } catch { /* private mode */ }
  if (!s && typeof dispatchEvent === 'function') dispatchEvent(new Event(STORE_EVENT))
}

const isStep = (v: unknown) => isObj(v) && isStr(v.id) && isStr(v.title) && isObj(v.target)
const isRun = (v: unknown): v is WorkflowRun => isObj(v) && isStr(v.id) && isStr(v.title) && Array.isArray(v.steps) && v.steps.every(isStep) && Array.isArray(v.done)
const isTemplate = (v: unknown): v is WorkflowTemplate => isObj(v) && isStr(v.id) && isStr(v.title) && Array.isArray(v.steps) && v.steps.every(isStep)
const isItem = (v: unknown) => isObj(v) && isStr(v.id) && isStr(v.text) && typeof v.done === 'boolean'
const isList = (v: unknown): v is Checklist => isObj(v) && isStr(v.id) && isStr(v.title) && isStr(v.scope) && Array.isArray(v.items) && v.items.every(isItem)
const isGoal = (v: unknown): v is Goal => isObj(v) && isStr(v.id) && isStr(v.title) && typeof v.target === 'number' && typeof v.current === 'number'

export const loadRuns = (s?: KvStore) => read(KEYS.runs, isRun, s) ?? []
export const saveRuns = (v: WorkflowRun[], s?: KvStore) => write(KEYS.runs, v, s)
export const loadOwnTemplates = (s?: KvStore) => (read(KEYS.templates, isTemplate, s) ?? []).map((t) => ({ ...t, builtIn: false }))
export const saveOwnTemplates = (v: WorkflowTemplate[], s?: KvStore) => write(KEYS.templates, v, s)
/** null = never saved, so the caller can seed an example. */
export const loadLists = (s?: KvStore) => read(KEYS.lists, isList, s)
export const saveLists = (v: Checklist[], s?: KvStore) => write(KEYS.lists, v, s)
export const loadGoals = (s?: KvStore) => read(KEYS.goals, isGoal, s)
export const saveGoals = (v: Goal[], s?: KvStore) => write(KEYS.goals, v, s)

export function loadClientTemplates(s?: KvStore): ClientTemplate[] {
  try {
    const raw = kv(s)?.getItem(KEYS.clients)
    const v: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(v) ? v.map((t) => sanitizeTemplate(t)).filter((t): t is ClientTemplate => !!t) : []
  } catch { return [] }
}
export const saveClientTemplates = (v: ClientTemplate[], s?: KvStore) => write(KEYS.clients, v, s)
