// The project changed its rules, and the versions that count today were checked
// with other ones: here it is said, and they are checked in one press. What they
// said before is kept, and it comes back in another one.

import { useEffect } from 'react'
import { Banner, Quiet } from '../../ui'
import { wsLocale } from '../../i18n'
import { withRulesOfNow, type Project } from '../../../../lib/workspace/projects/model'
import { withOtherRules } from '../../../../lib/workspace/projects/lines'
import { checkName, rulesName } from '../projects/ProjectForm'
import { useJ } from '../projects/strings'
import { useAccess } from '../../roles'
import { useOwnProjects } from '../../../../lib/workspace/projects/store'
import { checkBack, checkingSeen, checkNow, useChecking, type NotChecked } from './again'
import { useRoundOn } from './on'
import { form, many, useR } from './strings'
import { chainText } from './words'

/** Where a set of rules has just been given to them. */
export function OtherRulesOf({ ids }: { ids: readonly string[] }) {
  const on = useRoundOn(), { can } = useAccess(), all = useOwnProjects()
  return !on || !can('version.upload') ? null : <>{all.filter((p) => ids.includes(p.id) && !p.archived).map((p) => <OtherRules key={p.id} project={p} named={ids.length > 1} />)}</>
}

export default function OtherRules({ project, named }: { project: Project; /** Outside its page and with others: which project it is. */ named?: boolean }) {
  const r = useR(), j = useJ(), lang = wsLocale(), now = useChecking(project.id), old = withOtherRules(project), rules = checkName(project.check, j)
  useEffect(() => () => checkingSeen(project.id), [project.id])
  const name = (id: string): string => { const d = project.deliveries.find((x) => x.id === id); return d ? [named && project.name, chainText(r, project, d), d.label].filter(Boolean).join(' ') : '' }
  const said = (b: { id: string; why: NotChecked }): string => { const label = name(b.id); return b.why === 'no-file' ? r('The file of {{label}} is not in this browser', { label }) : b.why === 'no-room' ? r('There is no room in this browser for the result of {{label}}', { label }) : r('{{label}} could not be checked', { label }) }
  const button = '!h-[44px] sm:!h-[36px] shrink-0'
  if (now?.left) return <Banner tone="info" title={now.back ? r('Going back to the result before…') : r('Checking with “{{rules}}”…', { rules })} />
  const done = (now?.done ?? []).filter((id) => project.deliveries.some((d) => d.id === id && withRulesOfNow(project, d) && d.was?.length)), bad = (now?.bad ?? []).filter((b) => old.some((d) => d.id === b.id))
  return <>
    {done.length > 0 && <Banner tone="ok" title={many(r('{{n}} version checked with “{{rules}}”/{{n}} versions checked with “{{rules}}”'), done.length, lang, { rules })} action={<Quiet className={button} onClick={() => checkBack(project.id, done)}>{r('Undo')}</Quiet>}>{r('The result they had is kept.')}</Banner>}
    {old.length > 0 && <Banner tone="warn" title={many(r('{{n}} version was checked with other rules, not with the ones of now/{{n}} versions were checked with other rules, not with the ones of now'), old.length, lang)}
      action={<Quiet className={button} onClick={() => checkNow(project.id, old.map((d) => d.id))}>{form(r('Check it with the rules of now/Check them with the rules of now'), old.length, lang)}</Quiet>}>
      {old.map((d) => { const was = rulesName(project, d, j); return was ? r('{{name}}, checked with “{{rules}}”', { name: name(d.id), rules: was }) : r('{{name}}, checked with other rules', { name: name(d.id) }) }).join('. ')}. {r('The project checks now with “{{rules}}”.', { rules })} {r('The result they had is kept.')}
      {bad.map((b) => <strong key={b.id} className="block font-medium text-[var(--text)]">{said(b)}.</strong>)}
      {now?.stuck && <strong className="block font-medium text-[var(--text)]">{r('The result before is no longer in this browser')}.</strong>}
    </Banner>}
  </>
}
