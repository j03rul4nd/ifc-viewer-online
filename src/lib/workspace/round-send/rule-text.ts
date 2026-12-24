import { ruleName } from '../projects/model'
import { RULE } from './rule-words'
import type { Tr } from './strings'

/** A rule in plain words: also the title of the issue made of it. */
export const ruleText = (tr: Tr, rule: string, lang: string): string => (RULE[rule] ? tr(RULE[rule]) : ruleName(rule, lang))
