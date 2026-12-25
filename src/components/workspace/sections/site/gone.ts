// Said by the viewer when it was asked for a project, or for a set of one, and
// what it needs is not here.
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { listText } from '../round/clash/strings'
import { many as manyOf, roundT, type Rt } from '../round/strings'
import { goneVersions, sideName, type Said } from './set-words'
import { siteT } from './strings'

const said = (lang: string): Said => ({ t: (text, vars) => siteT(lang, text, vars), many: (text, n, vars) => manyOf(siteT(lang, text), n, lang, vars), r: ((text: string, vars?: Record<string, unknown>) => roundT(lang, text, vars)) as Rt, lang })
export const goneText = (lang: string): string => { const { t } = said(lang); return t('The files of this project are not in this browser.') }
export const noSetText = (lang: string): string => { const { t } = said(lang); return t('This set is not in this browser.') }
/** Which ones are not opened: their file is not kept here any more, or (`d` null) their version is not in the project. */
export function lostText(lang: string, p: Project, l: ReadonlyArray<{ stream: string; d: Pick<Delivery, 'label'> | null }>): string {
  const s = said(lang), { many } = s, file = l.flatMap((x) => (x.d ? [`${sideName(s.r, p, x.stream)} (${x.d.label})`] : [])), version = l.filter((x) => !x.d).map((x) => sideName(s.r, p, x.stream))
  return [...(file.length ? [many('The file of {{list}} is not in this browser any more/The files of {{list}} are not in this browser any more', file.length, { list: listText(lang, file) })] : []), ...(version.length ? [goneVersions(s, version)] : [])].join(' · ')
}
