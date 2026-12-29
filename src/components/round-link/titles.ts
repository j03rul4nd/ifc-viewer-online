// The names of the rules in the language of who reads. In a part of its own: they are heavier than the page.
import { RULE } from '../../lib/workspace/round-send/rule-words'
import { sendT } from '../../lib/workspace/round-send/strings'
import type { Around } from './list'

export const titlesIn = (lang: string): NonNullable<Around['title']> => (rule) => (RULE[rule] ? sendT(lang, RULE[rule]) : null)
