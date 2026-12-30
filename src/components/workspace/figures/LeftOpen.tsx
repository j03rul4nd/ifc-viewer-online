// The issues that each version of a discipline left open: a line whose every
// point is the list of those issues, and what came in and out since the one before.

import { useMemo } from 'react'
import { answer, thingsAt } from '../../../lib/workspace/figures/answer'
import { ask } from '../../../lib/workspace/figures/ask'
import { issueFacts } from '../../../lib/workspace/figures/from/issues'
import { streamId } from '../../../lib/workspace/figures/from/of'
import type { Issue } from '../../../lib/workspace/issues/model'
import type { Project } from '../../../lib/workspace/projects/model'
import { extrasOf } from '../../../lib/workspace/work/extra'
import { entriesOf, today } from '../../../lib/workspace/work/work-all'
import { personOf } from '../work/roster'
import { chainText } from '../sections/round/words'
import { useR } from '../sections/round/strings'
import Figure from './Figure'
import { useKept } from './kept'
import { useNames } from './name'
import { useRows } from './rows'
import { useSeeAll } from './see-all'
import { useFig } from './strings'
import { sayOf } from './words'

const NO_EXTRAS = extrasOf([]), called = (id: string): string => personOf(id).name
export default function LeftOpen({ project, stream, issues, name }: { project: Project; stream: string; issues: readonly Issue[]; name: string }) {
  const f = useFig(), r = useR(), one = useMemo(() => [project], [project]), names = useNames({ projects: one }), mine = useMemo(() => issues.filter((i) => i.projectId === project.id), [issues, project.id])
  const set = useMemo(() => issueFacts('open', mine, one, today()), [mine, one]), a = useMemo(() => answer(ask('issues', 'open', 'version', { where: { stream: [streamId(project.id, stream)] } }), set, { today: today() }), [set, project.id, stream]), say = useMemo(() => sayOf(a, f, names), [a, f, names])
  const by = useMemo(() => new Map(entriesOf({ issues: mine, work: [], projects: one, extras: NO_EXTRAS, me: '', model: (p, d) => chainText(r, p, d) }).map((e) => [e.key, e])), [mine, one, r]), row = useRows({ of: 'issues', what: 'open', all: useMemo(() => ({ by, projects: one, name: called }), [by, one]) })
  const [held, hold] = useKept(`left.${stream}`, a), all = useSeeAll(by)
  return <Figure a={a} say={say} row={row} set={set} height={128} name={[say.title, name].filter(Boolean).join(' · ')} held={held} onHold={hold} all={(s) => all('issues', thingsAt(a.series[s.s], s.i))} />
}
