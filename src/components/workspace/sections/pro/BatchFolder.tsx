// N4 · Folder check in the browser (Pro, dark). Drop a folder or a zip, check
// every IFC with one profile, your own rules or an IDS, read one table, export
// CSV or BCF, and send a file to a project. The engine is the projects' one
// (lib/workspace/projects/check), one file at a time. Runs locally: no credits,
// nothing uploaded. Only the example folder has made-up results, and says so. Fixing one file at a time stays free in the
// viewer; this only links to it. The public fake door (BatchFolderDoor) is
// separate and unchanged.

import TooHigh from '../projects/TooHigh'
import { useEffect, useRef, useState } from 'react'
import { Panel, Primary, Quiet, Banner, DataList, Dot, Field, Dialog, inputClass, scoreColor, fmtInt } from '../../ui'
import { PRO_PROFILES, PASS_MARK, SAMPLE_FOLDER, SAMPLE_SKIPPED, MAX_FILES, MAX_TOTAL_MB, type BatchFile, type BatchStatus } from './pro-sample'
import { intake, realCsv, statusOf, summary, toBcf, toCsv, topRule, verdictOf } from './batch-export'
import { useP } from './pro-i18n'
import { autoFixable, batchReportHtml, bySeverity, openPrintable } from './pro-reports'
import { useBrand } from './brand-store'
import { TODAY } from './pro-sample'
import AddToProject from './AddToProject'
import CheckField from '../projects/CheckField'
import { checkName, minOf } from '../projects/ProjectForm'
import { useJ } from '../projects/strings'
import { wsLocale } from '../../i18n'
import { useRuleTitle } from '../round/plain-rule'
import { useBrandPaper } from '../brand/useBrandPaper'
import { BadZipError, dropped, folderItems, type FolderItem } from '../../../../lib/workspace/batch/intake'
import type { ProjectCheck } from '../../../../lib/workspace/projects/model'
import { useRoundOn } from '../round/on'
import { useW } from '../../clean/strings'
import { FunctionPicture } from '../../../covers/WhatItDoes'
import type { CheckResult } from '../../../../lib/workspace/projects/check'

interface Row { file: BatchFile; status: BatchStatus; item?: FolderItem; result?: CheckResult; where?: string }
/** Issues kept in memory for the whole folder; past this a file sent to a project is checked again. */
const MAX_KEPT = 200_000

function save(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function StatusCell({ s }: { s: BatchStatus }) {
  const p = useP()
  const map: Record<BatchStatus, [string, string]> = {
    pending: ['Waiting', 'var(--text-faint)'], checking: ['Checking…', 'var(--text)'], pass: ['Passes', 'var(--ok)'],
    fail: ['Fails', 'var(--danger)'], unreadable: ['Could not be read', 'var(--danger)'], cancelled: ['Cancelled', 'var(--text-faint)'],
  }
  const [label, color] = map[s]
  return <span className="inline-flex items-center gap-1.5 text-[12px] whitespace-nowrap" style={{ color: s === 'fail' || s === 'unreadable' ? color : 'var(--text)' }}><Dot color={color} />{p(label)}</span>
}

export default function BatchFolder({ own: real = false }: { /** Somebody with projects of their own: no made-up results next to them. */ own?: boolean } = {}) {
  const p = useP(), j = useJ(), round = useRoundOn(), w = useW(), ruleTitle = useRuleTitle()
  const sampleBrand = useBrand()
  const [check, setCheck] = useState<ProjectCheck>({ kind: 'profile', id: 'quality' })
  const [min, setMin] = useState(String(PASS_MARK))
  const [example, setExample] = useState(false)
  const [look, setLook] = useState<Row | null>(null)
  const [adding, setAdding] = useState<Row | null>(null)
  const ctl = useRef<AbortController | null>(null)
  const dir = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [skipped, setSkipped] = useState<string[]>([])
  const [overLimit, setOverLimit] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const [onlyFailing, setOnlyFailing] = useState(false)
  const [over, setOver] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => () => { clearTimeout(timer.current); ctl.current?.abort() }, [])

  // The example steps through its made-up results.
  useEffect(() => {
    if (!running || !example) return
    const i = rows.findIndex((r) => r.status === 'pending' || r.status === 'checking')
    if (i < 0) { setRunning(false); return }
    timer.current = setTimeout(() => {
      setRows((rs) => rs.map((r, k) => (k !== i ? r : r.status === 'pending' ? { ...r, status: 'checking' } : { ...r, status: statusOf(r.file) })))
    }, rows[i].status === 'pending' ? 120 : 260 + Math.min(rows[i].file.sizeMb, 90) * 4)
    return () => clearTimeout(timer.current)
  }, [running, rows, example])

  const startExample = () => {
    const res = intake(SAMPLE_FOLDER)
    setError(null); setSkipped(SAMPLE_SKIPPED); setOverLimit(false); setExample(true)
    setRows(res.accepted.map((file) => ({ file, status: 'pending' as BatchStatus })))
    setRunning(true)
  }

  /** One file at a time: two engines at once is how a tab runs out of memory. */
  async function run(items: FolderItem[]): Promise<void> {
    const c = new AbortController()
    ctl.current?.abort(); ctl.current = c
    const { hashFile, checkFile } = await import('../../../../lib/workspace/projects/check')
    const lowest = minOf(min) === null ? null : Math.min(100, minOf(min)!)
    let kept = 0
    for (const item of items) {
      if (c.signal.aborted) return
      const set = (patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.item === item ? { ...r, ...patch } : r)))
      set({ status: 'checking' })
      try {
        const { bytes, sha256 } = await hashFile(await item.open())
        const res = await checkFile({ name: item.name, bytes, sha256 }, check, { signal: c.signal })
        if (c.signal.aborted) return
        kept += res.issues.length
        const keep = kept <= MAX_KEPT
        set({
          status: verdictOf(res.file, lowest), file: { name: item.name, sizeMb: item.sizeMb, score: res.file.score, issues: res.file.total },
          // Without its issues a result still shows here, but a project needs them to compare.
          result: keep ? res : { file: { ...res.file, checkKey: '' }, issues: [] },
        })
      } catch {
        if (c.signal.aborted) return
        set({ status: 'unreadable', file: { name: item.name, sizeMb: item.sizeMb, unreadable: true } })
      }
    }
    setRunning(false)
  }

  const begin = async (get: () => Promise<Array<{ file: File; path?: string }>>) => {
    setError(null)
    try {
      const res = intake(await folderItems(await get()))
      setSkipped(res.skipped); setOverLimit(res.overLimit); setExample(false)
      if (res.accepted.length === 0) { setRows([]); setError(p('No IFC files in what you dropped. Drop .ifc files, a folder or a .zip.')); return }
      setRows(res.accepted.map((item) => ({ item, file: { name: item.name, sizeMb: item.sizeMb }, status: 'pending' as BatchStatus })))
      setRunning(true)
      await run(res.accepted)
    } catch (e) {
      setRows([]); setRunning(false)
      setError(e instanceof BadZipError ? p('{{name}} is damaged or not a zip. Nothing was checked.', { name: e.message }) : p('No IFC files in what you dropped. Drop .ifc files, a folder or a .zip.'))
    }
  }
  const fromInput = (el: HTMLInputElement) => {
    const files = Array.from(el.files ?? []).map((file) => ({ file }))
    el.value = ''
    if (files.length) void begin(async () => files)
  }

  const cancel = () => {
    clearTimeout(timer.current); ctl.current?.abort(); setRunning(false)
    setRows((rs) => rs.map((r) => (r.status === 'pending' || r.status === 'checking' ? { ...r, status: 'cancelled' } : r)))
  }
  const reset = () => { cancel(); setRows([]); setSkipped([]); setError(null); setOverLimit(false); setExample(false) }

  const done = rows.filter((r) => r.status !== 'pending' && r.status !== 'checking').length
  const s = summary(rows)
  // While running, rows stay in folder order; once done, worst first.
  const ordered = running ? rows : bySeverity(rows)
  const shown = onlyFailing ? ordered.filter((r) => r.status === 'fail' || r.status === 'unreadable') : ordered
  const firstThree = running ? [] : ordered.filter((r) => r.status === 'fail' || r.status === 'unreadable').slice(0, 3)
  const profile = example ? PRO_PROFILES[0] : checkName(check, j)
  const idsFailed = (r: Row) => r.result?.file.ids?.failed ?? 0
  /** The main problem in the reader's language: a rule, or the first IDS specification not met. */
  const worst = (r: Row): string => {
    if (!r.result) return r.file.worstRule ? p(r.file.worstRule) : ''
    const rule = topRule(r.result.file)
    return rule ? ruleTitle(rule) : r.result.file.ids?.failing[0]?.name ?? ''
  }
  const told = () => rows.filter((r) => r.status !== 'cancelled').map((r) => (r.item ? { ...r, file: { ...r.file, name: r.item.path, worstRule: worst(r) || undefined } } : r))
  const now = new Date().toISOString()
  const csv = () => example ? toCsv(told(), profile) : realCsv(told().map((r) => ({ path: r.file.name, sizeMb: r.file.sizeMb, status: r.status, worst: worst(r), file: r.result?.file ?? null })), profile)
  // The brand from Settings, or none: never the sample studio on a real report.
  const paper = useBrandPaper({ doc: 'check' })
  const brand = example ? sampleBrand : paper.brand
  const stamp = `${profile.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}`

  const how = (
      <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-4">
        <div className="sm:w-[300px]"><CheckField label={p('Check against')} value={check} disabled={running || rows.length > 0} onChange={setCheck} /></div>
        <Field help="min-score" label={j('Lowest score accepted')} hint={Number(min) > 100 ? <TooHigh value={min} /> : undefined} className="sm:w-[170px]">
          <input className={`${inputClass} tabular-nums`} inputMode="numeric" value={min} maxLength={3} disabled={running || rows.length > 0} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} />
        </Field>
      </div>
  )

  return (
    <div data-pro="batch-folder">
      {!round && how}

      {error && <Banner tone="danger" title={error} />}

      {rows.length === 0 ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const data = e.dataTransfer; void begin(() => dropped(data)) }}
          className="rounded-[10px] border border-dashed px-5 py-12 text-center transition-colors"
          style={{ borderColor: over ? 'var(--accent)' : 'var(--border-strong, var(--border))', background: over ? 'color-mix(in srgb, var(--accent) 6%, transparent)' : undefined }}>
          {round && <span className="block mx-auto mb-5 max-w-[320px]"><FunctionPicture id="jobs" small className="rounded-[10px] border border-[var(--border-subtle)]" /></span>}
          <p className="text-[14px] font-medium">{p('Drop a folder or a .zip of IFC files')}</p>
          <p className="text-[13px] text-[var(--text-dim)] mt-1 max-w-[460px] mx-auto">{round ? w('Up to {{files}} files and {{gb}} GB. You get one table.', { files: MAX_FILES, gb: MAX_TOTAL_MB / 1024 }) : p('Every file is checked with the same profile and you get one table. Up to {{files}} files and {{gb}} GB in total.', { files: MAX_FILES, gb: MAX_TOTAL_MB / 1024 })}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Primary onClick={() => dir.current?.click()}>{p('Choose a folder')}</Primary>
            <Quiet onClick={() => input.current?.click()}>{p('Choose files')}</Quiet>
            {!(round && real) && <Quiet onClick={startExample}>{p('Try the example folder')}</Quiet>}
          </div>
          <input ref={input} type="file" multiple accept=".ifc,.ifczip,.zip" className="hidden" aria-label={p('Choose files')} onChange={(e) => fromInput(e.target)} />
          <input ref={dir} type="file" multiple className="hidden" aria-label={p('Choose a folder')} {...{ webkitdirectory: '' }} onChange={(e) => fromInput(e.target)} />
          {round && <details className="mt-6 text-left max-w-[500px] mx-auto"><summary className="min-h-[44px] sm:min-h-[32px] cursor-pointer text-[13px] text-center text-[var(--text-dim)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{p('Check against')}: {checkName(check, j)}</summary><div className="mt-3">{how}</div></details>}
        </div>
      ) : (
        <>
          {example && <Banner tone="info" title={p('Example folder: the results are made up')}>{p('Check your own files to see real ones.')}</Banner>}
          {overLimit && <Banner tone="warn" title={p('Only the first {{files}} files or {{gb}} GB are checked', { files: MAX_FILES, gb: MAX_TOTAL_MB / 1024 })}>{p('Split the folder and run the rest afterwards.')}</Banner>}
          {skipped.length > 0 && <p className="mb-3 text-[12px] text-[var(--text-dim)]">{p('Skipped, not IFC ({{count}}): {{names}}', { count: skipped.length, names: skipped.join(', ') })}</p>}

          <Panel className="p-4 mb-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div className="min-w-[160px] flex-1">
                <p className="text-[12px] text-[var(--text-dim)]">{running ? p('Checking {{done}} of {{total}}', { done: Math.min(done + 1, rows.length), total: rows.length }) : p('{{done}} of {{total}} checked', { done, total: rows.length })}</p>
                <div className="mt-1.5 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={done}>
                  <div className="h-full bg-[var(--text-dim)]" style={{ width: `${(done / rows.length) * 100}%` }} />
                </div>
              </div>
              {[[p('Pass'), s.pass], [p('Fail'), s.fail], [p('Unreadable'), s.unreadable], [p('Average score'), s.avg || '—']].map(([k, v]) => (
                <div key={String(k)}><p className="text-[12px] text-[var(--text-dim)]">{k}</p><p className="text-[18px] font-semibold tabular-nums">{v}</p></div>
              ))}
            </div>
          </Panel>

          {firstThree.length > 0 && (
            <Panel className="p-4 mb-4">
              <p className="text-[13.5px] font-medium">{p('Start here')}</p>
              <ol className="mt-2 grid gap-2 sm:grid-cols-3">
                {firstThree.map((r, i) => (
                  <li key={r.item?.path ?? r.file.name} className="rounded-[8px] border border-[var(--border)] p-3">
                    <p className="text-[12px] text-[var(--text-faint)]">{i + 1}</p>
                    <p className="text-[13px] font-medium [overflow-wrap:anywhere]">{r.file.name}</p>
                    <p className="text-[12px] text-[var(--text-dim)] mt-0.5">{r.status === 'unreadable' ? p('Ask for it again: it can not be opened.') : p('{{rule}} · score {{score}}', { rule: worst(r) || '—', score: r.file.score })}</p>
                    {r.status === 'fail' && autoFixable(r.file) > 0 && <p className="text-[12px] mt-1" style={{ color: 'var(--ok)' }}>{p('~{{count}} fixed automatically, free', { count: autoFixable(r.file) })}</p>}
                  </li>
                ))}
              </ol>
            </Panel>
          )}

          <div className="flex flex-wrap items-center gap-2 mb-3">
            {running ? <Quiet onClick={cancel}>{p('Cancel')}</Quiet> : <>
              <Primary disabled={done === 0} onClick={() => save(`folder-check-${stamp}.csv`, csv(), 'text/csv')}>{p('Export CSV')}</Primary>
              <Quiet disabled={s.fail + s.unreadable === 0} onClick={() => save(`folder-check-${stamp}.bcf`, toBcf(told(), profile, example ? undefined : now), 'application/octet-stream')}>{p('Export BCF')}</Quiet>
              <Quiet disabled={done === 0} onClick={() => openPrintable(batchReportHtml(told(), profile, brand, p, example ? TODAY : new Date().toLocaleDateString(wsLocale())), `folder-report-${stamp}.html`)}>{p('Folder report with your logo')}</Quiet>
              <Quiet onClick={reset}>{p('Check another folder')}</Quiet>
            </>}
            <label className="sm:ml-auto inline-flex items-center gap-2 text-[12.5px] text-[var(--text-dim)] min-h-[32px]">
              <input type="checkbox" className="w-4 h-4 shrink-0 accent-[var(--accent)]" checked={onlyFailing} onChange={(e) => setOnlyFailing(e.target.checked)} />{p('Only files that fail')}
            </label>
          </div>

          <DataList
            rows={shown}
            rowKey={(r) => r.item?.path ?? r.file.name}
            primaryHeader={p('File')}
            primary={(r) => <><p className="font-medium [overflow-wrap:anywhere]">{r.file.name}</p><p className="text-[12px] text-[var(--text-faint)] [overflow-wrap:anywhere]">{fmtInt(r.file.sizeMb)} MB{r.item && r.item.path !== r.item.name && ` · ${r.item.path}`}</p>{r.where && <p className="text-[12px] text-[var(--ok)]">{p('In {{where}}', { where: r.where })}</p>}</>}
            columns={[
              { key: 'status', header: p('Status'), cell: (r) => <><StatusCell s={r.status} />{idsFailed(r) > 0 && <p className="text-[12px] text-[var(--text-faint)]">{j('Rules not met: {{count}}', { count: idsFailed(r) })}</p>}</> },
              { key: 'score', header: p('Score'), cell: (r) => (r.status === 'pass' || r.status === 'fail' ? <span className="font-semibold tabular-nums" style={{ color: scoreColor(r.file.score!) }}>{r.file.score}</span> : <span className="text-[var(--text-faint)]">—</span>) },
              { key: 'issues', header: p('Issues'), cell: (r) => (r.status === 'pass' || r.status === 'fail' ? <span className="tabular-nums">{fmtInt(r.file.issues!)}</span> : <span className="text-[var(--text-faint)]">—</span>) },
              { key: 'worst', header: p('Most frequent problem'), hideOnPhone: true, cell: (r) => <span className="text-[var(--text-dim)]">{r.status === 'unreadable' ? p('The file header or geometry is broken.') : ((r.status === 'pass' || r.status === 'fail') && worst(r)) || '—'}</span> },
            ]}
            actions={(r) => {
              if (r.status !== 'pass' && r.status !== 'fail') return null
              if (r.item) return <><Quiet onClick={() => setLook(r)}>{j('Details')}</Quiet>{!running && !r.where && <Quiet onClick={() => setAdding(r)}>{p('Add to a project')}</Quiet>}</>
              const n = autoFixable(r.file)
              return n > 0 ? <Quiet aria-label={p('Fix for free in the viewer: about {{count}} automatic fixes', { count: n })}>{p('Fix free · ~{{count}}', { count: n })}</Quiet> : <Quiet>{p('Open in viewer')}</Quiet>
            }}
          />
          {!running && s.fail > 0 && <p className="mt-3 text-[12px] text-[var(--text-dim)]">{p('To fix a file, open it in the viewer: “Fix all” there stays free, one file at a time.')}</p>}
        </>
      )}

      {look?.result && (
        <Dialog size="lg" title={look.file.name} onClose={() => setLook(null)}>
          <p className="text-[13px] text-[var(--text-dim)] tabular-nums"><span className="mr-3 text-[26px] font-semibold" style={{ color: scoreColor(look.result.file.score) }}>{look.result.file.score}</span>{j('Errors')} {fmtInt(look.result.file.errors)} · {j('Warnings')} {fmtInt(look.result.file.warnings)}</p>
          {(look.result.file.ids?.failing.length ?? 0) > 0 && <><h3 className="mt-4 mb-1 text-[13px] font-medium">{j('Rules not met: {{count}}', { count: idsFailed(look) })}</h3>
            <ul className="m-0 p-0 list-none text-[13px]">{look.result.file.ids!.failing.map((x, i) => <li key={i} className="flex justify-between gap-4 py-1.5 border-b border-[var(--border)]"><span className="min-w-0 [overflow-wrap:anywhere]">{x.name}</span><span className="tabular-nums text-[var(--danger)]">{fmtInt(x.failed)}</span></li>)}</ul></>}
          <h3 className="mt-4 mb-1 text-[13px] font-medium">{j('Issues by rule')}</h3>
          {look.result.file.total === 0 ? <p className="text-[13px] text-[var(--text-dim)]">{j('No issues found.')}</p>
            : <ul className="m-0 p-0 list-none text-[13px]">{Object.entries(look.result.file.byRule).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([rule, n]) => <li key={rule} className="flex justify-between gap-4 py-1.5 border-b border-[var(--border)]"><span>{ruleTitle(rule)}</span><span className="tabular-nums text-[var(--text-dim)]">{fmtInt(n)}</span></li>)}</ul>}
        </Dialog>
      )}
      {adding?.item && <AddToProject name={adding.file.name} open={adding.item.open} result={adding.result ?? null} check={check} min={minOf(min)} onClose={() => setAdding(null)}
        onDone={(where) => { const at = adding.item; setRows((rs) => rs.map((r) => (r.item === at ? { ...r, where } : r))); setAdding(null) }} />}
    </div>
  )
}
