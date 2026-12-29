// How a whole project was on a day: what happened on it, and how everything was
// at the end of it. It is a page to look at. Nothing can be written on it,
// because it has nothing to write with (docs/SITE_EVIDENCE.md, "One day for the
// whole project").

import { Suspense, useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { isAt } from '../../../../lib/evidence/spots'
import { EVERY, type Kind } from '../../../../lib/workspace/memory/data'
import { onDay } from '../../../../lib/workspace/memory/day'
import { happened, lastDay, stepFrom, type Loose } from '../../../../lib/workspace/memory/happened'
import type { Project } from '../../../../lib/workspace/projects/model'
import { builtThen, halfFloors, type BuiltThen } from '../../../../lib/workspace/round-built/check'
import WhatItDoes from '../../../covers/WhatItDoes'
import { wsLocale } from '../../i18n'
import { page } from '../../page'
import { Banner, Empty, Head, inputClass, Primary, Skeleton } from '../../ui'
import { openWorkspace, replaceWorkspace } from '../MyChecklist'
import { listText } from '../round/clash/strings'
import { useR } from '../round/strings'
import { donePath, sheetsPath, sitePath } from '../site/path'
import AsItWas from './AsItWas'
import Line from './Line'
import OfDay from './OfDay'
import Open3D from './Open3D'
import { dayPath, useDayAsked } from './path'
import { useD } from './strings'
import { useMemory, type Read } from './useMemory'
import CopyLink from '../../links/CopyLink'
import { dateText, groupOf, GROUPS, groupText, inForce, KINDS_OF, weekdayText, type Group } from './words'

const Attached = page(() => import('../../attach/Attached'))
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'
const icon = `w-11 h-11 sm:w-9 sm:h-9 shrink-0 grid place-items-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-2)] disabled:opacity-40 ${ring}`
const link = `min-h-[44px] sm:min-h-[28px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`
const dim = 'text-[13.5px] text-[var(--text-dim)]'

export default function DayPage({ project }: { project: Project }) {
  const { t } = useD(), read = useMemory(project)
  return (
    <div data-testid="day-page">
      <button type="button" onClick={() => openWorkspace(`projects/${project.id}`)} className={`mb-2 ${link}`}>← {project.name}</button>
      <Head help="day" title={t('How everything was')} />
      {read === 'loading' ? <Skeleton rows={5} /> : <Day project={project} read={read} />}
    </div>
  )
}

/** While a day is being typed it goes through others, as the year 0002: those are left as they are written, and nobody is taken to them. */
export function DayField({ day, today, label, onDay, two = false }: { day: string; today: string; label: string; /** One of two in a row: on a phone both fit in it. */ two?: boolean; onDay: (day: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null)
  useEffect(() => setTyped(null), [day])
  return <input type="date" aria-label={label} value={typed ?? day} max={today} onBlur={() => setTyped(null)} onChange={(e) => { const v = e.target.value; setTyped(v); if (v !== day && v >= '1990-01-01' && v <= today) onDay(v) }} className={`${inputClass} ${two ? '!w-auto flex-1 basis-[112px] min-w-[112px] !px-1.5 sm:flex-none sm:!px-3 sm:!w-[150px]' : '!w-[150px]'} !h-[44px] sm:!h-[36px]`} />
}

function Day({ project, read: { m, strange } }: { project: Project; read: Read }) {
  const w = useD(), { t, many } = w, r = useR(), lang = wsLocale(), asked = useDayAsked(), h = useMemo(() => happened(m), [m])
  const [off, setOff] = useState<ReadonlySet<Group>>(new Set()), kinds = useMemo<readonly Kind[]>(() => EVERY.filter((k) => !off.has(groupOf(k))), [off])
  const last = lastDay(h), late = !!asked && asked > m.today, day = asked && !late ? asked : last ?? m.today, before = useMemo(() => onDay(m, day, h), [m, day, h])

  // What is built needs the models that were kept. Until it is counted, it is said that it is being counted.
  const [got, setGot] = useState<{ of: unknown; l: BuiltThen[] } | null>(null)
  useEffect(() => {
    let live = true
    if (before.built?.lines.length) void builtThen(project, before.built.lines, new Map(before.models.flatMap((x) => (x.d ? [[x.stream, x.d.id] as const] : [])))).catch((): BuiltThen[] => []).then((l) => { if (live) setGot({ of: before, l }) })
    return () => { live = false }
  }, [project, before])
  const built = got?.of === before ? got.l : undefined
  const s = useMemo(() => {
    const half = halfFloors(built ?? [], m.floorOf)
    return half.size ? onDay({ ...m, half }, day, h) : before
  }, [built, before, m, day, h])

  const go = (to: string): void => replaceWorkspace(dayPath(project.id, to)), step = stepFrom(h, day, kinds), name = (d: string): string => dateText(d, lang), past = day < m.today
  const unread = GROUPS.filter((g) => KINDS_OF[g].some((k) => h.unread.includes(k))), force = inForce(w, r, project, s.models), things = s.things.filter((x) => kinds.includes(x.kind)), hidden = s.things.length - things.length, /** The files of the day have their own list, where they can be opened. */ told = things.filter((x) => x.kind !== 'document' || !isAt(x.p, 'day', day))
  const models = force.length ? past ? t('That day the model was: {{list}}.', { list: listText(lang, force) }) : t('The model is: {{list}}.', { list: listText(lang, force) }) : project.deliveries.length ? t('That day there was no model yet.') : ''

  const loose = (list: readonly Loose[], one: (k: Loose['kind'], n: number) => string): string[] => [...new Set(list.map((x) => x.kind))].map((k) => one(k, list.filter((x) => x.kind === k).length))
  const undated = loose(h.undated, (k, n) => (k === 'photo' ? many('{{n}} photo with no date is not on any day./{{n}} photos with no date are not on any day.', n) : k === 'document' ? many('{{n}} document with no date is not on any day./{{n}} documents with no date are not on any day.', n) : k === 'scan' ? many('{{n}} scan with no date is not on any day./{{n}} scans with no date are not on any day.', n) : many('{{n}} more thing with no date is not on any day./{{n}} more things with no date are not on any day.', n)))
  const notes = [...undated, ...(h.ahead.length ? [many('{{n}} has a date that has not come yet, and is not on any day./{{n}} have a date that has not come yet, and are not on any day.', h.ahead.length) + ` ${listText(lang, [...h.ahead.slice(0, 3).map((x) => `${x.kind === 'built' ? groupText(w, 'built') : x.name} (${name(x.day!)})`), ...(h.ahead.length > 3 ? ['…'] : [])])}.`] : []), ...(strange ? [many('{{n}} record was saved by a newer version of the app and cannot be read here./{{n}} records were saved by a newer version of the app and cannot be read here.', strange)] : [])]
  const scan = h.undated.find((x) => x.kind === 'scan'), scanAt = scan && m.map?.over?.find((o) => o.id === scan.id)?.storey, other = h.undated.some((x) => x.kind !== 'scan' && x.kind !== 'document') || (!!scan && scanAt === undefined) || h.ahead.some((x) => x.kind !== 'built')
  const said = notes.length > 0 && <div data-testid="day-notes" className={`mt-6 space-y-1 ${dim}`}>{notes.map((x) => <p key={x}>{x}</p>)}{scanAt !== undefined && <button type="button" data-testid="day-scan-date" onClick={() => openWorkspace(sheetsPath(project.id, scanAt))} className={`block ${link}`}>{t('Say the date of the scan')}</button>}{other && <button type="button" onClick={() => openWorkspace(sitePath(project.id))} className={link}>{t('Say their date in Photos and plans')}</button>}{h.undated.some((x) => x.kind === 'document') && <button type="button" onClick={() => openWorkspace(`projects/${project.id}?tab=documents`)} className={`block ${link}`}>{t('Attach them to a day in Documents')}</button>}{h.ahead.some((x) => x.kind === 'built') && <button type="button" onClick={() => openWorkspace(donePath(project.id))} className={`block ${link}`}>{t('What is built')}</button>}</div>

  const blocked = unread.length > 0 && <Banner tone="warn" title={t('Part of this could not be read in this browser')}>{t('Not known: {{list}}. Nothing is lost: reload the page.', { list: listText(lang, unread.map((g) => groupText(w, g))) })}</Banner>
  if (!h.things.length && !unread.length && !asked) return <><Empty title={t('Nothing here has a day yet')} body={t('With the first version or the first photo, you can go back to any day.')} picture={<WhatItDoes id="photos" project={project} />} action={<Primary onClick={() => openWorkspace(sitePath(project.id))}>{t('Photos and plans')}</Primary>} />{said}</>

  return (
    <>
      {/* Always in sight, under the bar of the workspace. */}
      <div role="region" aria-label={t('The day you are looking at')} data-testid="day-band" className="sticky top-[calc(48px+env(safe-area-inset-top))] z-[6] -mx-4 sm:mx-0 mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 border-y sm:border sm:rounded-[10px] border-[var(--border-control)] bg-[var(--surface)] px-4 py-2.5">
        <button type="button" className={icon} disabled={!step.before} onClick={() => go(step.before!)} aria-label={step.before ? t('The day before with something: {{day}}', { day: name(step.before) }) : t('There is nothing before')} title={step.before ? name(step.before) : undefined}><ChevronLeft size={18} aria-hidden /></button>
        <p aria-live="polite" className="flex-1 min-w-[160px] text-[15px] leading-snug [overflow-wrap:anywhere]"><strong className="font-semibold">{past ? t('You are looking at: {{day}}', { day: name(day) }) : t('Today, {{day}}', { day: name(day) })}</strong><span className={`block text-[12.5px] text-[var(--text-dim)]`}>{late ? t('That day has not come yet. This is the last one with something.') : !asked ? t('The last day with something, {{weekday}}', { weekday: weekdayText(day, lang) }) : weekdayText(day, lang)}</span></p>
        <button type="button" className={icon} disabled={!step.after} onClick={() => go(step.after!)} aria-label={step.after ? t('The day after with something: {{day}}', { day: name(step.after) }) : t('There is nothing after')} title={step.after ? name(step.after) : undefined}><ChevronRight size={18} aria-hidden /></button>
        <DayField day={day} today={m.today} label={t('Go to a day')} onDay={go} />
        <CopyLink of={{ kind: 'day', project: project.id, id: day }} name={name(day)} />
        {past && <button type="button" onClick={() => openWorkspace(`projects/${project.id}`)} className={link}>{t('Back to today')}</button>}
      </div>
      {blocked}
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_280px] items-start">
        <div className="min-w-0">
          <section data-testid="day-things">
            <h2 className="text-[17px] font-semibold">{past ? t('What happened that day') : t('What happened today')}</h2>
            {told.length ? <OfDay stands={built} day={day} key={day} m={m} project={project} things={told} models={models} />
              : things.length ? null
              : <p className={`mt-1.5 ${dim}`}>{hidden ? t('Nothing of what is turned on.') : unread.length ? t('Of what could be read, nothing is of that day.') : t('Nothing that is known here.')}{step.before && <> <button type="button" onClick={() => go(step.before!)} className={link}>{t('Go to the day before with something')}</button></>}</p>}
            {things.length > 0 && hidden > 0 && <p className={`mt-2 ${dim}`}>{many('{{n}} more is turned off in the line./{{n}} more are turned off in the line.', hidden)}</p>}
          </section>
          {kinds.includes('document') && <section data-testid="day-files" data-attach-host className="mt-6"><Suspense fallback={null}><Attached projectId={project.id} spot={{ to: 'day', id: day }} onAll={(path) => openWorkspace(path)} /></Suspense></section>}
          <section data-testid="day-state" className="mt-8">
            <h2 className="text-[17px] font-semibold">{past ? t('How it was at the end of that day') : t('How it is now')}</h2>
            <Open3D key={s.models.map((x) => x.d?.id).join()} project={project} models={s.models} past={past} />
            <AsItWas key={`${day} state`} project={project} s={s} built={built} onDay={go} />
          </section>
          {said}
        </div>
        <Line h={h} day={day} off={off} kinds={kinds} onOff={(g) => { const n = new Set(off); if (!n.delete(g)) n.add(g); setOff(n) }} onDay={go} />
      </div>
    </>
  )
}
