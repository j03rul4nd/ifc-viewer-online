// Issues out to and in from any BCF tool.

import { useRef, useState } from 'react'
import { Dialog, Field, Primary, Quiet, Tabs, Toggle, fmtInt, inputClass } from '../../ui'
import { useTeamTx } from '../team/i18n'
import { useJ } from '../projects/strings'
import type { BcfExportVersion, BcfTopic } from '../../../../types'
import type { Project } from '../../../../lib/workspace/projects/model'
import { fromTopic, localDay, mergeTopic, type Issue } from '../../../../lib/workspace/issues/model'
import { changeIssues } from '../../../../lib/workspace/issues/store'
import { readBcf, writeBcf } from '../../../../lib/workspace/issues/bcf-file'
import { PersonField, saveBlob, usePerson } from './shared'

export function ExportBcf({ shown, all, tell, onClose }: { shown: readonly Issue[]; all: readonly Issue[]; /** As they are told to somebody else. */ tell: (l: readonly Issue[]) => Promise<readonly Issue[]>; onClose: () => void }) {
  const tt = useTeamTx(), j = useJ()
  const [ver, setVer] = useState<BcfExportVersion>('2.1')
  const [scope, setScope] = useState<'shown' | 'all'>(shown.length ? 'shown' : 'all')
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const list = scope === 'shown' ? shown : all
  const go = async (): Promise<void> => {
    setState('busy')
    try { saveBlob(`issues-${localDay()}.bcfzip`, await writeBcf(await tell(list), ver)); onClose() } catch { setState('failed') }
  }
  return (
    <Dialog title={tt('Export BCF')} onClose={onClose}
      footer={<><Quiet onClick={onClose}>{tt('Cancel')}</Quiet><Primary disabled={state === 'busy' || !list.length} onClick={() => void go()}>{tt('Export {{n}} issues', { n: list.length })}</Primary></>}>
      <div className="flex flex-col gap-4">
        <Field label={tt('BCF version')}><Tabs tabs={[{ id: '2.1' as const, label: 'BCF 2.1' }, { id: '3.0' as const, label: 'BCF 3.0' }]} value={ver} onChange={setVer} label={tt('BCF version')} /></Field>
        <Field label={tt('Which issues')}>
          <select className={inputClass} value={scope} onChange={(e) => setScope(e.target.value as 'shown' | 'all')}>
            <option value="shown">{tt('Only the {{n}} in the current list', { n: shown.length })}</option>
            <option value="all">{tt('All {{n}} issues', { n: all.length })}</option>
          </select>
        </Field>
        <p className="text-[12.5px] text-[var(--text-dim)]">{tt('Includes cameras, comments, status and due dates. Opens in BIMcollab, Solibri, Revit and any BCF tool.')}</p>
        {state === 'failed' && <p role="alert" className="text-[12.5px] text-[var(--danger)]">{j('The file could not be made. Try with fewer issues.')}</p>}
      </div>
    </Dialog>
  )
}

export function ImportBcf({ issues, projects, onClose, onDone }: { issues: readonly Issue[]; projects: readonly Project[]; onClose: () => void; onDone: () => void }) {
  const tt = useTeamTx(), j = useJ()
  const active = projects.filter((p) => !p.archived)
  const [file, setFile] = useState<{ name: string; version: string; topics: BcfTopic[] } | null>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'bad' | 'empty' | 'full'>('idle')
  const [projectId, setProjectId] = useState(active.length === 1 ? active[0].id : '')
  const [take, setTake] = useState(true)
  const [over, setOver] = useState(false)
  const [me, setMe] = usePerson()
  const [asked] = useState(!me)
  const input = useRef<HTMLInputElement>(null)
  const have = new Set(issues.map((i) => i.guid))
  const known = file?.topics.filter((t) => have.has(t.guid)).length ?? 0

  const read = async (f: File | undefined): Promise<void> => {
    if (!f) return
    setState('busy')
    try {
      const r = await readBcf(f)
      setFile(r.topics.length ? { name: f.name, ...r } : null); setState(r.topics.length ? 'idle' : 'empty')
    } catch { setFile(null); setState('bad') }
  }
  const add = async (): Promise<void> => {
    if (!file) return
    setState('busy')
    const pictures = Object.fromEntries(file.topics.flatMap((t) => t.viewpoints.flatMap((v) => (v.snapshotBase64 ? [[v.guid, v.snapshotBase64]] : []))))
    const topics = [...new Map(file.topics.map((t) => [t.guid, t])).values()]
    const ok = await changeIssues((l, next) => {
      const by = new Map(topics.map((t) => [t.guid, t])), here = new Set(l.map((i) => i.guid))
      return { pictures, issues: [...l.map((i) => { const t = by.get(i.guid); return t ? mergeTopic(i, t, me, take) : i }), ...topics.filter((t) => !here.has(t.guid)).map((t) => fromTopic(t, next(), me, projectId || undefined))] }
    })
    if (ok) onDone(); else setState('full')
  }
  return (
    <Dialog title={tt('Import BCF')} onClose={onClose}
      footer={<><Quiet onClick={onClose}>{tt('Cancel')}</Quiet>{file && <Primary disabled={state === 'busy' || !me.trim()} onClick={() => void add()}>{tt('Import {{n}} issues', { n: file.topics.length })}</Primary>}</>}>
      <div className="flex flex-col gap-4">
        <p className="text-[12.5px] text-[var(--text-dim)]">{tt('A .bcf or .bcfzip from BIMcollab, Solibri, Navisworks or another viewer. Versions 2.1 and 3.0.')}</p>
        <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void read(e.dataTransfer.files[0]) }}
          className={`w-full min-h-[84px] px-4 rounded-[10px] border border-dashed text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${over ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border-control)] hover:bg-[var(--surface-2)]'}`}>
          {state === 'busy' ? j('Reading…') : file ? <><span className="font-medium [overflow-wrap:anywhere]">{file.name}</span><span className="block text-[12.5px] text-[var(--text-dim)]">BCF {file.version} · {fmtInt(file.topics.length)}</span></> : j('Drop the BCF here or choose it')}
        </button>
        <input ref={input} id="bcf-file" type="file" accept=".bcf,.bcfzip,.zip" className="hidden" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = '' }} />
        {state === 'bad' && <p role="alert" className="text-[12.5px] text-[var(--danger)]">{j('This is not a BCF file we can read. Nothing was imported.')}</p>}
        {state === 'empty' && <p role="alert" className="text-[12.5px] text-[var(--danger)]">{j('This BCF has no issues inside.')}</p>}
        {state === 'full' && <p role="alert" className="text-[12.5px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
        {file && <>
          <p className="text-[13px]">{tt('{{n}} new issues, {{d}} already here (same GUID) will be updated, not duplicated.', { n: file.topics.length - known, d: known })}</p>
          {known > 0 && <div className="flex items-center gap-3"><p className="flex-1 text-[12.5px] text-[var(--text-dim)]">{j('For those already here, use the file’s status, assignee and dates. Off: only its comments and views are added.')}</p><Toggle label={j('Use the file’s status, assignee and dates')} checked={take} onChange={setTake} /></div>}
          {active.length > 0 && known < file.topics.length && (
            <Field label={j('Project')} hint={j('So they open in 3D over its newest file.')}>
              <select className={inputClass} value={projectId} onChange={(e) => setProjectId(e.target.value)}><option value="">{j('No project')}</option>{active.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            </Field>
          )}
          {asked && <PersonField me={me} setMe={setMe} />}
        </>}
      </div>
    </Dialog>
  )
}
