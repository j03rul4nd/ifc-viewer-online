// "The team does not agree; help me decide in five minutes": the current version
// and its options side by side, with the same rows, what each person thinks, and
// the decision at the end. Nothing here says which one is better.

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Head, Quiet, Skeleton } from '../../../ui'
import { page } from '../../../page'
import { wsLocale } from '../../../i18n'
import CopyLink from '../../../links/CopyLink'
import { useLog } from '../../../../../lib/workspace/decide/log'
import { contextFor } from '../../../../../lib/workspace/decide/open'
import { isOption, officialOf, openOptions } from '../../../../../lib/workspace/projects/lines'
import { latestIn, streamOf, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import { usePlaces } from '../../../../../lib/evidence/rows'
import type { Then as Now } from '../../../../../lib/workspace/round/choose'
import { opinionsOf } from '../../../../../lib/workspace/round/opinions'
import { acceptedIn, type AcceptedLine } from '../../../../../lib/workspace/round-send/accepted'
import { and } from '../../../../../lib/workspace/round-send/strings'
import type { Round } from '../../../../../lib/workspace/round/types'
import { openWorkspace, replaceWorkspace } from '../../MyChecklist'
import { many, useR } from '../strings'
import { roundPath } from '../view'
import { chainText } from '../words'
import { clashes } from '../clash/session'
import { askText } from './ask-text'
import { Link, ring } from './Cell'
import type { Seen as Crossed } from './ClashCell'
import Column, { type List } from './Column'
import { figuresOf, inAll, markedOf } from './facts'
import { laneOf, lanesOf } from './lanes'
import Opinions, { type Solution } from './Opinions'
import { optionsFromPath, optionsPath } from './path'
import { useO } from './strings'
import LeftIssues from './LeftIssues'
import Then from './Then'
import { useAgainst } from './useAgainst'
import { useHere } from './useHere'
import { endText, letterText, nameText } from './words'

const ChooseDialog = page(() => import('./ChooseDialog'), true)
const KeepDialog = page(() => import('./KeepDialog'), true)
const DescribeDialog = page(() => import('./KeepDialog').then((m) => ({ default: m.DescribeDialog })), true)
const See = page(() => import('./See'))
/** So many options at once beside the current one: more are not read, they are looked at. */
const MOST = 3
const LISTS: readonly List[] = ['only', 'both', 'without', 'unknown', 'pieces', 'amounts']

/** Which list is open, by the address. */
interface Seen { of: string; list: List; inside: boolean }
function useSeen(): Seen | null {
  const read = (): Seen | null => { const q = new URLSearchParams(location.search), list = LISTS.find((l) => l === q.get('list')), of = q.get('of'); return list && of ? { of, list, inside: q.get('in') === '3d' } : null }
  const [seen, set] = useState(read)
  useEffect(() => { const on = (): void => set(read()); addEventListener('popstate', on); return () => removeEventListener('popstate', on) }, [])
  return seen
}
/** What the current line accepted and the option has too. It is told, and it is not a decision about the option. */
function useAccepted(p: Project, rounds: ReadonlyArray<readonly [Delivery, Round | null]>, stream: string): ReadonlyMap<string, (AcceptedLine & { label: string })[]> {
  const log = useLog(p.id), [all, set] = useState<ReadonlyMap<string, (AcceptedLine & { label: string })[]>>(new Map()), key = rounds.map(([d, r]) => `${d.id}${r?.at ?? ''}`).join()
  useEffect(() => {
    if (log === 'loading' || !log.ok) return
    let on = true; const mine = log.lines.filter((x) => x.what === 'undo' || x.stream === stream)
    void Promise.all(rounds.flatMap(([d, r]) => (r ? [(async () => [d.id, acceptedIn({ round: { ...r, items: r.items.filter((i) => i.state === 'same') }, run: null, log: mine, ctx: await contextFor(p, d, r, null) }).map((x) => ({ ...x, label: mine.find((l) => l.at === x.at && l.by === x.by)?.label ?? '' }))] as const)()] : []))).then((l) => { if (on) set(new Map(l)) }).catch(() => undefined)
    return () => { on = false }
  }, [log, key, p, stream]) // eslint-disable-line react-hooks/exhaustive-deps
  return all
}

export default function OptionsPage({ project: p }: { project: Project }) {
  const o = useO(), r = useR(), asked = optionsFromPath(location.pathname), by = asked?.of ? p.deliveries.find((d) => d.id === asked.of) : undefined, stream = by ? officialOf(streamOf(by)) : officialOf(asked?.stream ?? '')
  // A link says one of its versions: from here on the address is the one of the page.
  useEffect(() => { if (by) replaceWorkspace(optionsPath(p.id, stream)) }, [by?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const open = openOptions(p, stream), current = latestIn(p, stream), [picked, setPicked] = useState<readonly string[]>([]), kept = picked.filter((s) => open.includes(s)), shown = open.length <= MOST ? open : open.filter((s) => (kept.length ? kept : open.slice(-MOST)).includes(s))
  const lanes = shown.map((s) => laneOf(p, s)), versions = lanes.map((l) => l.last!), { of, again } = useAgainst(p, stream, versions), gots = versions.map((d) => of(d.id)), rounds = gots.map((g) => (g.is === 'done' ? g.round : null))
  const here = useHere([...(current ? [current] : []), ...versions]) ?? [], accepted = useAccepted(p, versions.map((d, i) => [d, rounds[i]] as const), stream), seen = useSeen(), [doing, setDoing] = useState<{ what: 'choose' | 'keep' | 'describe'; stream: string } | null>(null)
  const trade = chainText(r, p, { stream }), title = trade ? o('{{discipline}}: which one do we keep?', { discipline: trade }) : o('Which one do we keep?'), path = optionsPath(p.id, stream), lang = wsLocale()
  const common = useMemo(() => (rounds.length && rounds.every((x): x is Round => !!x) ? inAll(rounds as Round[]) : null), [rounds.map((x) => x?.at).join()]) // eslint-disable-line react-hooks/exhaustive-deps
  // Once for all of them: each one that ended would change the place from where all are seen.
  const done = rounds.map((x, i) => `${versions[i].id}${x?.at ?? ''}`).join(), marks = useMemo(() => (gots.some((g) => g.is === 'working') ? undefined : markedOf(versions.map((d, i) => [d, rounds[i]]))), [done, gots.some((g) => g.is === 'working')]) // eslint-disable-line react-hooks/exhaustive-deps
  const [crossed, setCrossed] = useState<ReadonlyMap<string, Crossed>>(new Map()), onSeen = useCallback((id: string, c: Crossed) => setCrossed((m) => new Map(m).set(id, c)), []), places = usePlaces(p.id)
  /** What whoever decides has in front: it stays with the decision. */
  const now = (): Now => ({ figures: figuresOf(current, versions.map((d, i) => ({ d, round: rounds[i] })), p.prices, new Map([...crossed].flatMap(([id, c]) => (c.n === undefined ? [] : [[id, { n: c.n, least: c.least, loose: c.loose }] as const])))), opinions: places === 'loading' ? [] : opinionsOf(p, stream, places.rows).map(({ who, by, label, why, at, pick }) => ({ who, ...(by ? { by } : {}), label, why, at, pick })) })
  const commonText = common ? many(o('{{n}} problem is in all of them: choosing does not change it./{{n}} problems are in all of them: choosing does not change them.'), common, lang) : ''
  const back = <button type="button" onClick={() => openWorkspace(`projects/${p.id}`)} className={`inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] mb-2 max-w-full text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] ${ring}`}><ChevronLeft aria-hidden size={15} className="shrink-0" /><span className="truncate">{p.name}</span></button>

  const at = seen ? lanes.findIndex((l) => l.tag === seen.of) : -1, list = at >= 0 ? rounds[at] : null
  if (seen && at >= 0 && current) return list ? <Suspense fallback={<Skeleton rows={4} />}><See key={`${seen.of}${seen.list}`} project={p} d={versions[at]} current={current} name={letterText(r, lanes[at])} list={seen.list} inside={seen.inside} round={list} onBack={() => openWorkspace(path)} /></Suspense> : <div>{back}<Skeleton rows={4} /></div>

  // They stay open when somebody decides in another tab: it is said in them, and not that they go without a word.
  const windows = <Suspense fallback={null}>
    {doing?.what === 'choose' && <ChooseDialog project={p} stream={doing.stream} then={now} onClose={() => setDoing(null)} />}
    {doing?.what === 'keep' && <KeepDialog project={p} stream={stream} streams={shown} then={now} onClose={() => setDoing(null)} />}
    {doing?.what === 'describe' && <DescribeDialog project={p} stream={doing.stream} onClose={() => setDoing(null)} />}
  </Suspense>
  if (!open.length) {
    const ended = lanesOf(p, stream).filter((l) => l.line?.end).sort((a, b) => b.line!.end!.at.localeCompare(a.line!.end!.at))
    return <div data-testid="options-page">{back}<Head title={o('Nothing is waiting for a decision here')} sub={trade || undefined} help="options" />
      {current && <p className="text-[14px]">{o('The current version is {{label}}.', { label: current.label })}</p>}
      <LeftIssues project={p} stream={stream} />
      {ended.length > 0 && <ul className="mt-3 space-y-3 max-w-[70ch] text-[14px]">{ended.map((l) => <li key={l.stream} className="[overflow-wrap:anywhere]"><p className="font-medium">{nameText(r, p, l.stream)}{l.as && ` · ${o('it is {{label}}', { label: l.as.label })}`}</p><p className="text-[var(--text-dim)]">{endText(o, l, p, r)}</p><Then end={l.line?.end} project={p} /></li>)}</ul>}
      <div className="mt-5 flex flex-wrap gap-2">{current && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(roundPath(p.id, current.id))}>{o('Open {{label}}', { label: current.label })}</Quiet>}<Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(`projects/${p.id}`)}>{o('Go to the project')}</Quiet></div>
      {windows}
    </div>
  }

  const solutions: Solution[] = [...(current ? [{ pick: '', d: current, name: current.label }] : []), ...lanes.map((l) => ({ pick: l.stream, d: l.last!, name: letterText(r, l) }))], names = solutions.map((s) => s.name), unlooked = solutions.filter((s) => crossed.get(s.d.id)?.need)
  const four = solutions.length > 3, grid = four ? 'xl:grid xl:gap-x-6' : 'lg:grid lg:gap-x-8', place = four ? 'max-xl:mb-10 max-xl:[&_[data-level]]:hidden xl:grid xl:[grid-template-rows:subgrid] xl:[grid-row:span_9]' : 'max-lg:mb-10 max-lg:[&_[data-level]]:hidden lg:grid lg:[grid-template-rows:subgrid] lg:[grid-row:span_9]'
  const column = (d: Delivery, i: number) => <Column key={d.id} project={p} d={d} all={here} marks={marks} className={place} lane={i < 0 ? null : lanes[i]} current={current} got={i < 0 ? null : gots[i]} priced={gots.find((g) => g.is === 'done') ?? null} accepted={accepted.get(d.id) ?? []} again={again} onSeen={onSeen} cut={rounds.some((x) => x?.cut)} common={common}
    onList={(l, inside) => openWorkspace(`${path}?of=${lanes[i].tag}&list=${l}${inside ? '&in=3d' : ''}`)} onDecide={() => setDoing(i < 0 ? { what: 'keep', stream } : { what: 'choose', stream: lanes[i].stream })} onDescribe={() => setDoing({ what: 'describe', stream: lanes[i].stream })} />
  return (
    <div data-testid="options-page">
      {back}
      <Head icon title={title} help="options" sub={common ? <>{commonText} <Link onClick={() => openWorkspace(`${path}?of=${lanes[0].tag}&list=both`)}>{o('See them')}</Link></> : undefined}
        action={<CopyLink of={{ kind: 'options', project: p.id, id: versions[versions.length - 1].id }} name={`${title} ${and(names, lang)}`} />} />
      <LeftIssues project={p} stream={stream} />
      {!current && <p className="mb-4 text-[14px]">{o('There is no current version yet: there is nothing to compare the options with.')}</p>}
      {open.length > MOST && <fieldset className="mb-5"><legend className="mb-1 text-[13px] text-[var(--text-dim)]">{o('Up to three options at once')}</legend><div className="flex flex-wrap gap-2">{open.map((s) => <label key={s} className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[34px] px-3 rounded-[8px] border border-[var(--border)] text-[13.5px] cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus-ring)]"><input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={shown.includes(s)} onChange={() => setPicked(shown.includes(s) ? (shown.length > 1 ? shown.filter((x) => x !== s) : shown) : [...shown, s].slice(-MOST))} />{nameText(r, p, s)}</label>)}</div></fieldset>}
      {unlooked.length > 1 && <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="look-all"><p className="text-[14px]">{o('The clashes of {{list}} are not known yet.', { list: and(unlooked.map((s) => s.name), lang) })}</p><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => unlooked.forEach((s) => clashes.start(p, s.d.id))}>{o('Look for all of them')}</Quiet></div>}
      <div className={grid} style={{ gridTemplateColumns: `repeat(${solutions.length}, minmax(0, 1fr))` }}>
        {current && column(current, -1)}
        {versions.map((d, i) => column(d, i))}
      </div>
      <Opinions project={p} stream={stream} all={solutions} title={o('Which one do we keep: {{list}}?', { list: names.join(' / ') })}
        tell={() => askText(o, { solutions: solutions.map((s) => ({ name: s.pick ? nameText(r, p, s.pick) : `${s.name} (${o('Current version').toLocaleLowerCase(lang)})`, short: s.name, tries: !s.pick || !!laneOf(p, s.pick).line?.name, figures: now().figures?.find((f) => f.of === s.d.id), touch: s.pick ? crossed.get(s.d.id)?.touch : undefined })), base: current?.label ?? '', common, commonText }, lang)} />
      {windows}
    </div>
  )
}
