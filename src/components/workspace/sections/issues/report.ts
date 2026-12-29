// The list on screen as a document for a meeting or for who has to fix it:
// grouped by person, what is late first, with the first saved picture.

import { spoken } from '../../../../lib/workspace/threads/model'
import { tagOf } from '../../../../lib/workspace/share/number'
import { PAGE, esc, header, type Brand } from '../pro/pro-reports'
import { byUrgency, isOverdue, type Issue } from '../../../../lib/workspace/issues/model'
import type { Jt } from '../projects/strings'
import type { TeamTx } from '../team/i18n'
import { dayText, priorityText, statusText } from './shared'
import { changedText, isChanged } from './ChangedBy'
import { eventWords, withWord } from './event-strings'

/** Elements named per issue; the rest are counted. They are all in the BCF and the CSV. */
const MAX_ELEMENTS = 12
/** The last ones that were said; the rest are counted. */
const MAX_SAID = 3

export interface ReportInput {
  issues: readonly Issue[]
  pictures: Readonly<Record<string, string>>
  projectName: (id?: string) => string
  /** The project the list is filtered by, when it is. */
  scope?: string
  today: string
  /** The option an issue is of, in words, when that option does not count: it is in no number of the project. */
  aside?: (i: Issue) => string
  brand: Brand
  /** Its step, where the company gave them its names. Nothing: our state. */
  step?: (i: Issue) => string
  /** Names of what is attached to it: the files themselves are not in here, and that is said. */
  files?: (i: Issue) => readonly string[]
}

export function issuesReportHtml({ issues, pictures, projectName, scope, today, brand, aside = () => '', step, files = () => [] }: ReportInput, j: Jt, tt: TeamTx, lang: string): string {
  const groups = new Map<string, Issue[]>(), e = eventWords(lang)
  const ours = issues.filter((i) => !aside(i)), apart = issues.filter((i) => aside(i))
  for (const i of [...ours].sort(byUrgency(today))) groups.set(i.assignee, [...(groups.get(i.assignee) ?? []), i])
  // Nobody's go last: they are what the meeting has to hand out.
  const order = [...groups].sort(([a], [b]) => Number(!a) - Number(!b) || a.localeCompare(b))
  const late = ours.filter((i) => isOverdue(i, today)).length

  const one = (i: Issue, named = false): string => {
    const view = i.viewpoints.find((v) => /^data:image\/(png|jpeg|webp);/.test(pictures[v.guid] ?? '')), talk = spoken(i.comments), said = talk.slice(-MAX_SAID), names = files(i)
    const due = i.due ? `<span${isOverdue(i, today) ? ' class="bad"' : ''}>${esc(dayText(i.due))}${isOverdue(i, today) ? ` · ${esc(tt('overdue'))}` : ''}</span>` : esc(tt('No date'))
    const facts = [withWord(e, step?.(i) || statusText(tt, i.status), i, 'status'), withWord(e, priorityText(tt, i.priority), i, 'priority'), scope ? '' : projectName(i.projectId), aside(i), named && (i.assignee || tt('Unassigned'))].filter((x): x is string => !!x).map(esc)
    const shown = i.elements.slice(0, MAX_ELEMENTS)
    return `<section class="issue"><div class="what"><h3>${tagOf(i)}${esc(i.title)}</h3><p class="muted">${[...facts, due].join(' · ')}</p>` +
      (i.description ? `<p class="text">${esc(i.description)}</p>` : '') +
      (talk.length > said.length ? `<p class="muted">${esc(j('Comments before these ones, that are not here: {{n}}', { n: talk.length - said.length }))}</p>` : '') +
      said.map((c) => `<p class="text"><strong>${esc(c.by)}</strong> ${esc(c.text)}</p>${isChanged(c) ? `<p class="text muted">${esc(changedText(lang, c))}</p>` : ''}`).join('') +
      (names.length ? `<p class="muted">${esc(j('Attached to it, and not in this document: {{list}}', { list: names.join(', ') }))}</p>` : '') +
      (shown.length ? `<ul class="els">${shown.map((e) => `<li>${esc([e.n, e.c].filter(Boolean).join(' · '))} <span class="mono">${esc(e.g)}</span></li>`).join('')}</ul>${i.elements.length > shown.length ? `<p class="muted">${esc(j('and {{n}} more', { n: i.elements.length - shown.length }))}</p>` : ''}` : '') +
      `</div>${view ? `<img src="${esc(pictures[view.guid])}" alt="">` : ''}</section>`
  }
  // theme-allow-color: a printed report is always on white paper
  const style = '<style>h2{font-size:15px;margin:24px 0 4px;break-after:avoid}h3{font-size:13.5px;margin:0}p{margin:3px 0}.issue{display:flex;gap:18px;justify-content:space-between;border-top:1px solid #ddd;padding:12px 0;break-inside:avoid}.what{min-width:0;flex:1}.issue img{width:240px;height:150px;object-fit:cover;border:1px solid #ddd;border-radius:6px;flex:none}.text{white-space:pre-wrap;overflow-wrap:anywhere}.els{margin:6px 0 0;padding:0;list-style:none;font-size:12px}.mono{font-family:ui-monospace,monospace;font-size:10.5px;color:#777;overflow-wrap:anywhere}@media(max-width:560px){.issue{flex-direction:column}}</style>'
  const sub = [scope, dayText(today), `${tt('Issues')}: ${ours.length}`, late ? j('Overdue issues: {{n}}', { n: late }) : ''].filter(Boolean).join(' · ')
  return PAGE(`${tt('Issues')} ${today}`, style + header(brand, tt('Issues'), sub) + order.map(([who, list]) => `<h2>${esc(who || tt('Unassigned'))} <span class="muted">${list.length}</span></h2>${list.map((i) => one(i)).join('')}`).join('') + (apart.length ? `<h2>${esc(j('Of options that do not count'))} <span class="muted">${apart.length}</span></h2>${[...apart].sort(byUrgency(today)).map((i) => one(i, true)).join('')}` : ''), brand)
    .replace('<html>', `<html lang="${esc(lang)}">`)
}
