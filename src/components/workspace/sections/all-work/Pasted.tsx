// A list pasted from a mail or a spreadsheet: one line, one task. What each one
// was understood to say is seen before anything is written down.

import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { EVERIES } from '../../../../lib/workspace/work/extra'
import { onlyProject } from '../../../../lib/workspace/suggest/history'
import { understand, type Understood } from '../../../../lib/workspace/suggest/understand'
import { hoursText } from '../../hours/data'
import { useH } from '../../hours/strings'
import { wsLocale } from '../../i18n'
import { Dialog, fmtInt, inputClass, Primary, Quiet, Toggle } from '../../ui'
import type { All } from './data'
import { make, type Made } from './make'
import { ring } from './pick'
import type { Seed } from './Quick'
import { withNew } from './Quick'
import { partDays } from './Read'
import { ME } from '../../../../lib/workspace/work/work-all'
import { reachText } from '../../together/Here'
import { useG } from '../../together/strings'
import { useA } from './strings'

export const MOST_LINES = 60
/** Without what a list puts before each thing: a dash, a number, a box to tick. Of a spreadsheet, each cell is one more word. */
export const linesOf = (text: string): string[] => text.split(/\r\n?|\n/).map((l) => l.replace(/\t+/g, ' ').replace(/^\s*(?:[-–—*•·◦▪☐☑✓]|\[[ xX]?\]|\d{1,3}[.)])\s+/, '').replace(/^\[[ xX]?\]\s+/, '').replace(/\s+/g, ' ').trim()).filter(Boolean)
const NO_TURN = new Set(EVERIES.map((e) => `every:${e}`))

export default function Pasted({ lines, all, seed, onClose }: { lines: readonly string[]; all: All; seed: Seed; onClose: (done: boolean) => void }) {
  const a = useA(), g = useG(), h = useH(), [l, setL] = useState(() => lines.slice(0, MOST_LINES).map((text, k) => ({ k, text }))), [met, setMet] = useState<readonly string[]>([]), [days, setDays] = useState(false), [busy, setBusy] = useState(false), [bad, setBad] = useState(0)
  const people = useMemo(() => withNew(all.people, met), [all.people, met]), picks = useMemo(() => new Set(met.map((n) => `who:${n}`)), [met]), locale = wsLocale()
  const read = useMemo(() => l.map((x) => {
    const u = understand(x.text, { people, projects: all.projects, locale, off: NO_TURN, picks }), d = u.asks.find((p) => p.kind === 'hours' && p.inDays)
    return { ...x, inDays: !!d, u: d && days ? understand(x.text, { people, projects: all.projects, locale, off: NO_TURN, picks: new Set([...picks, d.id]) }) : u }
  }), [l, people, picks, days, all.projects, locale])
  const news = [...new Set([...met, ...read.flatMap((x) => (x.u.newcomer ? [x.u.newcomer] : []))])], good = read.filter((x) => x.u.title.trim())
  const of = (u: Understood) => {
    const part = <K extends 'day' | 'hours' | 'project'>(k: K) => u.parts.find((p): p is Extract<typeof p, { kind: K }> => p.kind === k), who = u.parts.flatMap((p) => (p.kind === 'who' ? [p.who] : [])), day = part('day')
    return { title: u.title.trim(), who: who.length ? who : seed.who ? [seed.who] : [], day, due: day?.day ?? seed.day ?? '', hours: part('hours')?.hours, projectId: part('project')?.project ?? seed.projectId ?? onlyProject(all.projects), labels: [...new Set([...u.parts.flatMap((p) => (p.kind === 'label' ? [p.label] : [])), ...(seed.label ? [seed.label] : [])])], high: u.parts.some((p) => p.kind === 'high') }
  }
  const said = (u: Understood): string => { const x = of(u); return [x.who.map((w) => people.find((p) => p.id === w)?.name ?? w).join(', '), x.day ? partDays(x.day) : x.due && partDays({ day: x.due }), x.hours && hoursText(h, x.hours), all.projects.length > 1 && all.projects.find((p) => p.id === x.projectId)?.name, x.high && a('Urgent')].filter(Boolean).join(' · ') }
  const write = async (): Promise<void> => {
    if (busy) return
    setBusy(true); setBad(0); const made: Made[] = [], left: number[] = []
    for (const x of good) { const { day, ...d } = of(x.u), m = left.length ? null : await make(all, { kind: 'task', col: seed.col, ...d, ...(day?.start ? { start: day.start } : {}) }).catch(() => null); if (m) made.push(m); else left.push(x.k) }
    setBusy(false)
    // Of somebody who cannot see them: said now, and each one can be put in a project.
    const alone = good.filter((x) => made.length && !left.includes(x.k)).map((x) => of(x.u)).filter((d) => !d.projectId).flatMap((d) => d.who.filter((w) => w !== ME).map((w) => people.find((p) => p.id === w)?.name ?? w))
    if (made.length) all.say([a('{{n}} tasks are written down.', { n: made.length }), reachText(g, '', alone)?.text].filter(Boolean).join(' '), async () => { let ok = true; for (const m of [...made].reverse()) ok = (await m.undo()) && ok; return ok })
    if (left.length) { setL(l.filter((x) => left.includes(x.k))); setBad(left.length) } else onClose(true)
  }
  return (
    <Dialog title={a('Write down {{n}} tasks', { n: good.length })} size="lg" onClose={() => onClose(false)} footer={<><Quiet onClick={() => onClose(false)}>{a('Cancel')}</Quiet><Primary disabled={!good.length || busy} onClick={() => void write()}>{a('Write down {{n}} tasks', { n: good.length })}</Primary></>}>
      <p className="text-[14px] text-[var(--text-dim)]">{a('Each line is a task. Under it, what was understood.')}</p>
      {news.length > 0 && <div role="group" aria-label={a('New people')} className="mt-3 flex flex-wrap items-center gap-2 text-[13.5px]"><span>{a('Are they people?')}</span>{news.map((n) => <button key={n} type="button" aria-pressed={met.includes(n)} onClick={() => setMet(met.includes(n) ? met.filter((x) => x !== n) : [...met, n])} className={`min-h-[44px] sm:min-h-[30px] px-3 rounded-full border text-[13px] ${ring} ${met.includes(n) ? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] font-medium' : 'border-dashed border-[var(--border-control)]'}`}>{n}</button>)}</div>}
      {read.some((x) => x.inDays) && <label className="mt-3 flex items-center gap-3 min-h-[44px] sm:min-h-[30px] cursor-pointer"><Toggle checked={days} onChange={setDays} label={a('Count each day of work as 8 hours')} /><span aria-hidden className="text-[13.5px]">{a('Count each day of work as 8 hours')}</span></label>}
      {bad > 0 && <p role="alert" className="mt-3 text-[13px] text-[var(--danger)]">{a('It was not saved: this browser has no room left.')}</p>}
      <ul className="mt-3 m-0 p-0 list-none" data-testid="pasted">{read.map((x) => (
        <li key={x.k} className="py-2 border-b border-[var(--border-subtle)] flex items-start gap-1">
          <div className="min-w-0 flex-1"><input value={x.text} maxLength={200} aria-label={a('Task {{n}}', { n: read.indexOf(x) + 1 })} onChange={(e) => setL(l.map((y) => (y.k === x.k ? { ...y, text: e.target.value } : y)))} className={inputClass} /><p className="mt-1 min-h-[18px] text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{said(x.u)}</p></div>
          <button type="button" aria-label={a('Not this one: {{name}}', { name: x.text })} onClick={() => setL(l.filter((y) => y.k !== x.k))} className={`shrink-0 grid place-items-center w-[44px] h-[44px] sm:w-[38px] sm:h-[38px] rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X aria-hidden size={16} /></button>
        </li>))}</ul>
      {lines.length > MOST_LINES && <p className="mt-3 text-[13px]">{a('Only the first {{n}} lines are here. The other {{m}} are still in what you copied.', { n: fmtInt(MOST_LINES), m: fmtInt(lines.length - MOST_LINES) })}</p>}
    </Dialog>
  )
}
