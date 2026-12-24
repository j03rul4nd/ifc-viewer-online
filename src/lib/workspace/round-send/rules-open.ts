// ─── Reading what a project asks for, from a link or a file ──────────────────
// Pure, and by itself, as link-open: it is what the page loads on the phone of
// somebody who is going to send a model. Whoever opens one may have been sent
// anything: nothing in it is believed, only known fields go through, and each
// of them with its length.

import type { RulesConfig } from '../../../types'
import { line, MAX, unpack } from './link-open'

/** Another number is another way of writing it: it is said, and nothing is checked with half of it. */
export const RULES_VERSION = 1
export const RULES_KIND = 'ifc-viewer-online/rules'
/** What it is called when it does not fit in a link. */
export const RULES_EXT = '.ifcrules.json'
/** An IDS of a client has some hundred kB. */
export const MAX_RULES_FILE = 8 * 1024 * 1024

/** What the check of a project looks at, on the day it was handed out. No people, no files, no results, no decisions. */
export interface RulesSheet {
  project: string
  /** Of the model that is asked for, as the project calls it. */
  discipline?: string
  /** What the check is called: "Quality review", or the name of the IDS. */
  name: string
  /** yyyy-mm-dd */
  date: string
  /** Lowest score that is accepted. Absent: the project sets none. */
  min?: number
  /** Which check of ours it was. The rules below are what counts: ours may change later. */
  profile?: string
  rules: RulesConfig
  /** The requirements of whoever asks, whole. */
  ids?: string
  /** How many requirements the IDS has. */
  asks?: number
}
export type OpenedRules = { ok: true; rules: RulesSheet } | { ok: false; why: 'damaged' | 'newer' }

/** Not one of the kind: what a person drops by mistake is told apart from one that is damaged. */
export const looksLikeRules = (text: string): boolean => text.slice(0, 400).includes(RULES_KIND)

const isStr = (v: unknown): v is string => typeof v === 'string'
const DAMAGED: OpenedRules = { ok: false, why: 'damaged' }
const RULE = /^RULE_[A-Z0-9_]{1,60}$/, LODS: readonly unknown[] = [100, 200, 300, 350, 400], SEVERITIES: readonly unknown[] = ['error', 'warning', 'info']
/** What a rule takes besides being on, and how each is written. */
const isText = (v: unknown): boolean => isStr(v) && !!v && v.length <= 1000, isList = (v: unknown): boolean => Array.isArray(v) && v.length <= 500 && v.every(isText)
const byKey = (ok: (v: unknown, k: string) => boolean) => (v: unknown): boolean => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 500 && Object.entries(v).every(([k, x]) => k.length <= 100 && ok(x, k))
const MORE: Record<string, (v: unknown) => boolean> = {
  lodLevel: (v) => LODS.includes(v), namingConventionPatterns: byKey(isText), requiredPsets: byKey(isList), classificationSystems: isList, iso19650FilenamePattern: isText,
  severityOverrides: byKey((v, k) => RULE.test(k) && SEVERITIES.includes(v)), thresholds: byKey((v) => typeof v === 'number' && Number.isFinite(v) && v > 0),
}
/** All of it or nothing: with a piece left out it would be checked with other rules, and nobody would hear. */
const readMore = (v: unknown): Partial<RulesConfig> | null => (v === undefined ? {} : byKey((x, k) => Object.keys(MORE).includes(k) && MORE[k](x))(v) ? (v as Partial<RulesConfig>) : null)

export function readRules(x: unknown): OpenedRules {
  const v = x as Record<string, unknown> | null
  if (!v || typeof v !== 'object' || v.kind !== RULES_KIND || typeof v.v !== 'number') return DAMAGED
  if (v.v > RULES_VERSION) return { ok: false, why: 'newer' }
  const day = isStr(v.date) && /^\d{4}-\d{2}-\d{2}$/.test(v.date) && !Number.isNaN(Date.parse(v.date)) ? v.date : ''
  if (v.v !== RULES_VERSION || !isStr(v.project) || !isStr(v.name) || !day || !Array.isArray(v.on) || !v.on.length || v.on.length > 300 || !v.on.every((r) => isStr(r) && RULE.test(`RULE_${r}`))) return DAMAGED
  const more = readMore(v.more), min = v.min === undefined ? undefined : typeof v.min === 'number' && v.min > 0 && v.min <= 100 ? Math.round(v.min) : null
  // Something is asked for that cannot be read: checking without it would say yes too soon.
  if (min === null || (v.ids !== undefined && (!isStr(v.ids) || !v.ids.trim()))) return DAMAGED
  if (!more) return { ok: false, why: 'newer' }
  return { ok: true, rules: {
    project: line(v.project, MAX.name), name: line(v.name, MAX.name), date: day, ...(isStr(v.discipline) && v.discipline.trim() ? { discipline: line(v.discipline, 60) } : {}), ...(min ? { min } : {}),
    ...(isStr(v.profile) ? { profile: line(v.profile, 60) } : {}), rules: { ...Object.fromEntries((v.on as string[]).map((r) => [`RULE_${r}`, true])), ...more },
    ...(isStr(v.ids) ? { ids: v.ids } : {}), ...(typeof v.asks === 'number' && Number.isInteger(v.asks) && v.asks > 0 ? { asks: Math.min(v.asks, 100_000) } : {}),
  } }
}

export async function openRules(packed: string): Promise<OpenedRules> { try { return readRules(await unpack(packed)) } catch { return DAMAGED } }
export function openRulesText(text: string): OpenedRules { try { return text.length > MAX_RULES_FILE ? DAMAGED : readRules(JSON.parse(text.replace(/^\ufeff/, ''))) } catch { return DAMAGED } }

/** How many things of ours are looked at. */
export const rulesOn = (r: RulesConfig): number => Object.entries(r).filter(([k, v]) => RULE.test(k) && v === true).length
