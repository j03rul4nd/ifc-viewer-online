// The list, by when: what is late, today, this week. Everything of a row can be
// changed without opening it.

import { memo, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { byWhen, issueIn, isLate, ME, workIn, type Entry, type When } from '../../../../lib/workspace/work/work-all'
import { useCame } from '../../../../lib/workspace/share/came'
import { dueText as dayText } from '../../dates'
import { fmtInt, Quiet } from '../../ui'
import { RowHere, RowWaits, Waits } from '../../together/Here'
import { RowFar } from '../../together/ShareAsk'
import { useWaiting } from '../../together/Away'
import { Avatars } from '../../work/People'
import type { All } from './data'
import { calm, fold, useArrived, useGlide } from './glide'
import { useMay } from '../../together/may'
import { DayPick, Finish, Meta, movable, ring, small, still, Thumb, WhoPick, type About } from './pick'
import { useA, type At } from './strings'

const STEP = 30
export const whenText = (a: At, w: When): string => ({ late: a('Late'), today: a('Today'), week: a('In the next seven days'), later: a('Later'), notes: a('Notes'), aside: a('Of options that do not count'), never: a('No day'), done: a('Finished') })[w]
export const about = (e: Entry): About => ({ rule: issueIn(e)?.origin?.rule, labels: e.labels, projectId: e.projectId, kind: e.kind, title: e.title })
/** A problem has one person; a task, the ones it needs. */
export const oneOnly = (e: Entry): boolean => 'issue' in e.of
/** Whose it is changes here. An approval has reviewers, and they are asked in its sheet. */
export const givable = (e: Entry): boolean => movable(e) && workIn(e)?.kind !== 'review'

/** What was just finished stays a moment where it was, with its mark: time to think again, and a second press is not of another line. Then it folds. */
const LEAVES = 600
interface Seen { list: readonly Entry[]; shown: readonly Entry[]; ghosts: ReadonlySet<string> }
const NOBODY: ReadonlySet<string> = new Set()
function useLeaving(list: readonly Entry[], all: All, box: RefObject<HTMLElement>): Seen {
  const [seen, setSeen] = useState<Seen>(() => ({ list, shown: list, ghosts: NOBODY }))
  let now = seen
  // While it is drawn and not after it: its line is the same one, and not another that looks like it.
  if (seen.list !== list) {
    const here = new Set(list.map((e) => e.key)), ghosts = new Set<string>(), shown = [...list], still = calm()
    // Each stays in its place: two for the same day are in the order they were.
    seen.shown.forEach((e, i) => { if (here.has(e.key) || still || ghosts.size > 4 || !(seen.ghosts.has(e.key) || (e.col !== 'done' && all.by.get(e.key)?.col === 'done'))) return; ghosts.add(e.key); shown.splice(i, 0, e) })
    now = { list, shown, ghosts: ghosts.size ? ghosts : NOBODY }; setSeen(now)
  }
  useEffect(() => { if (!seen.ghosts.size) return; const t = setTimeout(() => { fold([...box.current?.querySelectorAll<HTMLElement>('[data-leaving]') ?? []], box.current); rest(box.current); setSeen((s) => ({ ...s, shown: s.list, ghosts: NOBODY })) }, LEAVES); return () => clearTimeout(t) }, [seen.ghosts, box])
  return now
}

/** The next line comes under a hand that has not moved: it does not look finished until the hand does. */
function rest(box: HTMLElement | null): void {
  if (!box) return
  box.dataset.still = ''; let from: readonly [number, number] | null = null
  const move = (x: PointerEvent): void => { from ??= [x.clientX, x.clientY]; if (Math.hypot(x.clientX - from[0], x.clientY - from[1]) < 6) return; delete box.dataset.still; removeEventListener('pointermove', move) }
  addEventListener('pointermove', move)
}

export type Groups = (l: readonly Entry[]) => Array<{ when: string; name: string; list: Entry[] }>
export default function List({ list, all, openKey, onOpen, oneProject, choice, by }: { /** In groups of this, and not by day. */ by?: Groups; list: readonly Entry[]; all: All; openKey: string | null; onOpen: (key: string) => void; oneProject: boolean; /** Several are being chosen: a tap on a row chooses it. */ choice?: { keys: ReadonlySet<string>; pick: (key: string, range: boolean) => void } }) {
  const a = useA(), [more, setMore] = useState<Record<string, number>>({}), box = useRef<HTMLDivElement>(null), { shown, ghosts } = useLeaving(list, all, box), l0 = useWaiting(), waits = useMemo(() => new Set(l0.map((x) => x.thing)), [l0])
  useGlide(box, shown)
  return (
    <Waits.Provider value={waits}><div ref={box} className="relative space-y-6" data-testid="work-list">
      {(by ? by(shown) : byWhen(shown, all.today).map(({ when, list: l }) => ({ when: when as string, name: whenText(a, when), list: l }))).map(({ when, name, list: l }) => {
        const n = more[when] ?? STEP
        return (
          <section key={when} aria-label={name}>
            <h2 className={`text-[13px] font-medium pb-1 ${when === 'late' ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{name} <span className="tabular-nums font-normal">{fmtInt(l.length)}</span></h2>
            <ul className="k-rows [--from:52px] sm:[--from:48px] [--to:8px]">{l.slice(0, n).map((e) => <Row key={e.key} leaving={ghosts.has(e.key)} e={e} all={all} on={e.key === openKey} onOpen={onOpen} project={!oneProject} picked={choice?.keys.has(e.key)} onPick={choice?.pick} />)}</ul>
            {l.length > n && <div className="mt-2"><Quiet onClick={() => setMore({ ...more, [when]: n + 100 })}>{a('Show more ({{n}})', { n: fmtInt(l.length - n) })}</Quiet></div>}
          </section>)
      })}
    </div></Waits.Provider>
  )
}

const thingOf = (e: Entry): string | null => { const i = issueIn(e), w = workIn(e); return i ? `i|${i.guid}` : w ? `t|${w.created}` : null }
const Row = memo(function Row({ e, all, on, onOpen, project, picked, onPick, leaving }: { leaving?: boolean; e: Entry; all: All; on: boolean; onOpen: (key: string) => void; project: boolean; picked?: boolean; onPick?: (key: string, range: boolean) => void }) {
  const a = useA(), { change: may } = useMay(e.projectId), done = e.col === 'done', li = useRef<HTMLLIElement>(null), came = useCame(thingOf(e))
  useArrived(li, (issueIn(e) ?? workIn(e))?.created, came)
  return (
    <li ref={li} data-cover-card data-glide={e.key} data-leaving={leaving || undefined} className={`${leaving ? '[&>*]:pointer-events-none [&>[data-finish]]:pointer-events-auto ' : ''}flex items-center gap-1 sm:gap-2 -mx-2 px-2 sm:-ml-2 sm:pl-2 rounded-[8px] transition-colors duration-500 ${came ? 'bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]' : on || picked ? 'bg-[var(--chosen)]' : 'hover:bg-[var(--point)]'}`}>
      {onPick ? <label className={`${small} shrink-0 cursor-pointer`}><input type="checkbox" checked={!!picked} aria-label={e.title} onChange={(x) => onPick(e.key, !!(x.nativeEvent as MouseEvent).shiftKey)} /></label> : <Finish e={e} all={all} done={done || leaving} onOpen={() => onOpen(e.key)} />}
      <button type="button" data-do="row" data-row={leaving ? undefined : e.key} aria-current={on || undefined} tabIndex={onPick ? -1 : undefined} onClick={(x) => (onPick ? onPick(e.key, x.shiftKey) : onOpen(e.key))} className={`flex-1 min-w-0 min-h-[56px] py-2 text-left rounded-[6px] ${ring}`}>
        <span className={`block text-[15px] leading-[20px] [overflow-wrap:anywhere] transition-colors duration-150 ${done || leaving ? 'text-[var(--text-dim)]' : ''}`}>{e.title}</span>
        <Meta e={e} all={all} project={project} />
      </button>
      <RowWaits id={thingOf(e) ?? ''} />{!done && e.projectId && <RowFar project={e.projectId} who={e.who.filter((x) => x !== ME).map(all.name)} />}
      <RowHere id={issueIn(e)?.guid ?? e.key} />
      <Thumb e={e} all={all} />
      {done || onPick || !may ? <span className="px-2 text-[13px] tabular-nums text-[var(--text-dim)] whitespace-nowrap">{done ? dayText(e.ended) : e.due ? dayText(e.due) : ''}</span>
        : <DayPick value={e.due} all={all} late={isLate(e, all.today)} label={a('Day of “{{name}}”', { name: e.title })} onChange={(due) => void all.act([[e, { due }]], due ? a('“{{name}}” is for {{day}}.', { name: e.title, day: dayText(due) }) : a('“{{name}}” has no day now.', { name: e.title }))} />}
      {givable(e) && !onPick && may ? <WhoPick value={e.who} all={all} about={about(e)} single={oneOnly(e)} hand label={a('Who has “{{name}}”', { name: e.title })} onChange={(who) => void all.act([[e, { who }]], who.length ? a('{{who}} has “{{name}}” now.', { who: who.map(all.name).join(', '), name: e.title }) : a('Nobody has “{{name}}” now.', { name: e.title }))} />
        : <button type="button" tabIndex={-1} aria-hidden onClick={() => (onPick ? onPick(e.key, false) : onOpen(e.key))} className="shrink-0"><Faces e={e} /></button>}
    </li>
  )
}, still)
export const Faces = ({ e }: { e: Entry }) => <span className="inline-flex min-w-[32px] justify-center"><Avatars ids={e.who} max={3} /></span>
