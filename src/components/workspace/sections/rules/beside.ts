// What a rule carries next to its sentence. Two rules can say the same and still be
// different: another name, only a warning, a tag. When two are compared, that is
// what has to be read, or both look alike.

import type { EirRule } from '../../../../lib/eir/eir-types'

type R = (text: string, vars?: Record<string, string | number>) => string
export const HOW_SERIOUS: Record<EirRule['severity'], string> = { error: 'It has to be corrected', warning: 'Only a warning', info: 'Only a note', ignored: 'Not checked' }

/** Of `rule`, only what `other` does not have the same. */
export function beside(rule: EirRule, other: EirRule | undefined, r: R): { label: string; text: string }[] {
  if (!other) return []
  const none = '—', out: { label: string; text: string }[] = []
  const add = (label: string, a: string, b: string): void => { if (a !== b) out.push({ label: r(label), text: a || none }) }
  add('Name in the reports', rule.message ?? '', other.message ?? '')
  add('If one does not meet it', r(HOW_SERIOUS[rule.severity]), r(HOW_SERIOUS[other.severity]))
  add('Tags', (rule.tags ?? []).join(', '), (other.tags ?? []).join(', '))
  add('Why it is like this', rule.note ?? '', other.note ?? '')
  return out
}
