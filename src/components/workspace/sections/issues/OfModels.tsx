// Of which models an issue is, by the pieces that it names; and one that is in
// two, asked. docs/SEVERAL_AT_ONCE.md, B.

import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react'
import { nowOf, ofModels, type OfModels } from '../../../../lib/workspace/bcf/pieces'
import type { Element, Issue } from '../../../../lib/workspace/issues/model'
import { changeIssue } from '../../../../lib/workspace/issues/store'
import type { Project } from '../../../../lib/workspace/projects/model'
import { useProjectModels } from '../../groups/useProjectModels'
import { inputClass } from '../../ui'
import { thingOfIssue } from '../../../../lib/workspace/what/of-issue'
import What from '../../what/What'
import { useNames } from '../../what/names'
import { useB } from './bcf-strings'
import { listed } from './Went'

const FEW = 4
/** Null while it is read, and when there is nothing to tell: with one model it is of that one. */
export function useOfModels(i: Issue, project: Project | undefined): OfModels | null {
  const several = !!project && new Set(project.deliveries.map((d) => d.stream ?? '')).size > 1 && (i.elements.length > 0 || !!i.models?.length), key = several ? project!.deliveries.map((d) => d.id).join() : '', [has, setHas] = useState<{ of: string; map: Awaited<ReturnType<typeof nowOf>> } | null>(null)
  useEffect(() => { if (!key) return; let on = true; void nowOf(project!).then((map) => { if (on) setHas({ of: key, map }) }); return () => { on = false } }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => (key && has?.of === key ? ofModels(i, has.map) : null), [i, has, key])
}

export default function OfModelsLines({ issue: i, project, otherwise = null }: { issue: Issue; project: Project; /** When there is nothing to tell of models. */ otherwise?: ReactNode }) {
  const w = useB(), { b, many } = w, x = useOfModels(i, project), models = useProjectModels(project), { elementName } = useNames(), name = (s: string): string => models.find((m) => m.stream === s)?.name ?? s
  if (!x || (!x.by.length && !x.twice.length && !x.away.length)) return <>{otherwise}</>
  const pieces = (l: readonly Element[]): string => (l.length > FEW ? many('{{n}} element/{{n}} elements', l.length) : listed(l.map((e) => (e.n || e.c ? elementName({ g: e.g, n: e.n ?? '', c: e.c ?? '' }) : e.g)), w.lang)), say = (l: readonly Element[], stream: string): void => void changeIssue(i.guid, (y) => { const g = new Set(l.map((e) => e.g)); return { ...y, elements: y.elements.map((e) => (g.has(e.g) ? { ...e, m: stream } : e)) } })
  const cards = (l: readonly Element[]): ReactNode => (l.length > FEW || l.some((e) => !e.n && !e.c) ? pieces(l) : l.map((e, k) => <Fragment key={e.g}>{k > 0 && ', '}<What of={thingOfIssue(project, i, e)}>{elementName({ g: e.g, n: e.n ?? '', c: e.c ?? '' })}</What></Fragment>))
  return (
    <div data-testid="of-models" className="flex flex-col gap-1 text-[13px]">
      {x.by.map((m) => <p key={m.stream} data-stream={m.stream} className="[overflow-wrap:anywhere]"><span className="font-medium">{name(m.stream)}</span>{m.pieces.length > 0 && <span className="text-[var(--text-dim)]"> · {cards(m.pieces)}</span>}</p>)}
      {x.twice.map((t) => <label key={t.streams.join('|')} data-testid="of-twice" className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="min-w-0 [overflow-wrap:anywhere]">{many('{{pieces}} is in {{models}}. Of which one is it?/{{pieces}} are in {{models}}. Of which one are they?', t.pieces.length, { pieces: pieces(t.pieces), models: listed(t.streams.map(name), w.lang) })}</span>
        <select className={`${inputClass} !w-auto max-w-full`} value="" onChange={(e) => { const k = Number(e.target.value); if (e.target.value) say(t.pieces, t.streams[k]) }}><option value="">{b('Not said')}</option>{t.streams.map((s, k) => <option key={s} value={k}>{name(s)}</option>)}</select></label>)}
      {/* When none is there, the warning of the issue says it. */}
      {x.away.length > 0 && x.sure && (x.by.length > 0 || x.twice.length > 0) && <p className="text-[var(--text-dim)] [overflow-wrap:anywhere]">{many('{{pieces}} is in none of the models as they are now./{{pieces}} are in none of the models as they are now.', x.away.length, { pieces: pieces(x.away) })}</p>}
    </div>
  )
}
