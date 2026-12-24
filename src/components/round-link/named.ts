// The versions a list speaks of, each with its model: "Architecture · FAC · v2".

import type { LinkSheet } from '../../lib/workspace/round-send/types'
import type { Say } from './words'

export const TRADE: Record<string, string> = { A: 'Architecture', S: 'Structure', M: 'Air conditioning', E: 'Electrical', P: 'Plumbing', F: 'Fire protection', C: 'Civil works', L: 'Landscape' }
/** The issues of one person can be of several models, and then their versions are not the one it was sent from. */
export function versionOf(s: LinkSheet, say: Say): string {
  const one = (t: string, part: string, v: string): string => [TRADE[t] && say(TRADE[t]), part, v].filter(Boolean).join(' · ')
  return [...new Set(s.models?.length ? s.models.map((m) => one(m.t, m.p ?? '', m.v)) : [one(s.of?.[0] ?? '', s.of?.[1] ?? '', s.version)])].join(', ')
}
