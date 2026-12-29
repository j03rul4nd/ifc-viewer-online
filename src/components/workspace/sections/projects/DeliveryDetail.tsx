// One delivery: does it meet what the project asks, what failed and where,
// and the file itself (kept in Files) to open in 3D or download.

import { Suspense, useEffect, useRef, useState } from 'react'
import { bare, numOf } from '../../../../lib/workspace/share/number'
import { page } from '../../page'
import { CircleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { issueMessage } from '../../../../lib/issue-message'
import { Danger, Dialog, Field, Fold, Primary, Quiet, inputClass, fmtInt, scoreColor } from '../../ui'
import { NewerLine } from '../../together/Newer'
import { useTx, wsLocale } from '../../i18n'
import { fmtBytes, type CdeFile } from '../../../../lib/workspace/cde/model'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { decidedOn, isOption } from '../../../../lib/workspace/projects/lines'
import { longDay } from '../../dates'
import { Only, useMay } from '../../together/may'
import { failing, isRequirement, latestIn, removeDelivery, setDeliveryNote, streamOf, verdict, withRulesOfNow, type Delivery, type Project, type StoredIssue } from '../../../../lib/workspace/projects/model'
import { loadLog, publishedIn, versionDeleted } from '../../../../lib/workspace/projects/gate'
import { changeProjects, dropIssues, getFindings, keptFile } from '../../../../lib/workspace/projects/store'
import { openPrintable } from '../pro/pro-reports'
import { useBrandPaper } from '../brand/useBrandPaper'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { openFor } from '../../../../lib/workspace/issues/model'
import { openWorkspace } from '../MyChecklist'
import NewIssue from '../issues/NewIssue'
import { goToIssue } from '../issues/shared'
import { IssueRows } from './Comparison'
import { answerOf, deliveryReportHtml, saidBefore } from './report'
import { useJ } from './strings'
import { useRoundOn } from '../round/on'
import { useRuleTitle } from '../round/plain-rule'
import { useAgain } from '../round/again'
import Cover from '../../../covers/Cover'
import { dropRounds } from '../../../../lib/workspace/round/store'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { dropSiteModels, useProofCount } from '../../../../lib/evidence/store'
import { dropClashRuns } from '../../../../lib/workspace/round-clash/store'

const Attached = page(() => import('../../attach/Attached')), InSets = page(() => import('../site/InSets')), MoveTo = page(() => import('../round/OtherBuilding').then((m) => ({ default: m.MoveTo })), true)

export function VerdictLine({ project, d }: { project: Project; d: Delivery }) {
  const j = useJ(), round = useRoundOn(), v = verdict(project, d)
  // What it met were other rules: of the ones of now nothing is said.
  if (round && v !== 'unset' && !withRulesOfNow(project, d)) { const a = answerOf(project, d, j, wsLocale()); return <p className="text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]"><span className="font-medium text-[var(--text)]">{a.title}</span> · {a.lines[0]}</p> }
  const a = round && project.check.kind === 'ids' && d.ids ? answerOf(project, d, j, wsLocale()) : null
  if (a?.blind) return <p className="text-[13px] text-[var(--text-dim)]">{a.title}</p>
  if (v === 'unset') return null
  // Some rules found nothing to look at: the ones that are met are said by their number, and "it meets the requirements" is not.
  if (v === 'meets') return a?.title && a.lines.length > 1 ? <p className="text-[13px] text-[var(--text-dim)]"><span className="font-medium text-[var(--text)]">{a.title}</span> · {a.lines[1]}</p> : <p className="text-[13px] text-[var(--ok)]">{j('Meets the requirements')}</p>
  const why = [
    project.minScore !== null && d.score < project.minScore && j('Score below {{min}}', { min: project.minScore }),
    d.ids && d.ids.failed > 0 && j('Rules not met: {{count}}', { count: d.ids.failed }),
  ].filter(Boolean).join(' · ')
  return <p className="text-[13px]"><CircleAlert aria-hidden size={14} className="inline -mt-0.5 mr-1.5 text-[var(--danger)]" /><span className="font-medium">{j('Does not meet the requirements')}</span><span className="text-[var(--text-dim)]"> · {why}</span></p>
}

export default function DeliveryDetail({ project, d, onClose, onView, onCompare }: { project: Project; d: Delivery; onClose: () => void; onView: (f: CdeFile) => void; /** With rounds, the comparison of two versions is here and not in the list. */ onCompare?: () => void }) {
  const tx = useTx(), j = useJ(), round = useRoundOn(), { t } = useTranslation('validation', { useSuspense: false })
  const [issues, setIssues] = useState<StoredIssue[] | null>(null)
  const [file, setFile] = useState<CdeFile | null | 'loading'>('loading')
  const [note, setNote] = useState(d.note ?? '')
  const [sure, setSure] = useState(false)
  // What is lost has to be read before the second press: it was under the edge of the window, and part of it comes later.
  const foot = useRef<HTMLDivElement>(null)
  useEffect(() => { const el = foot.current; if (!sure || !el || typeof ResizeObserver === 'undefined') return; const o = new ResizeObserver(() => el.scrollIntoView({ block: 'end' })); o.observe(el); return () => o.disconnect() }, [sure])
  const [failed, setFailed] = useState(false)
  // The same words as the issue made of it, which is the next window.
  const ruleTitle = useRuleTitle()
  const tracked = useIssues() ?? [], [making, setMaking] = useState<string | null>(null)
  // Work is about the newest file: an older delivery is a record.
  const current = latestIn(project, streamOf(d))?.id === d.id && !isOption(streamOf(d)) && !project.archived
  useEffect(() => {
    let live = true
    void getFindings(d.id).then((x) => { if (live) setIssues(x) })
    void keptFile(d.fileId).then((x) => { if (live) setFile(x) })
    return () => { live = false }
  }, [d.id, d.fileId, d.checkKey])

  const download = async (f: CdeFile): Promise<void> => {
    const blob = await localCdeStore.getBlob(f.id)
    if (!blob) { setFile(null); return }
    const url = URL.createObjectURL(blob), a = document.createElement('a')
    a.href = url; a.download = f.name; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const { change: may } = useMay(project.id)
  const saveNote = (): void => { if (note.trim() !== (d.note ?? '')) setFailed(!changeProjects((l) => setDeliveryNote(l, project.id, d.id, note))) }
  const photos = useProofCount(project.id)
  const [going, setGoing] = useState(false)
  const remove = async (): Promise<void> => {
    if (!sure) { setSure(true); return }
    if (going) return
    // What was said to be built outlives the version it was said on.
    if (round) { setGoing(true); setFailed(false); const ok = await import('../../../../lib/workspace/round-built/gone').then((m) => m.keepBuilt(project, d)).catch(() => false); setGoing(false); if (!ok) { setFailed(true); return } }
    if (!changeProjects((l) => removeDelivery(l, project.id, d.id))) { setFailed(true); return }
    versionDeleted(project, d)
    void dropIssues([d.id]); void dropRounds([d.id]); void dropClashRuns([d.id]); onClose()
    if (!round) void dropSiteModels([d.id])
    else void import('../round/again').then((m) => m.versionGone(project, d)).catch(() => undefined)
  }
  // The brand from Settings, or none: never the sample studio on a client's report.
  const look = useBrandPaper({ doc: 'check', project, version: d.label })
  // The note as it is on screen, saved or not.
  const report = (): void => {
    const pub = publishedIn(loadLog(), project, streamOf(d))
    openPrintable(deliveryReportHtml({ round, project, published: pub?.d.id === d.id ? pub.e : undefined, d: { ...d, note: note.trim() || undefined }, issues, brand: look.brand, j, lang: wsLocale(), say: (m) => issueMessage(m, t), title: ruleTitle }), `${project.name} ${d.label}.html`)
  }
  // The last decision that has it in it. One that made it the current one goes with it, while nothing came after.
  const spoken = [...decidedOn(project, d)].sort((a, b) => a.end!.at.localeCompare(b.end!.at) || Number(a.end!.as === d.id) - Number(b.end!.as === d.id)).pop(), undoes = spoken?.end!.as === d.id && latestIn(project, streamOf(d))?.id === d.id
  const fails = failing(d), answer = round ? answerOf(project, d, j, wsLocale()) : null, past = round ? d.was?.[d.was.length - 1] : undefined, busy = useAgain(d.id) === 'working'
  // One thing that fails: where, and the issue about it.
  const row = ([rule, n]: [string, number]) => {
    const t = openFor(tracked, project.id, rule, { p: project, d }), where = issues?.filter((i) => i.r === rule) ?? []
    return (
      <details key={rule} className="border-b border-[var(--border)]">
        <summary className="cursor-pointer py-2 min-h-[var(--tap,0px)] sm:min-h-0 text-[13px]"><span className="inline-flex w-[calc(100%-20px)] justify-between gap-4 align-top"><span className="min-w-0 [overflow-wrap:anywhere]">{ruleTitle(rule)}</span><span className={`tabular-nums ${isRequirement(rule) ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{fmtInt(n)}</span></span></summary>
        {issues && <div className="pb-2 pl-4">
          {current && <div className="py-1">{t ? <Quiet onClick={() => goToIssue(t.guid)}>{bare(j('Issue #{{n}}', { n: numOf(t) }))}</Quiet> : <Quiet onClick={() => { saveNote(); setMaking(rule) }}>{j('Create an issue')}</Quiet>}</div>}
          <IssueRows rows={where} max={50} oneRule /></div>}
      </details>
    )
  }

  if (making) return <NewIssue projects={[project]} issues={tracked} start={{ projectId: project.id, rule: making, deliveryId: d.id }} onClose={() => setMaking(null)} onCreated={() => setMaking(null)} />
  return (
    <Dialog size="lg" title={`${d.label} · ${d.fileName}`} onClose={() => { saveNote(); onClose() }}
      footer={<>
        <Quiet onClick={report}>{round ? j('Report of the check') : j('Report for the client')}</Quiet>
        {onCompare && <Quiet onClick={() => { saveNote(); onCompare() }}>{j('Compare')}</Quiet>}
        {file && file !== 'loading' && <><Quiet onClick={() => void download(file)}>{tx('Download')}</Quiet><Primary onClick={() => onView(file)}>{j('Open in 3D')}</Primary></>}
      </>}>
      {failed && <p role="alert" className="mb-3 text-[12.5px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
      <NewerLine thing={{ kind: 'version', project: project.id, id: d.id }} className="mb-4" />
      {round && <div data-cover-card className="mb-4"><Cover of={{ kind: 'version', project, delivery: d }} className="sm:!aspect-[2/1]" turns lines={[streamOf(d) || project.discipline || 'IFC', d.label]} /></div>}
      {answer?.title && <div className="mb-3" data-testid="answer">
        <p className="text-[20px] font-semibold leading-tight [overflow-wrap:anywhere]" style={{ color: answer.other || answer.blind ? 'var(--text)' : answer.bad ? 'var(--danger)' : 'var(--ok)' }}>{answer.title}</p>
        {answer.lines.map((x) => <p key={x} className="mt-1 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{x}</p>)}
      </div>}
      {past && <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--text-dim)]"><span className="[overflow-wrap:anywhere]">{saidBefore(project, past, j, wsLocale())}</span>{!project.archived && !busy && <Quiet onClick={() => void import('../round/again').then((m) => m.checkBack(project.id, [d.id]))}>{j('Go back to that result')}</Quiet>}</div>}
      {answer?.title ? <p className="text-[12.5px] text-[var(--text-dim)]">{j('Health Score {{n}} of 100: it measures general faults of the file, such as empty names, lost pieces or repeated ones. It does not say if the rules of the project are met.', { n: d.score })} {j('Errors')} {fmtInt(d.errors)} · {j('Warnings')} {fmtInt(d.warnings)}</p> : <div className="flex items-baseline gap-3 flex-wrap">
        <span className="text-[30px] leading-none font-semibold tabular-nums" style={{ color: scoreColor(d.score) }}>{d.score}</span>
        <span className="text-[13px] text-[var(--text-dim)] tabular-nums">{j('Errors')} {fmtInt(d.errors)} · {j('Warnings')} {fmtInt(d.warnings)}</span>
        {round && <p className="basis-full text-[12.5px] text-[var(--text-dim)]">{j('It measures general faults of the file, such as empty names, lost pieces or repeated ones, from 0 to 100.')}</p>}
      </div>}
      {!answer?.other && !answer?.blind && <div className="mt-2"><VerdictLine project={project} d={d} /></div>}
      <p className="mt-1 text-[12px] text-[var(--text-dim)]">{j('Checked on {{date}}', { date: new Date(d.checked ?? d.at).toLocaleString(wsLocale(), { dateStyle: 'medium', timeStyle: 'short' }) })} · {fmtBytes(d.size, wsLocale())}</p>
      {file === null && <p className="mt-1 text-[12px] text-[var(--text-dim)]">{j('The file is no longer in Files. The record of the check stays.')}</p>}

      {d.ids && d.ids.failing.length > 0 && <><h3 className="mt-5 mb-1 text-[13px] font-medium">{j('Rules not met: {{count}}', { count: d.ids.failed })}</h3>{fails.filter(([r]) => isRequirement(r)).map(row)}</>}
      <h3 className="mt-5 mb-1 text-[13px] font-medium">{j('Issues by rule')}</h3>
      {d.total === 0 ? <p className="text-[13px] text-[var(--text-dim)]">{j('No issues found.')}</p> : fails.filter(([r]) => !isRequirement(r)).map(row)}

      <Only may={may}><Field label={j('Note')} className="mt-5"><textarea className={`${inputClass} !h-auto py-2`} rows={2} maxLength={500} value={note} placeholder={j('What changed in this version, who sent it…')} onChange={(e) => setNote(e.target.value)} onBlur={saveNote} /></Field></Only>
      {round && isSiteOn() && <div className="mt-5"><Suspense fallback={null}><Attached projectId={project.id} spot={{ to: 'version', id: d.id, name: [streamOf(d), d.label].filter(Boolean).join(' · ') }} onAll={(path) => { saveNote(); onClose(); openWorkspace(path) }} /></Suspense></div>}
      {round ? <div className="mt-4"><Fold label={j('File fingerprint (SHA-256)')}><p className="font-mono text-[12px] text-[var(--text-dim)] break-all select-all">{d.sha256}</p></Fold></div>
        : <p className="mt-4 text-[12px] text-[var(--text-dim)]">{j('File fingerprint (SHA-256)')}<span className="block font-mono text-[12px] text-[var(--text-faint)] break-all select-all">{d.sha256}</span></p>}
      {/* Away from the buttons of every day. */}
      <div ref={foot} className="mt-5 pt-4 border-t border-[var(--border)] flex flex-wrap items-center gap-x-3 gap-y-2">
        {sure && photos > 0 && <span role="status" className="text-[13px] text-[var(--text-dim)]">{j('The photos and plans of the site stay in the project.')}</span>}
        {round && !project.archived && <Suspense fallback={null}><MoveTo project={project} d={d} /></Suspense>}
        {may && <Danger onClick={() => void remove()}>{sure ? j('Press again to delete') : j('Delete this delivery')}</Danger>}
        {sure && round && isSiteOn() && <Suspense fallback={null}><InSets project={project} d={d} /></Suspense>}
        {sure && spoken && <p role="status" data-testid="decided-on" className="basis-full text-[13px] [overflow-wrap:anywhere]">{undoes ? j('It was chosen on {{date}}. If you delete it, that choice is taken back and its options are studied again.', { date: longDay(spoken.end!.at) }) : j('What was decided on {{date}} speaks of this version. It will go on saying {{label}}.', { date: longDay(spoken.end!.at), label: d.label })}</p>}
        {sure && <p role="status" className="flex-1 basis-[220px] text-[12.5px] text-[var(--text-dim)]">{j('This delivery and its score are removed. The IFC file stays in Files.')}</p>}
      </div>
    </Dialog>
  )
}
