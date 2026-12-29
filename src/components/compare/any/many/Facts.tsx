// What each version has, side by side: how much, what the check found, what it
// goes into, what is open on it. Facts, and none of them says which one is better.

import { useEffect, useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { amountsOf, type Amount, type Column, type PartMany } from '../../../../lib/compare/any/many-run'
import { isOpen, type Issue } from '../../../../lib/workspace/issues/model'
import { useIssues } from '../../../../lib/workspace/issues/store'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { loadClashRun } from '../../../../lib/workspace/round-clash/store'
import type { ClashRun } from '../../../../lib/workspace/round-clash/types'
import { isPiece } from '../../../../lib/workspace/round/parts'
import { openWorkspace } from '../../../workspace/sections/MyChecklist'
import { clashesOf, problemsAlone } from '../../../workspace/sections/round/options/facts'
import { roundPath } from '../../../workspace/sections/round/view'
import { Pop } from '../../../workspace/Pop'
import type { useRevisionText } from '../../useRevisionText'
import { listOf } from './look'
import { useM } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
/** The versions of a column that are of the project. */
export const deliveriesOf = (p: Project | undefined, c: Column): Delivery[] => Object.values(c.of).flatMap((v) => (v?.of ? p?.deliveries.find((d) => d.id === v.of!.deliveryId) ?? [] : []))
/** Opened on this version, and not closed. */
export const openedOn = (issues: readonly Issue[], ids: ReadonlySet<string>): Issue[] => issues.filter((i) => isOpen(i) && ((i.origin && ids.has(i.origin.deliveryId)) || (i.clash?.versions && Object.values(i.clash.versions).some((x) => ids.has(x)))))

function useRuns(ids: string): ReadonlyMap<string, ClashRun | null> {
  const [runs, set] = useState<ReadonlyMap<string, ClashRun | null>>(new Map())
  useEffect(() => {
    let on = true
    void (async () => { for (const id of ids.split(',').filter(Boolean)) { const r = await loadClashRun(id).catch(() => null); if (!on) return; set((m) => new Map(m).set(id, r)) } })()
    return () => { on = false }
  }, [ids])
  return runs
}

export default function Facts({ cols, parts, project, text, wide }: { cols: readonly Column[]; parts: readonly PartMany[]; project?: Project; text: ReturnType<typeof useRevisionText>; wide: boolean }) {
  const m = useM(), { t, lang } = m, n = cols.length, [kinds, setKinds] = useState(false), issues = useIssues() ?? [], num = text.num
  const amounts = useMemo(() => cols.map((_, c) => {
    const sum = new Map<string, Amount>(); let of = 0
    for (const p of parts) {
      const at = p.cols.indexOf(c); if (at < 0) continue
      of++
      for (const [k, a] of amountsOf(p.models[at], isPiece)) { const had = sum.get(k) ?? { n: 0, m3: 0, blind: 0 }; sum.set(k, { n: had.n + a.n, m3: had.m3 + a.m3, blind: had.blind + a.blind }) }
    }
    return of ? sum : null
  }), [cols, parts])
  const total = (c: number, k: keyof Amount): number | null => (amounts[c] ? [...amounts[c]!.values()].reduce((s, a) => s + a[k], 0) : null)
  const list = [...new Set(amounts.flatMap((a) => [...(a?.keys() ?? [])]))].sort((a, b) => Math.max(...amounts.map((x) => x?.get(b)?.n ?? 0)) - Math.max(...amounts.map((x) => x?.get(a)?.n ?? 0)))
  const its = cols.map((c) => deliveriesOf(project, c)), runs = useRuns([...new Set(its.flat().map((d) => d.id))].join()), keys = new Set(its.flat().map((d) => d.checkKey)), known = its.some((l) => l.length)
  const grid = wide ? { gridTemplateColumns: `minmax(240px, 1.1fr) repeat(${n}, minmax(0, 1fr))` } : { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }
  const row = (id: string, name: React.ReactNode, cell: (c: number) => React.ReactNode, small = false): React.ReactNode => (
    <div key={id} data-fact={id} role="row" className={`grid gap-x-[3px] gap-y-1 px-4 py-2.5 border-t border-[var(--hair)] ${small ? 'text-[12px]' : 'text-[13px]'}`} style={grid}>
      <div role="rowheader" className={`min-w-0 pr-3 ${wide ? '' : 'col-span-full'} ${small ? 'pl-[22px] text-[var(--text-dim)]' : 'font-medium'}`}>{name}</div>
      {cols.map((_, c) => <div role="cell" key={c} className="min-w-0 pr-3 tabular-nums [overflow-wrap:anywhere]">{cell(c)}</div>)}
    </div>
  )
  const dim = (x: React.ReactNode): React.ReactNode => <span className="text-[12px] text-[var(--text-dim)]">{x}</span>
  /** Only a number that is not the one before it is written strong: what is the same does not call. */
  const figure = (v: number | null, before: number | null, digits = 0): React.ReactNode => (v === null ? dim(t('not known')) : <span className={before !== null && before !== v ? 'font-semibold' : ''}>{num(v, digits)}</span>)
  const clash = (c: number): React.ReactNode => {
    const l = its[c], ids = new Set(l.map((d) => d.id))
    if (!l.length) return dim(t('not known'))
    if (l.some((d) => !runs.has(d.id))) return dim('…')
    if (l.length > 1) {
      // Between just these: a search with other versions is of others.
      const r = l.map((d) => runs.get(d.id)).find((x) => x && x.sides.length === ids.size && x.sides.every((s) => ids.has(s.deliveryId)))
      return r ? <>{num(r.total)}{(r.notChecked.length > 0 || r.apart) && <> {dim(t('not all of it was looked at'))}</>}</> : dim(t('Nobody has looked for them'))
    }
    const r = runs.get(l[0].id); if (!r) return dim(t('Nobody has looked for them'))
    const x = clashesOf(r, l[0].id)
    if (x.verdict !== 'found' && x.verdict !== 'none') return dim(t('not known'))
    return <><button type="button" onClick={() => openWorkspace(`${roundPath(project!.id, l[0].id)}?view=clashes`)} className={`underline decoration-[var(--hair)] underline-offset-4 hover:decoration-current rounded-[6px] ${ring}`}>{x.cut ? t('at least {{n}}', { n: num(x.total) }) : num(x.total)}</button> {dim([x.withs.length ? t('with {{list}}', { list: listOf(lang, x.withs.map((s) => s.label)) }) : '', x.loose ? t('to be confirmed') : '', x.out.length ? t('not all of it was looked at') : ''].filter(Boolean).join(' · '))}</>
  }
  const open = (c: number): React.ReactNode => {
    const l = openedOn(issues, new Set(its[c].map((d) => d.id)))
    return !its[c].length ? dim(t('not known')) : !l.length ? '0' : <Pop label={t('Issues opened on it')} width={300} button={({ open: is, toggle, ref }) => <button ref={ref} type="button" aria-expanded={is} aria-haspopup="dialog" onClick={toggle} className={`underline decoration-[var(--hair)] underline-offset-4 hover:decoration-current rounded-[6px] ${ring}`}>{num(l.length)}</button>}>
      {(close) => <ul className="py-1.5 max-h-[320px] overflow-y-auto">{l.map((i) => <li key={i.guid}><button type="button" onClick={() => { close(); openWorkspace(`issues/${i.guid}`) }} className={`w-full text-left px-3 min-h-[44px] sm:min-h-[34px] py-1.5 text-[13px] hover:bg-[var(--point)] [overflow-wrap:anywhere] ${ring}`}>{i.title}</button></li>)}</ul>}
    </Pop>
  }
  return (
    <section data-testid="many-facts" aria-labelledby="many-facts-title">
      <h2 id="many-facts-title" className="px-4 pt-6 pb-2 text-[15px] font-semibold">{t('What each one has')}</h2>
      <div role="table" aria-labelledby="many-facts-title">
        {row('pieces', <button type="button" aria-expanded={kinds} onClick={() => setKinds((x) => !x)} className={`-my-1 min-h-[28px] inline-flex items-center gap-2 rounded-[6px] text-left ${ring}`}><ChevronRight aria-hidden size={14} className={`shrink-0 text-[var(--text-dim)] motion-safe:transition-transform ${kinds ? 'rotate-90' : ''}`} />{t('Pieces')}</button>, (c) => figure(total(c, 'n'), c ? total(c - 1, 'n') : null))}
        {kinds && list.map((k) => row(`k:${k}`, text.className(k), (c) => { const a = amounts[c]?.get(k), b = c ? amounts[c - 1]?.get(k) : undefined; return <>{figure(amounts[c] ? a?.n ?? 0 : null, c && amounts[c - 1] ? b?.n ?? 0 : null)}{a && a.m3 > 0 && <> {dim(`· ${num(a.m3, a.m3 < 10 ? 2 : 1)} m³`)}</>}</> }, true))}
        {row('volume', <span className="pl-[22px]">{t('Volume')}</span>, (c) => { const v = total(c, 'm3'), blind = total(c, 'blind') ?? 0; return v === null ? dim(t('not known')) : <>{figure(Math.round(v * 100) / 100, c ? Math.round((total(c - 1, 'm3') ?? 0) * 100) / 100 : null, 2)} m³{blind > 0 && <> {dim(t('not measured: {{n}}', { n: num(blind) }))}</>}</> })}
        {known && row('check', <span className="pl-[22px]">{t('Problems that the check found')}</span>, (c) => (!its[c].length ? dim(t('not known')) : <><button type="button" disabled={its[c].length > 1} onClick={() => openWorkspace(roundPath(project!.id, its[c][0].id))} className={`enabled:underline decoration-[var(--hair)] underline-offset-4 hover:decoration-current rounded-[6px] ${ring}`}>{num(its[c].reduce((s, d) => s + problemsAlone(d).n, 0))}</button>{keys.size > 1 && <> {dim(t('with its own rules'))}</>}</>))}
        {known && row('clashes', <span className="pl-[22px]">{t('Clashes')}</span>, clash)}
        {known && row('issues', <span className="pl-[22px]">{t('Issues opened on it, still open')}</span>, open)}
      </div>
      {known && keys.size > 1 && <p className="px-4 pt-2 text-[12px] text-[var(--text-dim)]">{t('They were not checked with the same rules: the number of problems of one is not to be compared with the one of another.')}</p>}
    </section>
  )
}
