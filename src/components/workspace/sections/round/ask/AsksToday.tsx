// In Today: what somebody of the company asked this person for, with the button
// to drop it, and what this person asked for that has already come.

import { mayChange } from '../../../../../lib/workspace/live/together'
import { mayText, useMay } from '../../../together/may'
import { useG } from '../../../together/strings'
import { useEffect, useMemo, useRef, useState } from 'react'
import { usePaidLive, usePaidQuery } from '../../../../../hooks/usePaidQuery'
import { paidApi, type ApiTeam } from '../../../../../lib/cloud/paid-client'
import { ofDelivery } from '../../../../../lib/compare/any/version'
import { showCompared } from '../../../../../lib/compare/any/open'
import { ANY_PLACE, placesOf, usePlacesTurn } from '../../../../../lib/evidence/rows'
import { answerTo, asksIn, beforeOf, seen, withdraw, type Ask } from '../../../../../lib/workspace/ask/ask'
import { asksAway } from '../../../../../lib/workspace/ask/away'
import { comesFor } from '../../../../../lib/workspace/ask/watch'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { streamOf } from '../../../../../lib/workspace/projects/model'
import { againNow, bringNow, useSharing } from '../../../../../lib/workspace/share/live'
import { useA } from '../../../../compare/any/strings'
import { Primary, Quiet } from '../../../ui'
import { chainName } from '../../projects/chain-name'
import { useJ } from '../../projects/strings'
import { filesFrom, hasFiles } from '../drop'
import { session } from '../session'

const NONE: ApiTeam = { members: [], seats: { paid: 0, used: 0 } }, tall = '!h-[44px] sm:!h-[36px]'
type Row = { ask: Ask; name: string; project?: Project; answer: Delivery | null }

function useAsks(projects: readonly Project[]): Ask[] {
  const turn = usePlacesTurn(ANY_PLACE), { list } = useSharing(), [here, setHere] = useState<Ask[]>([]), [away, setAway] = useState<Ask[]>([])
  useEffect(() => { let on = true; void Promise.all(projects.map((p) => placesOf(p.id))).then((l) => { if (on) setHere(l.flatMap((x) => asksIn(x.rows))) }); return () => { on = false } }, [projects, turn])
  const far = useMemo(() => (list ?? []).filter((s) => !projects.some((p) => p.id === s.id)), [list, projects])
  useEffect(() => { let on = true; if (!far.length) { setAway([]); return } void asksAway(far).then((l) => { if (on) setAway(l) }); return () => { on = false } }, [far])
  return useMemo(() => [...here, ...away], [here, away])
}

interface Props { projects: readonly Project[]; /** How many of them wait for this person. Without it, only what this person waits for from others. */ onCount?: (n: number) => void }
export default function AsksToday({ projects, onCount }: Props) {
  const live = usePaidLive()
  return live ? <List projects={projects} onCount={onCount} /> : null
}
function List({ projects, onCount }: Props) {
  const a = useA(), asks = useAsks(projects), team = usePaidQuery(() => paidApi.members(), NONE), me = team.data.me, { list } = useSharing()
  const rows = asks.map((ask): Row => { const project = projects.find((p) => p.id === ask.projectId); return { ask, project, name: project?.name ?? list?.find((s) => s.id === ask.projectId)?.name ?? '', answer: project ? answerTo(ask, project) : ask.done ? ({} as Delivery) : null } })
  const forMe = rows.filter((x) => x.ask.to.id === me && !x.answer), came = rows.filter((x) => x.ask.from.id === me && x.answer && x.project && !x.ask.seen), wait = rows.filter((x) => x.ask.from.id === me && !x.answer)
  const mine = me ? forMe.length + came.length : 0
  useEffect(() => { onCount?.(mine); return () => onCount?.(0) }, [mine, onCount])
  if (!me || !(onCount ? mine : wait.length)) return null
  return (
    <section data-testid="asks-today" aria-label={a('Versions asked for')} className="mb-7 mt-1 border-y border-[var(--border)] divide-y divide-[var(--border)]">
      {onCount && came.map((x) => <Came key={x.ask.id} x={x} />)}
      {onCount && forMe.map((x) => <ForMe key={x.ask.id} x={x} />)}
      {!onCount && wait.map((x) => (
        <Line key={x.ask.id} testid="ask-waiting" head={a('Waiting')} title={x.ask.what} why={[x.name, a('asked to {{who}}', { who: x.ask.to.name || a('Somebody') }), a.day(x.ask.at)]}>
          <Quiet className={tall} onClick={() => void withdraw(x.ask, x.ask.from.name).then((ok) => { if (ok) againNow() })}>{a('Withdraw')}</Quiet>
        </Line>))}
    </section>
  )
}

function Line({ testid, head, title, why, children, over, ...rest }: { testid: string; head: string; title: string; why: string[]; children: React.ReactNode; over?: boolean } & Pick<React.HTMLAttributes<HTMLDivElement>, 'onDragOver' | 'onDragLeave' | 'onDrop'>) {
  return (
    <div data-testid={testid} {...rest} className={`grid gap-x-6 gap-y-1.5 py-4 sm:grid-cols-[132px_minmax(0,1fr)_auto] items-center ${over ? 'bg-[var(--chosen,var(--surface-2))] outline outline-2 outline-dashed outline-[var(--accent)]' : ''}`}>
      <p className="text-[13px] text-[var(--text-dim)]">{head}</p>
      <div className="min-w-0"><h2 className="text-[15px] font-medium [overflow-wrap:anywhere]">{title}</h2><p className="mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{why.filter(Boolean).join(' · ')}</p></div>
      <div className="flex flex-wrap items-center gap-2 mt-1 sm:mt-0">{children}</div>
    </div>
  )
}

function ForMe({ x }: { x: Row }) {
  const g = useG(), no = (useMay(x.ask.projectId), mayText(g, x.ask.projectId))
  const a = useA(), input = useRef<HTMLInputElement>(null), [over, setOver] = useState(false), [state, setState] = useState<'' | 'busy' | 'failed'>('')
  const give = async (files: File[]): Promise<void> => {
    const l = files.filter((f) => /\.ifc$/i.test(f.name)).slice(0, 1)
    if (!l.length) return
    // The project first: without it there is nowhere to put the version.
    if (!x.project) { setState('busy'); const r = await bringNow(x.ask.projectId); if (r !== 'fine') { setState('failed'); return } setState('') }
    if (mayChange(x.ask.projectId)) comesFor(x.ask, l); session.take(l, { into: x.ask.projectId })
  }
  return (
    <Line testid="ask-for-me" head={a('Asked of you')} title={x.ask.what} why={[x.name, x.ask.from.name && a('for {{who}}', { who: x.ask.from.name }), a.day(x.ask.at), state === 'failed' ? a('The project could not be brought. Try again.') : '']} over={over}
      onDragOver={(e) => { if (!hasFiles(e.dataTransfer)) return; e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { if (!hasFiles(e.dataTransfer)) return; e.preventDefault(); setOver(false); void filesFrom(e.dataTransfer).then(give) }}>
      {x.project && no ? <p role="status" className="max-w-[320px] text-[13px] text-[var(--text-dim)]">{no}</p> : <Primary className={tall} disabled={state === 'busy'} onClick={() => input.current?.click()}>{state === 'busy' ? a('Bringing the project…') : a('Drop or choose the file')}</Primary>}
      <input ref={input} type="file" accept=".ifc" hidden data-testid="ask-file" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ''; void give(l) }} />
    </Line>
  )
}

function Came({ x }: { x: Row }) {
  const a = useA(), j = useJ(), p = x.project!, d = x.answer!, before = beforeOf(x.ask, d, p), done = (): void => { void seen(x.ask, x.ask.from.name).then((ok) => { if (ok) againNow() }) }
  const open = (): void => {
    const name = (v: Delivery): string => chainName(j, p, streamOf(v)), v = ofDelivery(p, before!, name(before!))
    showCompared({ bases: [v], projectId: p.id }, [v, ofDelivery(p, d, name(d))]); done()
  }
  return (
    <Line testid="ask-came" head={a('It is here')} title={x.ask.what} why={[p.name, [d.label, chainName(j, p, streamOf(d))].filter(Boolean).join(' · '), a.day(d.at), before ? '' : a('There is no version before it to compare with.')]}>
      {before && <Primary className={tall} onClick={open}>{a('Compare')}</Primary>}
      <Quiet className={tall} onClick={done}>{a('Done')}</Quiet>
    </Line>
  )
}
