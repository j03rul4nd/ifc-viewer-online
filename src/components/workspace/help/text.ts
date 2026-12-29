// The words of one entry, whoever wrote them: the help itself, the cover of the
// function or its tool. A line that is already somewhere is taken from there.

import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { DICT, helpT } from '../../../lib/workspace/help/strings'
import type { HelpEntry } from '../../../lib/workspace/help/entries'
import { FUNCTIONS } from '../../covers/functions'
import { coverT } from '../../covers/strings'
import { cleanT, DICT as CLEAN } from '../clean/strings'
import { wsT } from '../i18n'
import { forOwn, forRound, SECTIONS, TOOLS as TOOLS_PAGE } from '../registry'
import { ALL_TOOLS } from '../tools/list'

export interface HelpWords {
  lang: string
  h: (text: string, vars?: Record<string, unknown>) => string
  titleOf: (e: HelpEntry) => string
  lineOf: (e: HelpEntry) => string
}
const labelOf = (e: HelpEntry): string => { const s = SECTIONS.find((x) => x.id === e.section); return e.id === 'tools' ? TOOLS_PAGE.label : s ? (forOwn(forRound(s), true, true)[0] ?? s).label : '' }
/** The English text of its line, and who has its translations. */
export function lineKey(e: HelpEntry): string { return e.what ?? (e.fn ? FUNCTIONS[e.fn].says : ALL_TOOLS.find((t) => t.id === e.tool)?.says ?? '') }

export function helpWords(lang: string): HelpWords {
  const h = (text: string, vars?: Record<string, unknown>): string => helpT(lang, text, vars)
  return {
    lang: lang.slice(0, 2), h,
    titleOf: (e) => { const own = e.title, fn = e.fn && FUNCTIONS[e.fn].title; return own ? h(own) : fn && !e.section ? coverT(lang, fn) : wsT(labelOf(e)) },
    lineOf: (e) => { const t = lineKey(e); return DICT[t] ? h(t) : !e.what && e.fn ? coverT(lang, t) : CLEAN[t] ? cleanT(lang, t) : t },
  }
}
/** `const { h, titleOf, lineOf } = useHelp()` follows the app language. */
export function useHelp(): HelpWords { const { i18n } = useTranslation(), lang = i18n?.language || 'en'; return useMemo(() => helpWords(lang), [lang]) }
