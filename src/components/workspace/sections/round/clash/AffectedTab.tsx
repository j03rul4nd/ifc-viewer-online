// Who is affected by a version: for each of the others, what does not have what
// it had because of what changed here. The list on one side, each one in 3D on
// the other, and the same issues as the clashes.

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { page } from '../../../page'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Banner, Primary, Quiet, Skeleton, fmtInt } from '../../../ui'
import { wsLocale } from '../../../i18n'
import { fmtBytes } from '../../../../../lib/workspace/cde/model'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import { isOpen, type Issue } from '../../../../../lib/workspace/issues/model'
import { fitsOlder } from '../../../../../lib/workspace/round-affected/types'
import { looseSides } from '../../../../../lib/workspace/round-clash/place'
import { sidesOf } from '../../../../../lib/workspace/round-clash/run'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { goToIssue, statusText } from '../../issues/shared'
import { useTeamTx } from '../../team/i18n'
import Stage from '../Stage'
import { form, useR } from '../strings'
import { degrees } from '../../site/how'
import { sideText, useClashT } from '../viewer/clash-strings'
import type { ClashViewerHandle } from '../viewer/ClashViewer'
import { affectedBy, byWho, isClash, plainIssue, someOfGroup, toldOf, type Group } from './affected'
import { groupText, itemText, metres } from './affected-words'
import { Progress, SELF_3D, StaleNotice, naming, useFiles } from './ClashTab'
import CreateIssues from './CreateIssues'
import { createdText } from './issue-words'
import { clashes, useClashRun } from './session'
import { asSide, elementsOf, issuesOf, staleOf, type Held } from './view'
import { heldText } from './issue-words'
import { useC } from './strings'

const ClashSeats = page(() => import('../../site/ClashSeats'))
const ClashViewer = page(() => import('../viewer/ClashViewer'), true)
const NONE: Issue[] = [], PAGE = 12
const big = '!h-[44px] sm:!h-[34px]', ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

export default function AffectedTab({ project, d, slot, wide }: { project: Project; d: Delivery; /** Where the 3D goes. */ slot: HTMLElement | null; wide: boolean }) {
  const c = useC(), tr = useClashT(), r = useR(), tt = useTeamTx(), { run, job, jobId, signs, placed } = useClashRun(project, d.id), issues = useIssues() ?? NONE
  const a = affectedBy(run, d.id), told = useMemo(() => (run && a ? toldOf(run, a) : null), [run, a]), files = useFiles(told?.run, project)
  const who = useMemo(() => byWho(told?.groups ?? []), [told]), texts = useMemo(() => new Map((told?.groups ?? []).map((g) => [g.id, groupText(g, c, tr)])), [told, c, tr])
  const about = useMemo(() => {
    if (!told) return new Map<string, Held>()
    const l = issuesOf({ ...told.run, causes: told.groups.filter(isClash) }, issues), out = new Map(l)
    for (const g of told.groups) if (!isClash(g)) { const issue = plainIssue(elementsOf(told.run, g), project.id, issues), of = g.clashes.length; out.set(g.id, { by: issue ? [{ issue, n: of }] : [], of, rest: issue ? [] : g.clashes }) }
    return out
  }, [told, issues, project.id])
  const [chosen, setChosen] = useState<string | null>(null), [at, setAt] = useState(0), [full, setFull] = useState(false), [open3d, setOpen3d] = useState(false), [all, setAll] = useState<ReadonlySet<number>>(new Set())
  const [making, setMaking] = useState<Group[] | null>(null), [said, setSaid] = useState(''), viewer = useRef<ClashViewerHandle>(null), opener = useRef<HTMLElement | null>(null), head = useRef<HTMLHeadingElement>(null)
  const group = told?.groups.find((g) => g.id === chosen), clash = group?.clashes[at] ?? null
  const size = files ? Math.max(0, ...Object.values(files).map((f) => f?.size ?? 0)) : 0, can3d = !!files && Object.values(files).some(Boolean), auto = wide && can3d && size <= SELF_3D && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  const close = useCallback(() => { setFull(false); opener.current?.focus() }, [])
  const first = who[0]?.groups[0]?.id
  useEffect(() => { setChosen(null); setAt(0); setAll(new Set()) }, [run])
  // On a big screen the first is there without asking.
  useEffect(() => { if (!wide || chosen || !first || !files) return; const t = setTimeout(() => { setChosen(first); if (auto) setOpen3d(true) }, 300); return () => clearTimeout(t) }, [wide, chosen, first, files, auto])

  if (job && job.state !== 'failed') return <Progress job={job} onStop={() => clashes.stop(jobId)} />
  if (run === undefined) return <Skeleton rows={3} />
  const missing = (run?.notChecked ?? []).map(({ side, why }) => c(why === 'no-file' ? 'The file of {{name}} is not in this browser.' : why === 'too-big' ? '{{name}} is too big for this computer.' : why === 'units' ? '{{name}} is not of its real size, so it was not measured: its unit of length is wrong.' : '{{name}} could not be read.', { name: side.fileName }))
  // This very version could not be measured: looking again would say the same.
  if (run && !a && run.notChecked.some((x) => x.side.deliveryId === d.id)) return <Banner tone="warn" title={c('Nobody has looked yet at who is affected by this version')}>{missing.map((x) => <span key={x} className="block">{x}</span>)}</Banner>
  if (!run || !a || !told) return (
    <div data-testid="affected-start">
      {job?.state === 'failed' && <Banner tone="warn" title={c('The clashes could not be looked for')}>{c('Close other tabs and try again.')}</Banner>}
      <p className="text-[15px] font-medium">{c('Nobody has looked yet at who is affected by this version')}</p>
      <Primary className={`mt-3 ${big}`} onClick={() => clashes.start(project, d.id)}>{c('See who is affected')}</Primary>
    </div>
  )

  const old = run.sides.length, by = sideText(run, a.d, tr), name = (k: number): string => `${k !== old ? sideText(run, k, tr) : /* Known by its file: the version before had another one. */ by === run.sides[a.d].fileName ? a.from.fileName : by} ${told.run.sides[k].label}`, m = (v: number): string => metres(v, tr.lang)
  const n = who.reduce((x, w) => x + w.n, 0), solved = a.counts.reduce((x, k) => x + k.solved, 0), finish = a.counts.reduce((x, k) => x + (k.finish ?? 0), 0), loose = looseSides(run, a.d), doubt = !!run.notChecked.length || loose.out.length + loose.unsure.length > 0
  /** It moved, and today they all fit, or somebody who looked said so: there is nothing to warn of. */
  const seated = !!run.seats?.length && run.seats.every((s) => s.ok)
  const wholeText = (): string => (a.whole?.turn ? c('All of {{side}} has turned {{deg}}', { side: whole.side, deg: degrees(a.whole.turn, tr.lang) }) : c('All of {{side}} has moved {{d}}', whole)), whole = { side: sideText(run, a.d, tr), d: m(Math.hypot(...(a.whole?.by ?? [0]))) }
  const choose = (id: string): void => {
    opener.current = document.activeElement as HTMLElement | null
    if (id !== chosen) { setChosen(id); setAt(0) }
    if (!wide || auto) setOpen3d(true)
    setFull(true)
  }
  const now = sidesOf(project, d.id).map(asSide(project)), stale = staleOf(run, now, signs)
  /** What nobody has yet: a row can be half in an issue. Measured with a model in another place, it is not given to anybody. */
  const left = (g: Group): Group[] => { const { rest } = about.get(g.id)!; return rest.length && !placed ? [someOfGroup(told.run, g, rest)] : [] }
  const link = (i: Issue, n: number, of: number) => <button key={i.guid} type="button" onClick={() => goToIssue(i.guid)} className={`inline-flex items-center min-h-[44px] sm:min-h-[28px] rounded-[6px] text-[13px] text-[var(--accent-text)] hover:underline ${ring}`}>{heldText(c, i, n, of)}{!isOpen(i) && ` · ${statusText(tt, i.status)}`}{i.assignee && ` · ${i.assignee}`}</button>
  const arrow = `w-11 h-11 sm:w-8 sm:h-8 shrink-0 grid place-items-center rounded-[6px] hover:bg-[var(--surface-2)] disabled:opacity-40 ${ring}`
  if (a.failed) return <Banner tone="warn" title={c('Not everything was measured')}>{c(a.failed === 'no-file' ? 'It could not be compared with {{b}}: its file is not in this browser.' : a.failed === 'too-big' ? 'It could not be compared with {{b}}: both together are too big for this computer.' : 'It could not be compared with {{b}}: it could not be read.', { b: name(old) })}</Banner>

  return (
    <div data-testid="affected-tab">
      {stale.length > 0 && <StaleNotice list={stale} name={naming(run, now, tr)} onAgain={() => clashes.start(project, d.id)} />}
      <h2 ref={head} tabIndex={-1} className="text-[15px] font-semibold tracking-[-0.01em] outline-none">{n ? form(c('{{n}} element of the others is affected/{{n}} elements of the others are affected', { n: fmtInt(n) }), n, tr.lang) : a.whole ? wholeText() : doubt ? c('Nobody seems affected, but not everything could be looked at') : c('Nobody is affected')}</h2>
      <p className="mt-0.5 mb-3 text-[13px] text-[var(--text-dim)]">{c('{{a}} compared with {{b}}', { a: name(a.d), b: name(old) })}{solved > 0 && ` · ${form(c('{{n}} crossing that was there is solved/{{n}} crossings that were there are solved', { n: fmtInt(solved) }), solved, tr.lang)}`}</p>
      {a.whole && (seated ? <p data-testid="affected-seated" className="mb-3 text-[13px]">{n > 0 && `${wholeText()}. `}{c('As they are now, the models are in their place.')}{n > 0 && ` ${c('Below is only what changed besides that.')}`}</p>
        : <Banner tone="warn" title={n ? wholeText() : c('If the others have not moved too, nothing is where it was with them.')}>{n > 0 && <>{c('If the others have not moved too, nothing is where it was with them.')} {c('Below is only what changed besides that.')}</>}</Banner>)}
      {missing.length > 0 && <Banner tone="warn" title={c('Not everything was measured')}>{missing.map((x) => <span key={x} className="block">{x}</span>)}</Banner>}
      {run.seats && <Suspense fallback={null}><ClashSeats run={run} name={(s) => sideText(run, run.sides.indexOf(s), tr)} lang={wsLocale()} /></Suspense>}
      {fitsOlder(a, run.sides).map((f) => <p key={f.stream} data-testid="affected-clue" className="mb-3 text-[13px]">{c('A clue: {{a}} seems to have been drawn over {{b}}. {{n}} crossings are new and {{m}} were solved.', { a: name(run.sides.findIndex((s) => s.stream === f.stream)), b: name(old), n: fmtInt(f.broke), m: fmtInt(f.solved) })}</p>)}
      <p role="status" className="mb-2 text-[13px] text-[var(--text-dim)] empty:hidden">{said}</p>
      {who.map(({ x, groups, n: k }) => {
        const free = groups.flatMap(left), shown = all.has(x) ? groups : groups.slice(0, PAGE)
        return (
          <section key={x} aria-label={name(x)} className="mb-6" data-testid={`affected-${run.sides[x].stream}`}>
            <div className="flex items-center gap-3 min-h-[44px] sm:min-h-[36px]">
              <h3 className="flex-1 min-w-0 text-[15px] font-semibold [overflow-wrap:anywhere]">{name(x)} <span className="font-normal tabular-nums text-[var(--text-dim)]">{fmtInt(k)}</span></h3>
              {free.length > 1 && <Quiet className={big} onClick={() => setMaking(free)}>{c('Create {{n}} issues', { n: fmtInt(free.length) })}</Quiet>}
            </div>
            <ul className="border-t border-[var(--border)]">
              {shown.map((g) => {
                const t = texts.get(g.id)!, h = about.get(g.id)!, sel = chosen === g.id
                return (
                  <li key={g.id} className={`border-b border-[var(--border)] ${sel ? 'bg-[var(--chosen,var(--surface-2))]' : ''}`}>
                    <button type="button" data-cause={g.id} aria-pressed={sel} onClick={() => choose(g.id)} className={`block w-full min-h-[44px] py-2.5 px-3 text-left rounded-[6px] ${ring} focus-visible:-outline-offset-2`}>
                      <span className="block text-[15px] font-medium [overflow-wrap:anywhere]">{t.title}</span>
                      <span className="block mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere] empty:hidden">{[t.why, g.storeys.length < 4 && g.storeys.join(', ')].filter(Boolean).join(' · ')}</span>
                    </button>
                    {h.by.length > 0 && <div className="-mt-1.5 pb-1 px-3 flex flex-wrap gap-x-4">{h.by.map((x) => link(x.issue, x.n, h.of))}</div>}
                  </li>
                )
              })}
            </ul>
            {groups.length > shown.length && <button type="button" onClick={() => setAll((s) => new Set(s).add(x))} className={`min-h-[44px] sm:min-h-[34px] pr-3 text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{r('Show more ({{n}})', { n: fmtInt(groups.length - shown.length) })}</button>}
          </section>
        )
      })}
      {slot && who.length > 0 && createPortal(
        <Stage testId="affected-3d" mounted={!!group} full={full} wide={wide} onClose={close} idle={<span />}>
          {group && (
            <div className="flex-1 min-h-0 flex flex-col">
              <p className="lg:hidden pb-1 text-[15px] font-medium [overflow-wrap:anywhere]">{texts.get(group.id)!.title}</p>
              <div className="flex items-center gap-1 pb-2">
                {group.clashes.length > 1 && <>
                  <button type="button" className={`${arrow} -ml-2`} disabled={at === 0} onClick={() => setAt(at - 1)} aria-label={c('Previous crossing')}><ChevronLeft aria-hidden size={17} /></button>
                  <span role="status" className="text-[13px] tabular-nums text-[var(--text-dim)] whitespace-nowrap">{c('{{n}} of {{of}}', { n: fmtInt(at + 1), of: fmtInt(group.clashes.length) })}</span>
                  <button type="button" className={arrow} disabled={at === group.clashes.length - 1} onClick={() => setAt(at + 1)} aria-label={c('Next crossing')}><ChevronRight aria-hidden size={17} /></button>
                </>}
                <p className="flex-1 min-w-0 text-[13px] text-[var(--text-dim)]" data-testid="affected-measure">{itemText(group.items[at], c, tr)}</p>
                {left(group).map((x) => <Quiet key={x.id} className={big} onClick={() => setMaking([x])}>{x.clashes.length < group.clashes.length ? c('Create issue with the rest ({{n}})', { n: fmtInt(x.clashes.length) }) : c('Create issue')}</Quiet>)}
              </div>
              {open3d && files ? <Suspense fallback={<div className="flex-1" aria-busy="true" />}><ClashViewer ref={viewer} run={told.run} files={files} clash={clash} className="flex-1" /></Suspense>
                : <div className="flex-1 grid place-items-center rounded-[8px] border border-[var(--border)] p-6 text-center">{can3d ? <Quiet className={big} onClick={() => setOpen3d(true)}>{r('See in 3D')}{size > SELF_3D && ` · ${fmtBytes(size, wsLocale())}`}</Quiet> : <span className="text-[13px] text-[var(--text-dim)]">{r('The file of this version is not in this browser, so it cannot be seen in 3D.')}</span>}</div>}
            </div>
          )}
        </Stage>, slot)}
      {finish > 0 && <p className="text-[13px] text-[var(--text-dim)]">{c('Finishes that only stopped touching: {{n}}', { n: fmtInt(finish) })}</p>}
      {making && <CreateIssues run={told.run} causes={making} texts={new Map(making.map((g) => [g.id, groupText(g, c, tr)]))} sides={c('{{a}} compared with {{b}}', { a: name(a.d), b: name(old) })} issues={issues} onScreen={making.length === 1 && clash !== null && making[0].clashes.includes(clash) ? clash : null}
        plain={(x) => !isClash(x as Group)} real={old} shoot={(k) => viewer.current?.shoot(k) ?? Promise.resolve(undefined)} onClose={() => setMaking(null)}
        onDone={(done) => { setMaking(null); setSaid(createdText(c, tr.lang, done)); setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) head.current?.focus() }, 50) }} />}
    </div>
  )
}
