// How each thing is called, the same in the card and in its titles.

import { useMemo } from 'react'
import type { About, Named } from '../../../lib/workspace/what/about'
import { ruleName, type Delivery, type Project } from '../../../lib/workspace/projects/model'
import { propertyWords } from '../../../lib/ids/ids-say'
import { wsLocale } from '../i18n'
import { shortName } from '../sections/round/review/say'
import { useR } from '../sections/round/strings'
import { classText } from '../sections/round/viewer/clash-strings'
import { chainText } from '../sections/round/words'
import { useQ } from './strings'

const big = (s: string): string => s.charAt(0).toLocaleUpperCase() + s.slice(1)
export interface Names { kindName(c: string): string; elementName(e: Named): string; versionName(p: Project, d: Delivery): string; /** In words, when it has them. */ dataName(n: string): string; titleOf(a: Exclude<About, { kind: 'node' }>): string }
export function useNames(): Names {
  const q = useQ(), r = useR(), lang = wsLocale()
  return useMemo(() => {
    const kindName = (c: string): string => big(classText(lang, c, 'label')), elementName = (e: Named): string => (e.n ? shortName(e.n) : q('{{kind}}, without a name', { kind: kindName(e.c) }))
    const versionName = (p: Project, d: Delivery): string => [chainText(r, p, d), d.label].filter(Boolean).join(' · ')
    const words = new Map([...propertyWords(lang).map((x) => [x.name, x.word] as const), ['Material', q('Material')], ['Type', q('Type')], ['Classification', q('Classification')]]), dataName = (n: string): string => words.get(n) ?? n
    return { kindName, elementName, versionName, dataName, titleOf: (a) => (a.kind === 'element' ? elementName(a.el) : a.kind === 'data' ? dataName(a.name) : a.kind === 'version' ? versionName(a.project, a.delivery) : a.kind === 'rule' ? ruleName(a.id, lang) : a.kind === 'person' ? a.who : a.project.name) }
  }, [q, r, lang])
}
