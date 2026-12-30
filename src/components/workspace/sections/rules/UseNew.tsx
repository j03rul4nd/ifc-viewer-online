// Approved is not in use: a project goes on with the version that it has until
// somebody says so. It is one press for each one, on the page of the rules, and
// can be taken back.

import { useState } from 'react'
import { mayChange } from '../../../../lib/workspace/live/together'
import { updateProject, type Project, type ProjectCheck } from '../../../../lib/workspace/projects/model'
import { changeProjects } from '../../../../lib/workspace/projects/store'
import { newerRules, ruleSetCheck } from '../../../../lib/workspace/rules/store'
import { Quiet } from '../../ui'
import type { RuleSet } from './rules-lib'

type R = (s: string, v?: Record<string, unknown>) => string
export default function UseNew({ s, projects, onUsed, r }: { /** As it can be used: approved, and in a company by its server. */ s: RuleSet; projects: readonly Project[]; onUsed: (id: string) => void; r: R }) {
  const [did, setDid] = useState<Array<{ id: string; name: string; n: number; was: ProjectCheck }>>([]), [bad, setBad] = useState(false)
  const old = projects.flatMap((p) => { const x = !p.example && !p.archived && mayChange(p.id) ? newerRules(p.check, [s]) : null; return x ? [{ p, x }] : [] })
  const use = async (p: Project, n: number): Promise<void> => { const check = await ruleSetCheck(s), ok = !!check && changeProjects((l) => updateProject(l, p.id, { check })); setBad(!ok); if (ok) { setDid((l) => [...l, { id: p.id, name: p.name, n, was: p.check }]); onUsed(p.id) } }
  if (!old.length && !did.length) return null
  return (
    <div data-testid="use-new" className="mb-4 space-y-2 text-[13px]">
      {did.map((x) => <p key={x.id} role="status" className="flex flex-wrap items-center gap-3"><span className="[overflow-wrap:anywhere]">{r('{{name}} checks against v{{n}} now.', { name: x.name, n: x.n })}</span><Quiet onClick={() => { if (changeProjects((l) => updateProject(l, x.id, { check: x.was }))) setDid((l) => l.filter((y) => y !== x)) }}>{r('Undo')}</Quiet></p>)}
      {old.length > 0 && <><p>{r('These projects are still on an older version:')}</p><div className="flex flex-wrap gap-2">{old.map(({ p, x }) => <Quiet key={p.id} className="!h-auto min-h-[44px] sm:min-h-[34px] max-w-full !whitespace-normal text-left" onClick={() => void use(p, x.version)}>{r('Use it in {{name}}', { name: `${p.name} (v${x.from})` })}</Quiet>)}</div></>}
      {bad && <p role="alert" className="text-[var(--danger)]">{r('Not saved: this browser has no storage left.')}</p>}
    </div>
  )
}
