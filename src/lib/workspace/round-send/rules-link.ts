// ─── What a project asks for, to hand it to whoever delivers ─────────────────
// Pure. Most of what a coordinator reviews could have been seen before it was
// sent. The rules of the project travel inside a link, after the #, as the list
// of a person does, and the page checks the file where it is. In it goes only
// what is asked for. Reading one is in rules-open.

import type { RulesConfig } from '../../../types'
import { parseIds } from '../../ids/ids-parser'
import { rulesOf } from '../projects/check'
import type { Project } from '../projects/model'
import { deflate, MAX_PACKED } from './link'
import { canPack } from './link-open'
import { RULES_EXT, RULES_KIND, RULES_VERSION, rulesOn } from './rules-open'

export interface Given {
  /** What the screen says before it is copied. `theirs`: written by the client, not by us. */
  n: number; name: string; theirs: boolean
}
export type RulesLink = (Given & { packed: string }) | (Given & { file: { name: string; text: string } }) | { nothing: 'unreadable' | 'old-browser' }

const isOff = (v: unknown): boolean => v === undefined || v === null || (typeof v === 'object' && !Object.keys(v).length)

/** `name`: what the check is called, in the language of who sends it. A check goes with its rules one by one: if ours change later, what was asked does not. */
export async function rulesLink(p: Pick<Project, 'name' | 'check' | 'minScore' | 'discipline'>, o: { name: string; discipline?: string; day: string }): Promise<RulesLink> {
  const rules = rulesOf(p.check), theirs = p.check.kind === 'ids', discipline = o.discipline ?? p.discipline
  let asks = 0
  if (p.check.kind === 'ids') {
    try { asks = parseIds(p.check.xml).specifications.length } catch { /* below */ }
    if (!asks) return { nothing: 'unreadable' }
  }
  const more = Object.fromEntries(Object.entries(rules as RulesConfig & Record<string, unknown>).filter(([k, v]) => !k.startsWith('RULE_') && !isOff(v)))
  const text = JSON.stringify({
    kind: RULES_KIND, v: RULES_VERSION, project: p.name, ...(discipline.trim() ? { discipline: discipline.trim() } : {}), name: o.name, date: o.day, ...(p.minScore ? { min: p.minScore } : {}),
    ...(p.check.kind === 'profile' ? { profile: p.check.id } : {}), on: Object.entries(rules).filter(([k, v]) => k.startsWith('RULE_') && v === true).map(([k]) => k.slice(5)), ...(Object.keys(more).length ? { more } : {}),
    ...(p.check.kind === 'ids' ? { ids: p.check.xml, asks } : {}),
  })
  const given: Given = { n: theirs ? asks : rulesOn(rules), name: o.name, theirs }, packed = canPack() ? await deflate(text) : null
  if (packed && packed.length <= MAX_PACKED) return { ...given, packed }
  if (!packed && !theirs) return { nothing: 'old-browser' }
  return { ...given, file: { name: `${p.name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim() || 'IFC'}${RULES_EXT}`, text } }
}
