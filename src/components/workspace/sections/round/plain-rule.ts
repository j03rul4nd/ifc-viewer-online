// The rules in plain words, the same in the lists of a round, in what is sent
// and in the title of an issue. Screens outside the round load the words only
// when it is on; until then, and always with it off, the name is the one of the app.

import { useEffect, useState } from 'react'
import { ruleName } from '../../../../lib/workspace/projects/model'
import { wsLocale } from '../../i18n'
import { useRoundOn } from './on'

/** Messages that say what the plain name of their rule already says. Anything they add (a value, a name) and they stay. */
const REPEATS: Record<string, RegExp> = {
  RULE_EMPTY_NAME: /^Element has no Name$/, RULE_EMPTY_LONGNAME: /^\w+ has no LongName$/, RULE_MISSING_TYPE: /^Element has no associated IfcTypeObject$/,
  RULE_ORPHAN_ELEMENT: /^Element is not contained in any spatial structure element$/,
  RULE_MISSING_MATERIAL: /^\w+ has no associated material \(IfcRelAssociatesMaterial\)\.$/, RULE_MISSING_CLASSIFICATION: /^\w+ has no classification reference\.$/, RULE_EMPTY_STOREY: /^IfcBuildingStorey has no contained elements or spaces\.$/,
}
export const repeatsRule = (rule: string, message: string): boolean => !!REPEATS[rule]?.test(message)

/** The plain name of a rule, in the language of the app. */
export const loadPlainRule = async (lang = wsLocale()): Promise<(rule: string) => string> => {
  const [{ ruleText }, { sendT }] = await Promise.all([import('../../../../lib/workspace/round-send/minutes'), import('../../../../lib/workspace/round-send/strings')])
  return (rule) => ruleText((text, vars) => sendT(lang, text, vars), rule, lang)
}
export function useRuleTitle(): (rule: string) => string {
  const on = useRoundOn(), [plain, set] = useState<{ say: (rule: string) => string } | null>(null)
  useEffect(() => { let live = true; if (on) void loadPlainRule().then((say) => { if (live) set({ say }) }).catch(() => undefined); return () => { live = false } }, [on])
  return on && plain ? plain.say : (rule) => ruleName(rule, wsLocale())
}
