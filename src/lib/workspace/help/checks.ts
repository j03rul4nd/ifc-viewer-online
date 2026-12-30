// What the help promises about a form ("FF-[0-9]+"), asked to the same reader
// that checks the models. Pure.

import { translateXsdPattern } from '../../ids/ids-value'
import type { NamingRule } from '../../requirements/iso-naming'

/** `broken`: no model could ever meet it. `plain`: it is one code, and only that one is accepted. */
export function patternIs(text: string): 'ok' | 'broken' | 'plain' {
  const t = text.trim(), x = translateXsdPattern(t)
  if (x === null) return 'broken'
  try { new RegExp(`^(?:${x})$`) } catch { return 'broken' }
  return /\d/.test(t) && !/[[\]\\+*?.(){}|^$]/.test(t) ? 'plain' : 'ok'
}
/** "^…$" is said by the rule itself, and other programs that read the IDS would take the signs for letters. */
export const bare = (text: string): string => text.trim().replace(/^\^(.*[^\\])\$$/s, '$1')

/** A name that this naming rule accepts, to be shown as the example. */
export function nameThatFits(rule: NamingRule): string {
  const part = (f: NamingRule['f'][number]): string => f.v?.[0] ?? (f.d ? '1'.padStart(f.mn ?? 4, '0') : 'X'.repeat(f.mn ?? 2))
  return [...rule.f.map(part), ...(rule.st ? [rule.st[0]] : []), ...(rule.rv ? ['P01'] : [])].join(rule.sep)
}
