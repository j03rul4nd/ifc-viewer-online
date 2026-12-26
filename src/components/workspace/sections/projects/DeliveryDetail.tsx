// One delivery: does it meet what the project asks, what failed and where,
// and the file itself (kept in Files) to open in 3D or download.

import { Suspense, useEffect, useState } from 'react'
import { page } from '../../page'
import { useTranslation } from 'react-i18next'
import { issueMessage } from '../../../../lib/issue-message'
import { Danger, Dialog, Field, Primary, Quiet, inputClass, fmtInt, scoreColor } from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import { fmtBytes, type CdeFile } from '../../../../lib/workspace/cde/model'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { isOption } from '../../../../lib/workspace/projects/lines'
import { failing, isRequirement, latestIn, removeDelivery, ruleName, setDeliveryNote, streamOf, verdict, type Delivery, type Project, type StoredIssue } from '../../../../lib/workspace/projects/model'
import { loadLog, publishedIn } from '../../../../lib/workspace/projects/gate'
import { changeProjects, dropIssues, getFindings, keptFile } from '../../../../lib/workspace/projects/store'
import { openPrintable } from '../pro/pro-reports'
import { loadCompanyBrand } from '../../../../lib/brand/company-brand'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { openFor } from '../../../../lib/workspace/issues/model'
import NewIssue from '../issues/NewIssue'
import { goToIssue } from '../issues/shared'
import { IssueRows } from './Comparison'
import { deliveryReportHtml } from './report'
import { useJ } from './strings'
import { useRoundOn } from '../round/on'
import { dropRounds } from '../../../../lib/workspace/round/store'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { dropSiteModels, useProofCount } from '../../../../lib/evidence/store'
import { dropClashRuns } from '../../../../lib/workspace/round-clash/store'

const InSets = page(() => import('../site/InSets'))

export function VerdictLine({ project, d }: { project: Project; d: Delivery }) {
  const j = useJ()
  const v = verdict(project, d)
  if (v === 'unset') return null
  if (v === 'meets') return <p className="text-[13px] text-[var(--ok)]">{j('Meets the requirements')}</p>
  const why = [
    project.minScore !== null && d.score < project.minScore && j('Score below {{min}}', { min: project.minScore }),
    d.ids && d.ids.failed > 0 && j('IDS specifications not met: {{count}}', { count: d.ids.failed }),
  ].filter(Boolean).join(' · ')
  return <p className="text-[13px]"><span className="font-medium text-[var(--danger)]">{j('Does not meet the requirements')}</span><span className="text-[var(--text-dim)]"> · {why}</span></p>
}

export default function DeliveryDetail({ project, d, onClose, onView, onCompare }: { project: Project; d: Delivery; onClose: () => void; onView: (f: CdeFile) => void; /** With rounds, the comparison of two versions is here and not in the list. */ onCompare?: () => void }) {
  const tx = useTx(), j = useJ(), round = useRoundOn(), { t } = useTranslation('validation', { useSuspense: false })
  const [issues, setIssues] = useState<StoredIssue[] | null>(null)
  const [file, setFile] = useState<CdeFile | null | 'loading'>('loading')
  const [note, setNote] = useState(d.note ?? '')
  const [sure, setSure] = useState(false)
  const [failed, setFailed] = useState(false)
  const tracked = useIssues() ?? [], [making, setMaking] = useState<string | null>(null)
  // Work is about the newest file: an older delivery is a record.
  const current = latestIn(project, streamOf(d))?.id === d.id && !isOption(streamOf(d)) && !project.archived
  useEffect(() => {
    let live = true
    void getFindings(d.id).then((x) => { if (live) setIssues(x) })
    void keptFile(d.fileId).then((x) => { if (live) setFile(x) })
    return () => { live = false }
  }, [d.id, d.fileId])

  const download = async (f: CdeFile): Promise<void> => {
    const blob = await localCdeStore.getBlob(f.id)
    if (!blob) { setFile(null); return }
    const url = URL.createObjectURL(blob), a = document.createElement('a')
    a.href = url; a.download = f.name; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const saveNote = (): void => { if (note.trim() !== (d.note ?? '')) setFailed(!changeProjects((l) => setDeliveryNote(l, project.id, d.id, note))) }
  const photos = useProofCount(project.id)
  const remove = (): void => {
    if (!sure) { setSure(true); return }
    if (!changeProjects((l) => removeDelivery(l, project.id, d.id))) { setFailed(true); return }
    void dropIssues([d.id]); void dropRounds([d.id]); void dropClashRuns([d.id]); onClose()
    if (!round) void dropSiteModels([d.id])
    else void import('../round/again').then((m) => m.versionGone(project, d)).catch(() => undefined)
  }
  // The note as it is on screen, saved or not.
  const report = (): void => {
    // The brand from Settings, or none: never the sample studio on a client's report.
    const own = loadCompanyBrand(), brand = { studio: own?.name ?? '', logo: own?.logo ?? null }
    const pub = publishedIn(loadLog(), project, streamOf(d))
    openPrintable(deliveryReportHtml({ project, published: pub?.d.id === d.id ? pub.e : undefined, d: { ...d, note: note.trim() || undefined }, issues, brand, j, lang: wsLocale(), say: (m) => issueMessage(m, t) }), `${project.name} ${d.label}.html`)
  }
  const fails = failing(d)
  // One thing that fails: where, and the issue about it.
  const row = ([rule, n]: [string, number]) => {
    const t = openFor(tracked, project.id, rule), where = issues?.filter((i) => i.r === rule) ?? []
    return (
      <details key={rule} className="border-b border-[var(--border)]">
        <summary className="cursor-pointer py-2 min-h-[var(--tap,0px)] sm:min-h-0 text-[13px]"><span className="inline-flex w-[calc(100%-20px)] justify-between gap-4 align-top"><span className="min-w-0 [overflow-wrap:anywhere]">{ruleName(rule, wsLocale())}</span><span className={`tabular-nums ${isRequirement(rule) ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{fmtInt(n)}</span></span></summary>
        {issues && <div className="pb-2 pl-4">
          {current && <div className="py-1">{t ? <Quiet onClick={() => goToIssue(t.n)}>{j('Issue #{{n}}', { n: t.n })}</Quiet> : <Quiet onClick={() => { saveNote(); setMaking(rule) }}>{j('Create an issue')}</Quiet>}</div>}
          <IssueRows rows={where} max={50} oneRule /></div>}
      </details>
    )
  }

  if (making) return <NewIssue projects={[project]} issues={tracked} start={{ projectId: project.id, rule: making }} onClose={() => setMaking(null)} onCreated={() => setMaking(null)} />
  return (
    <Dialog size="lg" title={`${d.label} · ${d.fileName}`} onClose={() => { saveNote(); onClose() }}
      footer={<>
        <Quiet onClick={report}>{j('Report for the client')}</Quiet>
        {onCompare && <Quiet onClick={() => { saveNote(); onCompare() }}>{j('Compare')}</Quiet>}
        {file && file !== 'loading' && <><Quiet onClick={() => void download(file)}>{tx('Download')}</Quiet><Primary onClick={() => onView(file)}>{j('Open in 3D')}</Primary></>}
      </>}>
      {failed && <p role="alert" className="mb-3 text-[12.5px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
      <div className="flex items-baseline gap-3 flex-wrap">
        <span className="text-[30px] leading-none font-semibold tabular-nums" style={{ color: scoreColor(d.score) }}>{d.score}</span>
        <span className="text-[13px] text-[var(--text-dim)] tabular-nums">{j('Errors')} {fmtInt(d.errors)} · {j('Warnings')} {fmtInt(d.warnings)}</span>
      </div>
      <div className="mt-2"><VerdictLine project={project} d={d} /></div>
      <p className="mt-1 text-[12px] text-[var(--text-dim)]">{j('Checked on {{date}}', { date: new Date(d.at).toLocaleString(wsLocale(), { dateStyle: 'medium', timeStyle: 'short' }) })} · {fmtBytes(d.size, wsLocale())}</p>
      {file === null && <p className="mt-1 text-[12px] text-[var(--text-dim)]">{j('The file is no longer in Files. The record of the check stays.')}</p>}

      {d.ids && d.ids.failing.length > 0 && <><h3 className="mt-5 mb-1 text-[13px] font-medium">{j('IDS specifications not met: {{count}}', { count: d.ids.failed })}</h3>{fails.filter(([r]) => isRequirement(r)).map(row)}</>}
      <h3 className="mt-5 mb-1 text-[13px] font-medium">{j('Issues by rule')}</h3>
      {d.total === 0 ? <p className="text-[13px] text-[var(--text-dim)]">{j('No issues found.')}</p> : fails.filter(([r]) => !isRequirement(r)).map(row)}

      <Field label={j('Note')} className="mt-5"><textarea className={`${inputClass} !h-auto py-2`} rows={2} maxLength={500} value={note} placeholder={j('What changed in this version, who sent it…')} onChange={(e) => setNote(e.target.value)} onBlur={saveNote} /></Field>
      <p className="mt-4 text-[12px] text-[var(--text-dim)]">{j('File fingerprint (SHA-256)')}<span className="block font-mono text-[12px] text-[var(--text-faint)] break-all select-all">{d.sha256}</span></p>
      {/* Away from the buttons of every day. */}
      <div className="mt-5 pt-4 border-t border-[var(--border)] flex flex-wrap items-center gap-x-3 gap-y-2">
        {sure && photos > 0 && <span role="status" className="text-[13px] text-[var(--text-dim)]">{j('The photos and plans of the site stay in the project.')}</span>}
        <Danger onClick={remove}>{sure ? j('Press again to delete') : j('Delete this delivery')}</Danger>
        {sure && round && isSiteOn() && <Suspense fallback={null}><InSets project={project} d={d} /></Suspense>}
        {sure && <p role="status" className="flex-1 basis-[220px] text-[12.5px] text-[var(--text-dim)]">{j('This delivery and its score are removed. The IFC file stays in Files.')}</p>}
      </div>
    </Dialog>
  )
}
