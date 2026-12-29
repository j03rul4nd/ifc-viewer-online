// The Health Score of the versions of one discipline. The last one is said over
// the line, as it always was; a press says which version it is, and which
// problems came and went since the one before.

import { useMemo } from 'react'
import { answer, movedAt } from '../../../lib/workspace/figures/answer'
import { ask } from '../../../lib/workspace/figures/ask'
import { streamId } from '../../../lib/workspace/figures/from/of'
import { versionFacts } from '../../../lib/workspace/figures/from/versions'
import { official } from '../../../lib/workspace/projects/lines'
import { previous, type Project } from '../../../lib/workspace/projects/model'
import { today } from '../../../lib/workspace/work/work-all'
import { longDay } from '../dates'
import { scoreColor } from '../ui'
import { useJ } from '../sections/projects/strings'
import Figure from './Figure'
import type { RowOf } from './From'
import { useKept } from './kept'
import { useNames } from './name'
import { itemsOf, useRounds } from './rounds'
import { useRows } from './rows'
import { useFig } from './strings'
import { sayOf } from './words'

const NOTHING = new Map<string, never>(), same = (s: string): string => s
export default function Scores({ project, stream, name, onOpen }: { project: Project; stream: string; name: string; onOpen: (id: string) => void }) {
  const f = useFig(), j = useJ(), one = useMemo(() => [project], [project]), names = useNames({ projects: one }), q = useMemo(() => ask('versions', 'score', 'version', { where: { stream: [streamId(project.id, stream)] } }), [project.id, stream])
  const set = useMemo(() => versionFacts('score', one), [one]), a = useMemo(() => answer(q, set, { today: today() }), [q, set]), say = useMemo(() => sayOf(a, f, names), [a, f, names])
  const [held, hold] = useKept(`score.${stream}`, a), by = useMemo(() => new Map(official(project).map((d) => [d.id, d])), [project])
  // Only the two that are compared are read.
  const two = held && held.i > 0 ? [a.steps[held.i - 1].key, a.steps[held.i].key].join('|') : '', rounds = useRounds(two), items = useMemo(() => itemsOf(rounds), [rounds])
  const all = useMemo(() => ({ by: NOTHING, projects: one, name: same }), [one]), version = useRows({ of: 'versions', what: 'score', all }), problem = useRows({ of: 'versions', what: 'problems', all, items })
  const row: RowOf = (x) => (x.key === x.version ? { ...version(x), open: () => onOpen(x.key) } : problem(x))
  const moved = useMemo(() => { if (!held || !two || !two.split('|').every((id) => rounds.get(id))) return null; const p = versionFacts('problems', one, rounds), b = answer({ ...q, what: 'problems' }, p, { today: today() }); return b.series.length ? movedAt(b, b.series[0], held.i, p) : null }, [held, two, rounds, one, q])
  const d = by.get(a.steps[a.steps.length - 1]?.key ?? ''), before = d && previous(project, d.id), change = d && before && before.checkKey === d.checkKey ? d.score - before.score : null
  if (!d) return null
  return (
    <div data-testid="scores">
      <p className="flex flex-wrap items-baseline gap-x-2 text-[13px]" data-testid="score-said">
        {name && <span className="text-[var(--text-dim)]">{name}</span>}
        <span className="font-medium">{d.label}</span>
        <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold tabular-nums"><span aria-hidden className="w-2 h-2 rounded-full" style={{ background: scoreColor(d.score) }} />{d.score}</span>
        {change !== null && before && <span className="tabular-nums text-[var(--text-dim)]">{change > 0 ? '+' : change < 0 ? '−' : ''}{Math.abs(change)} {j('since {{label}}', { label: before.label })}</span>}
        <span className="min-w-0 basis-full text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{d.fileName} · {longDay(d.at)}</span>
      </p>
      <div className="mt-3"><Figure a={a} say={say} row={row} set={set} from={2} height={128} name={[say.title, name].filter(Boolean).join(' · ')} held={held} onHold={hold} moved={() => moved} movedOf={f.t('Which problems changed')} lit={(i) => scoreColor(a.series[0].values[i] ?? 0)} more={(i) => by.get(a.steps[i].key)?.fileName ?? ''} /></div>
    </div>
  )
}
