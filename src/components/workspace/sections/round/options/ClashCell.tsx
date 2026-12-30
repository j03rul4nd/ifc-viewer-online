// The clashes of one solution with the current version of the other disciplines.
// Those of an option are looked for when somebody asks: nobody looked is not zero.

import { useEffect, useMemo } from 'react'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { sidesOf } from '../../../../../lib/workspace/round-clash/run'
import { and } from '../../../../../lib/workspace/round-send/strings'
import { wsLocale } from '../../../i18n'
import { openWorkspace } from '../../MyChecklist'
import { clashes, useClashRun } from '../clash/session'
import { asSide, staleOf } from '../clash/view'
import { useR } from '../strings'
import { roundPath } from '../view'
import { chainText } from '../words'
import { Cell, Count, Dim, Link } from './Cell'
import { clashesOf, touchOf } from './facts'
import { touchText } from './touch-words'
import { useO } from './strings'
import { isSiteOn } from '../../../../../lib/evidence/flag'
import { fitsPath } from '../../site/path'

/** What the page wants to know of a solution: if somebody still has to look, and how many there are. */
export interface Seen { need: boolean; n?: number; least?: boolean; /** It is not known if the models are in their place. */ loose?: boolean; /** What it changes for the others, in words, when somebody looked. */ touch?: string[] }
export default function ClashCell({ project: p, d, current, onSeen }: { project: Project; d: Delivery; /** Of an option: the version it is compared with. */ current?: Delivery; onSeen: (id: string, s: Seen) => void }) {
  const o = useO(), r = useR(), { run, job, jobId, signs, placed } = useClashRun(p, d.id), now = useMemo(() => sidesOf(p, d.id).map(asSide(p)), [p, d.id])
  const names = (l: readonly { stream: string; label: string }[]): string => and(l.map((s) => [chainText(r, p, s), s.label].filter(Boolean).join(' ')), wsLocale()), others = now.filter((s) => s.deliveryId !== d.id)
  const stale = run ? staleOf(run, now, signs) : [], old = placed || stale.length > 0, busy = !!job && job.state !== 'failed', good = !!run && !old && !busy, c = good ? clashesOf(run, d.id) : null
  const said = c && current && others.length ? touchOf(run!, d.id, current.id) : null, touching = said && touchText(o, said, wsLocale(), current!.label, (s) => chainText(r, p, s) || s.label)
  const seen = JSON.stringify({ need: others.length > 0 && !busy && run !== undefined && !good, ...(c && (c.verdict === 'found' || c.verdict === 'none') ? { n: c.total, ...(c.cut ? { least: true } : {}), ...(c.verdict === 'found' && c.loose ? { loose: true } : {}) } : {}), ...(said?.known && touching ? { touch: [...touching.watch, ...touching.lines] } : {}) } satisfies Seen)
  useEffect(() => onSeen(d.id, JSON.parse(seen) as Seen), [d.id, seen]) // eslint-disable-line react-hooks/exhaustive-deps
  const touch = (x: React.ReactNode) => <Cell id="touch" level={!current} label={o('What changes for the others')}>{x}</Cell>
  const look = (text: string) => <Link onClick={() => clashes.start(p, d.id)}>{text}</Link>
  /** `x`: the clashes. Under them, what the same search says of the pieces of the others. */
  const cell = (x: React.ReactNode, under?: React.ReactNode) => <><Cell id="clashes" label={o('Clashes with the other disciplines')}>{x}</Cell>{touch(!others.length ? <Dim>{o('There are no others.')}</Dim> : !current ? <Dim>{o('The options are compared with it.')}</Dim> : under ?? <p>{o('It is not known: it is seen when its clashes are looked for.')}</p>)}</>
  if (!others.length) return cell(<Dim>{o('This project has no other discipline to clash with.')}</Dim>)
  if (busy) return cell(<><p role="status" className="tabular-nums">{o('Looking for them…')}{job.pct > 0 ? ` ${Math.round(job.pct)} %` : ''}</p><Link onClick={() => clashes.stop(jobId)}>{o('Stop')}</Link></>, <Dim>…</Dim>)
  if (run === undefined) return cell(<Dim>…</Dim>, <Dim>…</Dim>)
  if (!run) return cell(<><p>{job ? o('They could not be looked for.') : o('Nobody has looked for them.')}</p>{look(job ? o('Try again') : o('Look for them against {{list}}', { list: names(others) }))}</>)
  if (!c) return cell(<><p>{stale.some((x) => x.why !== 'placed') ? o('They were looked for with other versions.') : o('They were looked for with a model in another place.')}</p>{look(o('Look again'))}</>)
  const open = (): void => openWorkspace(`${roundPath(p.id, d.id)}?view=clashes`), t = touching
  return cell(<>
    {c.verdict === 'found' ? <Count main n={c.total} text={c.cut ? o('at least') : ''} onOpen={open} />
      : <p>{c.verdict === 'none' ? o('None was found.') : c.unseen ? o('It is not known: its model could not be measured.') : c.verdict === 'apart' ? o('It is not known: the models do not meet in space.') : c.verdict === 'loose' ? o('It is not known: nobody has said if the models are well placed.') : o('It is not known: no model could be measured.')}</p>}
    {c.withs.length > 0 && !c.unseen && <Dim>{o('With {{list}}', { list: names(c.withs) })}</Dim>}
    {c.verdict === 'found' && c.loose && <Dim>{c.loose === 'out' ? o('To be confirmed: one of the models is out of its place.') : o('To be confirmed: nobody has said if the models are well placed.')}</Dim>}
    {isSiteOn() && (c.verdict === 'loose' || (c.verdict === 'found' && c.loose)) && <Link onClick={() => openWorkspace(fitsPath(p.id))}>{o('See how they fit')}</Link>}
    {c.out.length > 0 && <Dim>{o('Not looked at: {{list}}', { list: names(c.out) })}</Dim>}
  </>, t && <>{t.watch.map((x) => <p key={x} data-testid="rests" className="font-medium text-[var(--warn)]">{x}</p>)}{t.watch.length > 0 && isSiteOn() && <Link onClick={() => openWorkspace(`${roundPath(p.id, d.id)}?view=affected`)}>{o('See which')}</Link>}{t.lines.map((x) => <p key={x}>{x}</p>)}{t.notes.map((x) => <Dim key={x}>{x}</Dim>)}{t.again && look(o('Look again'))}</>)
}
