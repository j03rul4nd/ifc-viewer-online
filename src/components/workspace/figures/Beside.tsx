// "Compare with…": the stretch before, another project, another discipline or
// another graph of the same thing. Only the ones that have something.

import { CAN, mend, textOf } from '../../../lib/workspace/figures/ask'
import { MOST_BESIDE, type Beside } from '../../../lib/workspace/figures/place'
import type { Ask, Dim, Subject } from '../../../lib/workspace/figures/types'
import { MenuItem, Pop } from '../Pop'
import { Quiet } from '../ui'
import { Head2, Said, useKinds } from './AskBar'
import type { Figures } from './facts'
import { needOf } from './sources'
import { useFig } from './strings'
import { titleOf } from './words'

const OTHERS: Array<[Subject, string[]]> = [['issues', ['open', 'opened', 'closed']], ['tasks', ['open', 'opened', 'closed']], ['hours', ['booked']], ['versions', ['came', 'score', 'problems']], ['clashes', ['open']], ['pieces', ['built', 'planned', 'volume']], ['photos', ['taken']], ['papers', ['came']]], MOST = 12
export default function CompareWith({ q, beside, x, onAdd }: { q: Ask; beside: readonly Beside[]; x: Figures; onAdd: (b: Beside) => void }) {
  const { t } = useFig(), f = x.f, kinds = useKinds(x); if (beside.length >= MOST_BESIDE) return null
  const have = new Set([textOf({ ...q, form: undefined }), ...beside.map((b) => (b === 'before' ? b : textOf({ ...b, span: q.span })))]), fresh = (a: Ask | null): a is Ask => !!a && a.by === q.by && !have.has(textOf({ ...a, span: q.span })) && (a.by === 'version' || !!needOf(a) || x.answerOf({ ...a, span: q.span }).all.into.some((l) => l.length > 0) || x.setOf(a).how === 'there')
  const plain: Ask = { ...q, split: undefined, form: undefined }, of = (dim: Dim) => kinds(q, dim).filter((k) => k.key && !q.where[dim]?.includes(k.key)).slice(0, MOST)
  // A line of versions is of one project and one discipline: another one is another line.
  const lines = q.by === 'version' ? kinds({ ...q, where: {} }, 'stream').filter((k) => k.key) : []
  return (
    <Pop label={t('Compare with')} width={320} align="end" button={({ toggle, ref, open }) => <span ref={ref as never} className="inline-flex"><Quiet className="!h-[44px] sm:!h-[34px]" aria-haspopup="dialog" aria-expanded={open} onClick={toggle}>{t('Compare with')}</Quiet></span>}>{(close) => {
      const item = (key: string, b: Beside | null, text: string, n?: string) => b && (b === 'before' || fresh(b)) ? [<MenuItem key={key} onClick={() => { close(); onAdd(b) }}><Said text={text} n={n} /></MenuItem>] : []
      const groups: Array<[string, JSX.Element[]]> = [
        [t('In time'), q.by !== 'version' && q.span !== 'all' && !have.has('before') ? item('before', 'before', t('The stretch before')) : []],
        [t('Another model'), lines.flatMap((k) => item(k.key, mend({ ...plain, where: { project: [k.key.split('/')[0]], stream: [k.key] } }), [x.all.projects.length > 1 && x.name('project', k.key.split('/')[0]), k.name].filter(Boolean).join(' · ')))],
        [t('Another project'), q.by === 'version' || q.by === 'project' ? [] : of('project').flatMap((k) => item(k.key, mend({ ...plain, where: { ...q.where, project: [k.key] } }), k.name, k.n))],
        [t('Another discipline'), q.by === 'version' || q.of !== 'issues' ? [] : of('discipline').flatMap((k) => item(k.key, mend({ ...plain, where: { ...q.where, discipline: [k.key] } }), k.name, k.n))],
        [t('Another graph'), OTHERS.flatMap(([s, l]) => l.filter((w) => CAN[s]![w].by.includes(q.by) && !(s === q.of && w === q.what) && x.has(s, w, q.where.project?.[0])).flatMap((w) => item(`${s}.${w}`, mend({ ...plain, of: s, what: w }), titleOf(f, `${s}.${w}`))))],
      ], some = groups.filter(([, l]) => l.length)
      return <div className="py-1.5">{some.length ? some.map(([name, l]) => <div key={name}><Head2>{name}</Head2>{l}</div>) : <p className="px-3 py-2 text-[13px] text-[var(--text-dim)]">{t('There is nothing to choose from.')}</p>}</div>
    }}</Pop>
  )
}
