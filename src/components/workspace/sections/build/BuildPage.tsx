// How it gets built: the page (docs/BUILD_TIMELINE.md, docs/JOB_IN_TIME.md). All
// the models that fit are on one bar; it is of use with the first one that has
// days. With none it says so in one line, with the two other ways to have them.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { tellRows, untellRows, type Telling } from '../../../../lib/evidence/rows'
import { isoDay, isoOf, type Day } from '../../../../lib/workspace/build/days'
import { isMoving, joined, partOf } from '../../../../lib/workspace/build/join'
import { movesOf } from '../../../../lib/workspace/build/plans'
import { daysId, type DaysSaid } from '../../../../lib/workspace/build/said'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { fileOf } from '../../../../lib/workspace/round/prepare'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { About as AboutWhat } from '../../../../lib/workspace/what/about'
import About from '../../groups/About'
import { Banner, Empty, Head, inputClass, Primary, Quiet, Skeleton } from '../../ui'
import { MenuItem } from '../../Pop'
import { page } from '../../page'
import { LookOnly } from '../../together/may'
import { useFiles } from '../round/review/files'
import { openWorkspace } from '../MyChecklist'
import { useR } from '../round/strings'
import Stage from './Stage'
import { useB } from './strings'
import { useJob, useSeats } from './useJob'
import { useLooks } from './useLooks'
import { NOW, usePlans } from './usePlans'
import type { Versus } from './versus'
import { wayText } from './ways-text'

const FromTable = page(() => import('./FromTable')), FromProperty = page(() => import('./FromProperty')), Plans = page(() => import('./Plans'))
const asked = (k: string): string => new URLSearchParams(location.search).get(k) ?? ''
/** `split`: each model keeps its own rows of a table that speaks of several. */
export type Kept = Array<{ stream: string; set: Partial<DaysSaid> }>

export default function BuildPage({ project }: { project: Project }) {
  const w = useB(), { t, many } = w, looks = useLooks(project.id), r = useR(), j = useJob(project), placed = useSeats(project, j.said), job = useMemo(() => joined(j.ones), [j.ones]), top = useRef<HTMLDivElement>(null)
  const files = useFiles(project, useMemo(() => j.ones.map((x) => x.delivery), [j.ones])), reading = j.rows.filter((x) => x.step === 'reading'), hasDays = j.ones.some((x) => x.shown), nothing = !reading.length && !!j.said
  const [adding, setAdding] = useState<'table' | 'property' | null>(null), [note, setNote] = useState<{ text: string; undo?: string } | null>(null)
  // With a schedule being looked through, what is brought is what counts.
  const save = async (l: Kept, text: string): Promise<boolean> => {
    if (looks) return false
    const id = await tellRows(project.id, loadPerson(), 'person', l.map(({ stream, set }) => ({ id: daysId(stream), kind: 'days', set: { ...set, stream } }) as Telling)).catch(() => null); if (id === null) return false
    for (const x of l) j.look(x.stream, ''); setAdding(null); setVersus(''); setNote({ text, undo: id }); return true
  }
  const [comparing, setComparing] = useState(false), [chosen, setChosen] = useState<string[]>([]), [other, setVersus] = useState(''), plans = usePlans(project, j, job, useMemo(() => [...chosen, other], [chosen, other]))
  const versus = useMemo<Versus | null>(() => { if (!other || !job.shown) return null; const o = plans.jobFor(other), a = typeof o === 'object' ? movesOf(o, job) : null, name = plans.lines.find((l) => l.key === other)?.name ?? ''; return typeof o === 'object' && o.shown && a ? { name, a, there: o.shown.build, file: o.f, job: o, older: other.startsWith('v:') || undefined } : null }, [other, job, plans])
  const compare = (): void => { setComparing(true); if (!chosen.length) setChosen(plans.lines.filter((l) => l.key !== NOW).slice(0, 1).map((l) => l.key)) }

  const [seen, setSeen] = useState<Day | null>(null), link = j.rows.length > 1 && j.rows.some((x) => !j.seen.has(x.stream)) ? j.rows.flatMap((x) => (j.seen.has(x.stream) ? [x.stream] : [])).join() : '', still = [...j.still].filter((s) => j.seen.has(s)).join()
  // A link carries the day and what is seen.
  const onDay = useCallback((x: Day) => { setSeen(x); const q = new URLSearchParams(location.search); if (q.get('view') !== 'days') return; const put = (k: string, v: string): void => { if (v) q.set(k, v); else q.delete(k) }; put('day', x > 3000 ? isoOf(x) : String(x)); if (link || q.has('see')) { put('see', link); if (link) q.delete('d') } put('still', still); const to = `${location.pathname}?${q}`; if (to !== `${location.pathname}${location.search}`) history.replaceState(history.state, '', to) }, [link, still])
  const [day0] = useState(() => { const x = asked('day'); return /^\d{1,4}$/.test(x) ? Number(x) : isoDay(x) })
  const blobOf = useCallback(async (id: string): Promise<Blob | null> => { const d = project.deliveries.find((x) => x.id === id); return d ? fileOf(d).catch(() => null) : null }, [project])
  const about = useCallback((i: number): AboutWhat => { const x = job.f.things[i], p = partOf(job.parts, i); return { kind: 'element', project, delivery: project.deliveries.find((d) => d.id === p.delivery)!, el: { g: x.g, n: x.n, c: x.c, storey: x.at || undefined, tag: x.tag || undefined } as Extract<AboutWhat, { kind: 'element' }>['el'] } }, [job, project])
  useEffect(() => { if (note && !note.undo) { const id = setTimeout(() => setNote(null), 6000); return () => clearTimeout(id) } }, [note])

  // A property and going back are of one model: of the only one in sight, or of the one that is chosen there.
  const inSight = j.rows.filter((x) => x.got && j.seen.has(x.stream)), clued = inSight.filter((x) => (x.got?.clues.length ?? 0) > 0), tabled = inSight.filter((x) => x.said?.from && x.said.from !== 'file'), [of, setOf] = useState(''), prop = clued.find((x) => x.stream === of) ?? clued[0]
  const menu = (close: () => void): React.ReactNode => <>
    {looks ? <p className="px-3 py-2 text-[12px] text-[var(--text-dim)]">{t('You can look at this project, not change it.')}</p> : <MenuItem onClick={() => { close(); setAdding('table') }}>{t('Bring the days from a table')}</MenuItem>}
    {!looks && clued.length > 0 && <MenuItem onClick={() => { close(); setAdding('property') }}>{t('Take them from a property')}</MenuItem>}
    {!looks && tabled.length > 0 && inSight.some((x) => x.ways.length > 0 && tabled.includes(x)) && <MenuItem onClick={() => { close(); void save(tabled.filter((x) => x.ways.length > 0).map((x) => ({ stream: x.stream, set: { from: 'file' } })), t('Now it shows the days of the file.')) }}>{t('Go back to the days of the file')}</MenuItem>}
    <MenuItem onClick={() => { close(); compare() }}>{t('Compare versions of the plan')}</MenuItem>
  </>
  const small = 'text-[13px] text-[var(--text-dim)]', one = j.rows.length === 1 ? j.rows[0] : null, its = one?.shown && one.shown !== 'ask' ? one.shown : null, gone = j.rows.filter((x) => j.seen.has(x.stream) && (x.step === 'gone' || x.step === 'broken')), via = useMemo(() => its?.build.pieces.reduce((n, x) => n + Number(x.via >= 0), 0) ?? 0, [its])
  return (
    <div ref={top} data-testid="build-page">
      <button type="button" onClick={() => openWorkspace(`projects/${project.id}`)} className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[34px] mb-1 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronLeft aria-hidden size={15} />{r('Back to the project')}</button>
      <Head title={t('How it gets built')} sub={project.name} icon />
      <LookOnly project={project.id} className="mb-4" />
      {!j.rows.length && <Empty title={t('First the model: here you will see it going up day by day.')} />}
      {note && <div className="mb-4"><Banner tone="ok" title={note.text} action={note.undo ? <Quiet onClick={() => { const id = note.undo!; void untellRows(project.id, id).then((ok) => { if (ok) setNote({ text: t('Undone.') }) }) }}>{t('Undo')}</Quiet> : undefined} /></div>}

      {adding === 'table' && job.parts.length > 0 && <FromTable job={job} onSave={save} onClose={() => setAdding(null)} />}
      {adding === 'property' && prop?.got && <>
        {clued.length > 1 && <label className={`mb-4 block ${small}`}>{t('Model')}<select value={prop.stream} onChange={(e) => setOf(e.target.value)} className={`${inputClass} mt-0.5 block !w-auto max-w-full`}>{clued.map((x) => <option key={x.stream} value={x.stream}>{x.name}</option>)}</select></label>}
        <FromProperty key={prop.stream} f={prop.got} onSave={(set, text) => save([{ stream: prop.stream, set }], text)} onClose={() => setAdding(null)} />
      </>}
      {!adding && j.rows.length > 0 && !hasDays && !nothing && <div role="status"><p className={`mb-3 ${small}`}>{reading.some((x) => x.share > 0) ? t('Looking for the days in the file… {{n}} %', { n: Math.round(Math.max(...reading.map((x) => x.share)) * 100) }) : t('Looking for the days in the file…')}{j.rows.length > 1 && reading.find((x) => x.share > 0) && ` ${reading.find((x) => x.share > 0)!.name}`}</p><Skeleton rows={4} /></div>}
      {!adding && nothing && !hasDays && j.rows.length > 0 && <>
        {one?.shown === 'ask' ? <div className="max-w-[60ch]">
          <p className="text-[15px] font-medium">{t('This file has several schedules for the same pieces, and it does not say which one is the good one.')}</p>
          <div className="mt-3 flex flex-wrap gap-2">{one.ways.map((x) => <Quiet key={x.key} className="!h-auto min-h-[44px] sm:min-h-[34px] !whitespace-normal" onClick={() => j.look(one.stream, x.key)}>{wayText(w, x, one.ways)}</Quiet>)}</div>
        </div> : gone.length && !inSight.length ? <Empty title={gone.some((x) => x.step === 'gone') ? t('The file is no longer in Files, so its days cannot be read.') : t('This file could not be read.')} />
          : <Empty title={j.rows.length > 1 ? t('None of these models says when each piece is built.') : t('This model does not say when each piece is built.')} body={looks ? t('You can look at this project, not change it.') : clued.length ? t('Bring a table with the days, or use a property of the pieces.') : t('Bring a table with the days: one column with the piece, and another one with its day.')}
            action={looks ? undefined : <><Primary onClick={() => setAdding('table')}>{t('Bring the days from a table')}</Primary>{clued.length > 0 && <Quiet onClick={() => setAdding('property')}>{t('Take them from a property')}</Quiet>}</>} />}
        {j.rows.length > 1 && <div className="mt-4"><About projectId={project.id} models={j.rows} value={j.seen} onChange={j.see} readOnly={looks} /></div>}
      </>}
      {/* While another table is looked at, the 3D waits behind: opening seven models again is a minute lost. */}
      {hasDays && <div hidden={!!adding}>
        <Stage looks={looks} key={`${j.epoch}|${job.shown?.names ? 'o' : 'd'}`} j={j} job={job} files={files} placed={placed} versus={versus} about={about} asked={seen ?? day0} onDay={onDay} project={project.name} projectId={project.id} menu={menu} onAlone={() => setVersus('')} planName={plans.lines[0].name} blobOf={blobOf} />
        {comparing && <Plans projectId={project.id} looks={looks} plans={plans} chosen={chosen} onChosen={(l) => { setChosen(l); if (other && !l.includes(other)) setVersus('') }} day={seen ?? job.first} against={other} onAgainst={(key) => { setVersus(key); if (key) top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }} onClose={() => { setComparing(false); setVersus('') }} onNote={(text, undo) => setNote({ text, undo })} />}
        {/* With several models each one says it in "What is seen". */}
        {its && isMoving(j.ones[0]) && <p className={`mt-2 ${small} [overflow-wrap:anywhere]`}>
          {its.from === 'table' ? t('The days come from the table {{name}}.', { name: its.label }) : its.from === 'property' ? its.names ? t('It is the order of {{name}}: the file gives no days.', { name: its.label }) : t('The days come from the property {{name}}.', { name: its.label }) : t('The days come from the tasks inside the file.')}
          {its.away > 0 && ` ${many('{{n}} of its pieces is not in this version./{{n}} of its pieces are not in this version.', its.away)}`}
          {its.build.inward && ` ${t('Its tasks only say which pieces they use, and that is taken as what they build.')}`}
          {via > 0 && ` ${many('{{n}} piece has the days of the whole it is part of./{{n}} pieces have the days of the whole they are part of.', via)}`}
          {its.build.idle > 0 && ` ${many('{{n}} task names no piece, so it is not seen./{{n}} tasks name no piece, so they are not seen.', its.build.idle)}`}
        </p>}
      </div>}
    </div>
  )
}
