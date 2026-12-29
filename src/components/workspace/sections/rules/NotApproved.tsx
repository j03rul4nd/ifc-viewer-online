// On a project that checks against a version of the company's rules that nobody
// has approved there: it is said to whoever opens it, with the one that it can
// use. It happens with an approval that the company did not take.

import { changeProjects } from '../../../../lib/workspace/projects/store'
import { updateProject, type Project } from '../../../../lib/workspace/projects/model'
import { ruleSetCheck, unapproved } from '../../../../lib/workspace/rules/store'
import { useCompanyRules } from '../../../../lib/workspace/rules/company'
import { useMay } from '../../together/may'
import { Banner, Quiet } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { useR } from './rules-i18n'
import { useSigners } from './Whose'

export default function NotApproved({ project }: { project: Project }) {
  const r = useR(), { change } = useMay(project.id), signers = useSigners(), x = unapproved(project.check, useCompanyRules(true)), good = x?.good ?? null
  if (!x) return null
  const use = (): void => { void ruleSetCheck(x.set).then((check) => { if (check) changeProjects((l) => updateProject(l, project.id, { check })) }) }
  return (
    <div data-testid="rules-not-approved" className="mb-4">
      <Banner tone="warn" title={r('This project checks against v{{n}} of “{{name}}”, and nobody in your company has approved it.', { n: x.version, name: x.set.name })}
        action={good !== null && change ? <Quiet onClick={use}>{r('Use v{{n}}, the approved one', { n: good })}</Quiet> : <Quiet onClick={() => openWorkspace(`rules/library?set=${encodeURIComponent(x.set.id)}`)}>{r('Open the rules')}</Quiet>}>
        {good === null ? signers.said ? r('{{who}} can approve it.', { who: signers.said }) : r('Whoever manages your company can approve it.') : r('Its results may ask for something that your company has not agreed.')}
      </Banner>
    </div>
  )
}
