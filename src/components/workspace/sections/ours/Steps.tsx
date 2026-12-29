// The columns of the board, as the company calls them. Each one says which of
// ours it is: that is what the counts, the delays and the loads go on reading.

import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, X } from 'lucide-react'
import { laneOf, lanesOf, MAX_STEPS, saySteps, stepsOf, toLane, type Step } from '../../../../lib/workspace/theirs/steps'
import { cell, newId } from '../../../../lib/workspace/theirs/store'
import { COLS, type Col, type Entry } from '../../../../lib/workspace/work/work-all'
import { useTh } from '../../theirs/strings'
import { laneText, useTheirs } from '../../theirs/use'
import { Dialog, inputClass, Primary, Quiet } from '../../ui'
import type { All } from '../all-work/data'
import { ColIcon, colText, small } from '../all-work/pick'
import { useA } from '../all-work/strings'
import { still } from './Order'
import type { Saved } from './save'

export default function Steps({ all, saved, projectId }: { all: All; saved: Saved; projectId?: string }) {
  const { t, many } = useTh(), a = useA(), c = useTheirs(), { steps, from } = useMemo(() => stepsOf(c, projectId), [c, projectId]), [leave, setLeave] = useState<{ step: Step; there: Entry[] } | null>(null), lanes = lanesOf(steps), theirs = !!projectId && from !== 'project'
  // Only of the projects that go by these: one with its own is not touched.
  const of = useMemo(() => all.entries.filter((e) => e.as !== 'note' && (projectId ? e.projectId === projectId : !e.projectId || stepsOf(c, e.projectId).from !== 'project')), [all.entries, c, projectId])
  const at = (id: string): Entry[] => of.filter((e) => laneOf(e, lanes).id === id)
  const say = (l: readonly Step[], text: string, also?: () => unknown): boolean => saved.save({ ...saySteps(c, l, projectId), ...(projectId && cell(c, `p/${projectId}/steps`) ? { [`p/${projectId}/steps`]: null } : {}) }, text, also)
  const begin = (): void => { say(projectId ? stepsOf(c).steps.map((s) => ({ ...s, id: newId() })) : COLS.map((col) => ({ id: newId(), name: colText(a, col), of: col })), t('Now they are yours: change them as you like.')) }
  const move = (i: number, by: -1 | 1): void => { const l = [...steps], j = i + by; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j]!, l[i]!]; say(l, t('Kept.')) }
  const out = (s: Step): void => { const there = at(s.id); if (there.length) setLeave({ step: s, there }); else say(steps.filter((x) => x.id !== s.id), t('“{{name}}” is not a step any more.', { name: s.name })) }

  if (!steps.length || theirs) return (
    <div data-testid="ours-steps" className="text-[13px]">
      <p className="max-w-[62ch] text-[var(--text-dim)]">{theirs && steps.length ? t('They come from the company.') : theirs && cell(c, `p/${projectId}/steps`) ? t('This project goes by ours.') : t('Now they are ours: {{list}}.', { list: COLS.map((x) => colText(a, x)).join(' · ') })}</p>
      {theirs && steps.length > 0 && <p className="mt-1.5 font-medium [overflow-wrap:anywhere]">{steps.map((s) => s.name).join(' · ')}</p>}
      <Quiet className="mt-3" onClick={begin}>{theirs ? t('Its own steps for this project') : t('Write yours')}</Quiet>
    </div>)
  return (
    <div data-testid="ours-steps">
      <p className="max-w-[62ch] text-[13px] text-[var(--text-dim)]">{t('Each step says what it counts as. The counts, what is late and the hours do not change.')}</p>
      <ol className="k-plain mt-3 space-y-2">{steps.map((s, i) => (
        <li key={s.id} className="flex flex-wrap items-center gap-2">
          <Name value={s.name} label={t('Name of the step')} onSay={(name) => say(steps.map((x) => (x.id === s.id ? { ...x, name } : x)), t('Kept.'))} />
          <label className="inline-flex items-center gap-2 text-[12px] text-[var(--text-dim)]"><ColIcon col={s.of} /><span>{t('counts as')}</span><select aria-label={t('What “{{name}}” counts as', { name: s.name })} value={s.of} onChange={(e) => { const there = at(s.id), to = e.target.value as Col, next = steps.map((x) => (x.id === s.id ? { ...x, of: to } : x)); if (say(next, there.length ? t('“{{name}}” counts as “{{col}}” now, and what was in it too.', { name: s.name, col: colText(a, to) }) : t('Kept.'), there.length ? () => all.act(there.map((x) => [x, { col: x.col, step: x.step ?? '' }] as const)) : undefined) && there.length) void all.act(there.map((x) => [x, { col: to, step: s.id }] as const)) }} className={`${inputClass} !w-auto`}>{COLS.map((x) => <option key={x} value={x}>{colText(a, x)}</option>)}</select></label>
          <span className="ml-auto inline-flex">
            <button type="button" className={still} aria-disabled={!i} onClick={() => move(i, -1)} aria-label={t('“{{name}}”, before', { name: s.name })}><ArrowUp aria-hidden size={15} /></button>
            <button type="button" className={still} aria-disabled={i === steps.length - 1} onClick={() => move(i, 1)} aria-label={t('“{{name}}”, after', { name: s.name })}><ArrowDown aria-hidden size={15} /></button>
            <button type="button" className={small} onClick={() => out(s)} aria-label={t('Take away “{{name}}”', { name: s.name })}><X aria-hidden size={15} /></button></span>
        </li>))}</ol>
      <div className="mt-3 flex flex-wrap gap-2">
        {steps.length < MAX_STEPS && <Quiet onClick={() => say([...steps, { id: newId(), name: t('New step'), of: 'doing' }], t('One more step.'))}>{t('Another step')}</Quiet>}
        <Quiet onClick={() => say([], projectId ? t('It goes by the ones of the company again.') : t('As we have them.'))}>{projectId ? t('Back to the ones of the company') : t('Back to ours')}</Quiet></div>
      {lanes.some((l) => !l.name) && <p className="mt-2 max-w-[62ch] text-[12px] text-[var(--text-dim)]">{t('No step counts as {{list}}: that column stays with our name.', { list: lanes.filter((l) => !l.name).map((l) => `“${colText(a, l.col)}”`).join(', ') })}</p>}
      {leave && <Where {...leave} say={(to) => {
        const left = lanesOf(steps.filter((x) => x.id !== leave.step.id)), lane = left.find((l) => l.id === to)!, list = leave.there.map((e) => [e, { ...(toLane(e, lane, left) ?? {}), step: lane.name ? lane.id : '' }] as const)
        setLeave(null)
        void all.act(list).then((ok) => { if (ok) say(steps.filter((x) => x.id !== leave.step.id), many('{{n}} thing went to “{{to}}”./{{n}} things went to “{{to}}”.', list.length, { to: laneText(a, lane) }), () => all.act(leave.there.map((e) => [e, { ...(e.col !== lane.col ? { col: e.col } : {}), step: e.step ?? '' }] as const))) })
      }} lanes={lanesOf(steps.filter((x) => x.id !== leave.step.id)).map((l) => ({ id: l.id, name: laneText(a, l), near: l.col === leave.step.of }))} onClose={() => setLeave(null)} />}
    </div>
  )
}

/** A step with things in it does not go away and leave them nowhere. */
function Where({ step, there, lanes, say, onClose }: { step: Step; there: readonly Entry[]; lanes: ReadonlyArray<{ id: string; name: string; near: boolean }>; say: (to: string) => void; onClose: () => void }) {
  const { t, many } = useTh(), [to, setTo] = useState((lanes.find((l) => l.near) ?? lanes[0]!).id)
  return (
    <Dialog title={t('Where do they go?')} onClose={onClose} footer={<><Quiet onClick={onClose}>{t('Leave it')}</Quiet><Primary onClick={() => say(to)}>{t('Move them and take it away')}</Primary></>}>
      <p className="text-[13px]">{many('{{n}} thing is at “{{name}}”./{{n}} things are at “{{name}}”.', there.length, { name: step.name })}</p>
      <fieldset className="mt-2">{lanes.map((l) => <label key={l.id} className="flex items-center gap-2.5 min-h-[var(--tap,36px)] sm:min-h-[34px] text-[13px]"><input type="radio" name="to" checked={to === l.id} onChange={() => setTo(l.id)} className="accent-[var(--accent)]" />{l.name}</label>)}</fieldset>
    </Dialog>
  )
}

/** A name that is kept on leaving it. Empty is not a name: it comes back. */
export function Name({ value, label, onSay, wide }: { value: string; label: string; onSay: (s: string) => void; wide?: boolean }) {
  const [s, setS] = useState(value), [was, setWas] = useState(value)
  if (was !== value) { setWas(value); setS(value) }
  const say = (): void => { const x = s.trim(); if (!x) setS(value); else if (x !== value) onSay(x) }
  return <input aria-label={label} value={s} maxLength={40} onChange={(e) => setS(e.target.value)} onBlur={say} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); say() } }} className={`${inputClass} ${wide ? '' : '!w-[210px] max-w-full'}`} />
}
