// "This is the one": before the yes, all that will happen and all that will
// not, over the project as it is now. If something arrives while it is read, it
// says so and nothing is done with what was not on the screen.

import { useEffect, useRef, useState } from 'react'
import { Banner, Dialog, Primary, Quiet } from '../../../ui'
import { useTx } from '../../../i18n'
import { localCdeStore } from '../../../../../lib/workspace/cde/store'
import { publishedIn, useGateLog } from '../../../../../lib/workspace/projects/gate'
import { newest, officialOf } from '../../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../../lib/workspace/projects/store'
import { choiceOf, type NoChoice, type Then } from '../../../../../lib/workspace/round/choose'
import type { Step } from '../../../../../lib/workspace/round/prepare'
import { openWorkspace } from '../../MyChecklist'
import { sidesOf } from '../../../../../lib/workspace/round-clash/run'
import { wsLocale } from '../../../i18n'
import { useClashRun } from '../clash/session'
import { asSide, staleOf } from '../clash/view'
import { chainText } from '../words'
import { mayText, useMay } from '../../../together/may'
import { useG } from '../../../together/strings'
import { choose } from '../choosing'
import { loadPlainRule } from '../plain-rule'
import { useLines } from '../session'
import { useR } from '../strings'
import { roundPath } from '../view'
import { stepText } from '../words'
import { Aside, big, refused, useDecision } from './Deciding'
import Lacking from './Lacking'
import { touchOf } from './facts'
import { toldNow, type LacksGot } from './told'
import { useO } from './strings'
import { touchText } from './touch-words'
import { laneOf } from './lanes'
import { endText, nameText } from './words'

/** It makes a version: not for whoever only looks in this project. */
export default function ChooseDialog(props: Parameters<typeof Choose>[0]) {
  const tx = useTx(), r = useR(), g = useG(), { change } = useMay(props.project.id)
  return change ? <Choose {...props} /> : <Dialog title={nameText(r, props.project, props.stream)} onClose={props.onClose} footer={<Quiet className={big} onClick={props.onClose}>{tx('Close')}</Quiet>}><p className="text-[15px]">{mayText(g, props.project.id)}</p></Dialog>
}
function Choose({ project, stream, then, onClose }: { project: Project; stream: string; /** What is compared now: it is kept with the decision. */ then?: () => Then; onClose: () => void }) {
  const tx = useTx(), r = useR(), o = useO(), live = choiceOf(project, stream), base = officialOf(stream), { by, why, press, done, fields } = useDecision(project.id, stream), gates = useGateLog()
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set(live?.others.filter((x) => x.same).map((x) => x.stream)))
  const [step, setStep] = useState<Step | null>(null), [no, setNo] = useState<Exclude<NoChoice, 'stopped'> | 'failed' | null>(null), [here, setHere] = useState<boolean | null>(null)
  const lacks = useRef<LacksGot>('reading'), stop = useRef<AbortController | null>(null), busy = useLines().some((l) => l.state === 'working' || l.state === 'opening')
  // Once it is saved there is nothing to choose any more: until its page opens, what was said stays.
  const said = useRef(live); if (!step) said.current = live
  const c = said.current, fileId = c?.option.fileId, ids = `${c?.option.id}|${c?.current?.id}`, [read, setRead] = useState(ids)
  useEffect(() => { let on = true; setHere(null); void (async () => { const f = await keptFile(fileId), blob = f && await localCdeStore.getBlob(f.id); if (on) setHere(!!blob) })().catch(() => { if (on) setHere(false) }); return () => { on = false } }, [fileId])
  useEffect(() => () => stop.current?.abort(), [])
  const option = nameText(r, project, stream), current = c?.current?.label, next = c?.label ?? '', others = newest(project).length > (c?.current ? 1 : 0), out = publishedIn(gates, project, base)
  const never = !c ? no ?? 'ended' as const : c.full ? 'full' as const : c.recheck && here === false ? 'no-file' as const : null

  const go = async (): Promise<void> => {
    if (!c || stop.current) return
    const ctl = new AbortController()
    stop.current = ctl; setNo(null); setRead(ids); setStep('compare')
    const res = await loadPlainRule().then((ruleTitle) => choose(project.id, stream, { by, why, putAway: [...picked].filter((s) => c.others.some((x) => x.stream === s)), seen: { option: c.option.id, current: c.current?.id }, signal: ctl.signal, onStep: (s) => { if (!ctl.signal.aborted) setStep(s) }, ruleTitle, ...then?.(), told: toldNow(project, stream, { touch: seenTouch, lacks: lacks.current }) }, [o('{{option}} was chosen: it is {{label}}', { option, label: next }), why && `«${why}»`].filter(Boolean).join(': '))).catch(() => ({ ok: false as const, why: 'failed' as const }))
    if (stop.current === ctl) stop.current = null
    if (res.ok) { done(); onClose(); openWorkspace(roundPath(project.id, res.delivery.id)); return }
    setStep(null)
    if (res.why !== 'stopped') setNo(res.why)
  }
  const { run, signs, placed } = useClashRun(project, c?.option.id ?? ''), old = !run || placed || staleOf(run, c ? sidesOf(project, c.option.id).map(asSide(project)) : [], signs).length > 0
  /** What it does to the others: known when somebody looked for its clashes. */
  const seenTouch = c?.current && others ? touchOf(old ? null : run, c.option.id, c.current.id) : null, touch = c?.current && seenTouch ? touchText(o, seenTouch, wsLocale(), c.current.label, (s) => chainText(r, project, s) || s.label) : null
  const will = !c ? [] : [
    current && o('{{current}} is kept in the history, with its file.', { current }),
    c.recheck && o('Its file is checked again: the rules of the project have changed since.'),
    current ? (others ? o('Its problems are compared with the ones of {{current}}, and its clashes are looked for again.', { current }) : o('Its problems are compared with the ones of {{current}}.', { current })) : '',
    out && o('{{label}} is still the published one, until you publish {{next}}.', { label: out.d.label, next }),
    here === false && o('Its file is not in this browser: {{next}} will have its result, and not its 3D.', { next }),
  ].filter((x): x is string => !!x)
  const wont = [current && o('Nothing is joined: what only {{current}} has is not in {{next}}.', { current, next }), o('No file is deleted, and nobody is told.'), o('It can be undone while nothing is built on it.')].filter((x): x is string => !!x)
  // What will happen is read from its first line: the window goes to its first field, that with big letters is far below.
  const top = useRef<HTMLDivElement>(null), shown = !never
  useEffect(() => { if (shown) { top.current?.focus({ preventScroll: true }); top.current?.scrollIntoView?.({ block: 'start' }) } }, [shown])
  const list = (title: string, l: readonly string[]) => <section><h3 className="text-[14px] font-medium">{title}</h3><ul className="mt-1 list-disc pl-5 space-y-1 text-[14px] leading-[1.5]">{l.map((x) => <li key={x} className="[overflow-wrap:anywhere]">{x}</li>)}</ul></section>
  return (
    <Dialog size="lg" title={next ? o('{{option}} will be {{next}}', { option, next }) : option} onClose={onClose}
      footer={<><Quiet className={big} onClick={() => { done(); onClose() }}>{tx('Cancel')}</Quiet><Primary className={big} disabled={!!never || !!step || busy || here === null} onClick={() => press(() => void go())}>{o('This is the one')}</Primary></>}>
      {never || !c ? <p className="text-[14px]" role="alert">{refused(o, never ?? 'gone')}{never === 'ended' && laneOf(project, stream).line?.end ? ` ${endText(o, laneOf(project, stream), project, r)}` : ''}</p> : <div ref={top} tabIndex={-1} data-testid="choose-top" className="space-y-4 outline-none">
        {(no || read !== ids) && <div role="alert" className="[&>div]:mb-0"><Banner tone="warn" title={refused(o, no ?? 'moved')} /></div>}
        {list(o('What will happen'), will)}
        {touch && <section data-testid="touch"><h3 className="text-[14px] font-medium">{o('What changes for the others')}</h3>{touch.watch.map((x) => <p key={x} className="mt-1 text-[15px] font-medium leading-[1.5] text-[var(--warn)] [overflow-wrap:anywhere]">{x}</p>)}{touch.lines.map((x) => <p key={x} className="mt-1 text-[14px] leading-[1.5] [overflow-wrap:anywhere]">{x}</p>)}{[...touch.notes, ...(touch.loose ? [touch.loose] : [])].map((x) => <p key={x} className="text-[13px] text-[var(--text-dim)]">{x}</p>)}</section>}
        {list(o('What will not happen'), wont)}
        {c.current && !step && <Lacking project={project} stream={stream} onGot={(g) => { lacks.current = g }} />}
        <Aside project={project} streams={c.others.map((x) => x.stream)} picked={picked} onPick={setPicked} disabled={!!step} />
        {fields}
        <p role="status" className="empty:hidden text-[13px] text-[var(--text-dim)]">{step ? stepText(r, { id: 0, name: '', at: 0, pct: 0, state: 'working', step }) : busy ? o('Another version is being prepared. Wait for it to finish.') : ''}</p>
      </div>}
    </Dialog>
  )
}
