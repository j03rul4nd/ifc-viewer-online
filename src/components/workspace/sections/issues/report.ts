// The list on screen as a document for a meeting or for who has to fix it:
// grouped by person, what is late first, with the first saved picture.

import { PAGE, esc, header, type Brand } from '../pro/pro-reports'
import { byUrgency, isOverdue, type Issue } from '../../../../lib/workspace/issues/model'
import type { Jt } from '../projects/strings'
import type { TeamTx } from '../team/i18n'
import { dayText, priorityText, statusText } from './shared'

/** Elements named per issue; the rest are counted. They are all in the BCF and the CSV. */
const MAX_ELEMENTS = 12

export interface ReportInput {
  issues: readonly Issue[]
  pictures: Readonly<Record<string, string>>
  projectName: (id?: string) => string
  /** The project the list is filtered by, when it is. */
  scope?: string
  today: string
  brand: Brand
}

export function issuesReportHtml({ issues, pictures, projectName, scope, today, brand }: ReportInput, j: Jt, tt: TeamTx, lang: string): string {
  const groups = new Map<string, Issue[]>()
  for (const i of [...issues].sort(byUrgency(today))) groups.set(i.assignee, [...(groups.get(i.assignee) ?? []), i])
  // Nobody's go last: they are what the meeting has to hand out.
  const order = [...groups].sort(([a], [b]) => Number(!a) - Number(!b) || a.localeCompare(b))
  const late = issues.filter((i) => isOverdue(i, today)).length

  const one = (i: Issue): string => {
    const view = i.viewpoints.find((v) => /^data:image\/(png|jpeg|webp);/.test(pictures[v.guid] ?? '')), last = i.comments[i.comments.length - 1]
    const due = i.due ? `<span${isOverdue(i, today) ? ' class="bad"' : ''}>${esc(dayText(i.due))}${isOverdue(i, today) ? ` · ${esc(tt('overdue'))}` : ''}</span>` : esc(tt('No date'))
    const facts = [statusText(tt, i.status), priorityText(tt, i.priority), scope ? '' : projectName(i.projectId)].filter(Boolean).map(esc)
    const shown = i.elements.slice(0, MAX_ELEMENTS)
    return `<section class="issue"><div class="what"><h3>#${i.n} ${esc(i.title)}</h3><p class="muted">${[...facts, due].join(' · ')}</p>` +
      (i.description ? `<p class="text">${esc(i.description)}</p>` : '') +
      (last ? `<p class="text"><strong>${esc(last.by)}</strong> ${esc(last.text)}</p>` : '') +
      (shown.length ? `<ul class="els">${shown.map((e) => `<li>${esc([e.n, e.c].filter(Boolean).join(' · '))} <span class="mono">${esc(e.g)}</span></li>`).join('')}</ul>${i.elements.length > shown.length ? `<p class="muted">${esc(j('and {{n}} more', { n: i.elements.length - shown.length }))}</p>` : ''}` : '') +
      `</div>${view ? `<img src="${esc(pictures[view.guid])}" alt="">` : ''}</section>`
  }
  // theme-allow-color: a printed report is always on white paper
  const style = '<style>h2{font-size:15px;margin:24px 0 4px;break-after:avoid}h3{font-size:13.5px;margin:0}p{margin:3px 0}.issue{display:flex;gap:18px;justify-content:space-between;border-top:1px solid #ddd;padding:12px 0;break-inside:avoid}.what{min-width:0;flex:1}.issue img{width:240px;height:150px;object-fit:cover;border:1px solid #ddd;border-radius:6px;flex:none}.text{white-space:pre-wrap;overflow-wrap:anywhere}.els{margin:6px 0 0;padding:0;list-style:none;font-size:12px}.mono{font-family:ui-monospace,monospace;font-size:10.5px;color:#777;overflow-wrap:anywhere}@media(max-width:560px){.issue{flex-direction:column}}</style>'
  const sub = [scope, dayText(today), `${tt('Issues')}: ${issues.length}`, late ? j('Overdue issues: {{n}}', { n: late }) : ''].filter(Boolean).join(' · ')
  return PAGE(`${tt('Issues')} ${today}`, style + header(brand, tt('Issues'), sub) + order.map(([who, list]) => `<h2>${esc(who || tt('Unassigned'))} <span class="muted">${list.length}</span></h2>${list.map(one).join('')}`).join(''))
    .replace('<html>', `<html lang="${esc(lang)}">`)
}
