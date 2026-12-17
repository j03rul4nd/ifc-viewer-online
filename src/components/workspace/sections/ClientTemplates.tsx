// ─── Workflows: client templates ─────────────────────────────────────────────
// One bundle per client: requirement register (IDS rules included), gate
// checks, checklist and workflow. A new one is proposed from what the user
// brings (IDS, EIR PDF, Excel/CSV list or an earlier template); it can be
// duplicated for another client, copied as text, compared with another and
// pasted part by part. Starting a project from it loads the register into
// /delivery/, starts the workflow and creates the project checklist.

import { useEffect, useMemo, useState } from 'react'
import { Copy, Trash2 } from 'lucide-react'
import { Dialog, Field, Panel, Primary, Quiet, SectionLabel, inputClass } from '../ui'
import { useTx, type Tx } from '../i18n'
import {
  buildClientTemplate, diffTemplates, duplicateTemplate, parseTemplateText, pasteParts, registerOf, templateToText, workflowOf,
  PARTS, type ClientTemplate, type Part, type SourceKind, type TemplateInputs,
} from '../../../lib/workspace-workflows/client-templates'
import type { GateCheck } from '../../../lib/quality-gate/gate'
import { startRun } from '../../../lib/workspace-workflows/runner'
import { newId, type Checklist } from '../../../lib/workspace-workflows/checklists'
import { loadClientTemplates, loadLists, loadRuns, saveClientTemplates, saveLists, saveRuns, STORE_EVENT } from '../../../lib/workspace-workflows/store'
import { loadRegister, REGISTER_EVENT, saveRegister } from '../../../lib/tender/register-store'
import { ME } from './MyChecklist'

export function gateLabel(c: GateCheck, tx: Tx): string {
  switch (c.kind) {
    case 'min_score': return tx('Health Score of at least {{n}}', { n: c.min })
    case 'ids_pass': return tx('Every IDS requirement passes')
    case 'naming': return tx('File names follow the naming convention')
    case 'clash_max': return tx('At most {{n}} open clashes', { n: c.max })
    case 'rule_max': return c.ruleId === 'RULE_DUPLICATE_GUID' && c.max === 0 ? tx('No duplicate GUIDs') : tx('{{rule}} fails at most {{n}} times', { rule: c.ruleId, n: c.max })
  }
}

const sourceLabel = (s: SourceKind, tx: Tx) => ({ ids: tx('IDS'), pdf: tx('EIR PDF'), sheet: tx('Excel list'), template: tx('Earlier template') })[s]
const partLabel = (p: Part, tx: Tx) => ({ records: tx('Requirements'), gate: tx('Quality gate'), checklist: tx('Checklist'), steps: tx('Workflow steps') })[p]

function useClientTemplates() {
  const [list, set] = useState<ClientTemplate[]>(() => loadClientTemplates())
  useEffect(() => {
    const on = () => set(loadClientTemplates())
    addEventListener(STORE_EVENT, on); addEventListener('storage', on)
    return () => { removeEventListener(STORE_EVENT, on); removeEventListener('storage', on) }
  }, [])
  return [list, (v: ClientTemplate[]) => { set(v); saveClientTemplates(v) }] as const
}

/** Reads what the user dropped, by type; everything stays in the browser. */
async function readInputs(files: File[]): Promise<TemplateInputs> {
  const inp: Required<Omit<TemplateInputs, 'base'>> = { ids: [], pdf: [], sheet: [] }
  for (const f of files) {
    const n = f.name.toLowerCase()
    if (n.endsWith('.ids') || n.endsWith('.xml')) inp.ids.push({ xml: await f.text(), name: f.name })
    else if (n.endsWith('.pdf')) {
      const { pdfPagesText } = await import('../../../lib/tender/pdf-text')
      inp.pdf.push({ pages: await pdfPagesText(new Uint8Array(await f.arrayBuffer())), name: f.name })
    } else if (n.endsWith('.xlsx') || n.endsWith('.xls')) {
      const { xlsxRows } = await import('../../../lib/tender/sheet')
      inp.sheet.push({ rows: await xlsxRows(new Uint8Array(await f.arrayBuffer())), name: f.name })
    } else {
      const { parseDelimited } = await import('../../../lib/tender/sheet')
      inp.sheet.push({ rows: parseDelimited(await f.text()), name: f.name })
    }
  }
  return inp
}

function Counts({ t }: { t: ClientTemplate }) {
  const tx = useTx()
  const rules = t.records.filter((r) => r.method.kind === 'ids').length
  return (
    <p className="m-0 text-[12px] text-[var(--text-dim)]">
      {tx('{{n}} requirements ({{rules}} IDS rules) · {{checks}} gate checks · {{items}} checklist items · {{steps}} steps',
        { n: t.records.length, rules, checks: t.gate.length, items: t.checklist.length, steps: t.steps.length })}
    </p>
  )
}

function Preview({ t, warnings }: { t: ClientTemplate; warnings: string[] }) {
  const tx = useTx()
  return (
    <div className="mt-3 rounded-[8px] bg-[var(--surface-2)] p-3">
      <p className="m-0 text-[12.5px] font-medium">{tx('Proposed workflow')}</p>
      <ol className="mt-1.5 mb-2 pl-4 list-decimal text-[12.5px] text-[var(--text-dim)]">{t.steps.map((s) => <li key={s.id}>{tx(s.title)}</li>)}</ol>
      <Counts t={t} />
      {t.gate.length > 0 && <p className="m-0 mt-1 text-[12px] text-[var(--text-faint)]">{t.gate.map((c) => gateLabel(c, tx)).join(' · ')}</p>}
      {warnings.length > 0 && <p className="m-0 mt-2 text-[12px] text-[var(--warn)]">{tx('Could not read: {{files}}', { files: warnings.join(', ') })}</p>}
    </div>
  )
}

function NewTemplate({ list, onSave, onClose }: { list: ClientTemplate[]; onSave: (t: ClientTemplate) => void; onClose: () => void }) {
  const tx = useTx()
  const [name, setName] = useState('')
  const [client, setClient] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [base, setBase] = useState('')
  const [busy, setBusy] = useState(false)
  const [proposal, setProposal] = useState<{ template: ClientTemplate; warnings: string[] } | null>(null)
  const propose = async () => {
    setBusy(true)
    try {
      const inp = await readInputs(files)
      const b = list.find((t) => t.id === base)
      setProposal(buildClientTemplate(name, client, { ...inp, ...(b ? { base: b } : {}) }))
    } finally { setBusy(false) }
  }
  useEffect(() => { setProposal(null) }, [files, base])
  return (
    <Dialog title={tx('New client template')} onClose={onClose} size="lg"
      footer={<><Quiet onClick={onClose}>{tx('Cancel')}</Quiet>
        {proposal ? <Primary onClick={() => onSave({ ...proposal.template, name: name.trim() || proposal.template.name, client: client.trim() })}>{tx('Save template')}</Primary>
          : <Primary disabled={busy || !client.trim()} onClick={propose}>{busy ? tx('Reading…') : tx('Propose')}</Primary>}</>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={tx('Client')}><input className={inputClass} value={client} onChange={(e) => setClient(e.target.value)} autoFocus /></Field>
        <Field label={tx('Template name')}><input className={inputClass} value={name} placeholder={client} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={tx('What the client gave you')} className="sm:col-span-2" hint={tx('IDS, EIR PDF, Excel or CSV requirement list. Read in this browser; nothing is uploaded.')}>
          <input type="file" multiple accept=".ids,.xml,.pdf,.xlsx,.xls,.csv,.tsv,.txt" className="text-[13px]" onChange={(e) => setFiles([...(e.target.files ?? [])])} />
        </Field>
        <Field label={tx('Start from an earlier template')} className="sm:col-span-2">
          <select className={inputClass} value={base} onChange={(e) => setBase(e.target.value)}>
            <option value="">{tx('None')}</option>
            {list.map((t) => <option key={t.id} value={t.id}>{t.name} · {t.client}</option>)}
          </select>
        </Field>
      </div>
      {proposal && <Preview t={proposal.template} warnings={proposal.warnings} />}
    </Dialog>
  )
}

function StartProject({ t, onDone, onClose }: { t: ClientTemplate; onDone: () => void; onClose: () => void }) {
  const tx = useTx()
  const existing = useMemo(() => loadRegister(), [])
  const [project, setProject] = useState('')
  const [loadReg, setLoadReg] = useState(!existing || existing.records.length === 0)
  const start = () => {
    const title = `${t.client} · ${project.trim()}`
    if (loadReg) { saveRegister(registerOf(t, title)); dispatchEvent(new Event(REGISTER_EVENT)) }
    saveRuns([startRun({ ...workflowOf(t), title }), ...loadRuns()])
    const list: Checklist = { id: newId('l'), title, scope: 'project', items: t.checklist.map((c) => ({ id: newId('i'), text: tx(c.text), done: false, assignee: c.assignee ? ME : undefined })) }
    saveLists([...(loadLists() ?? []), list])
    onDone()
  }
  return (
    <Dialog title={tx('Start a project from this template')} onClose={onClose}
      footer={<><Quiet onClick={onClose}>{tx('Cancel')}</Quiet><Primary disabled={!project.trim()} onClick={start}>{tx('Start the project')}</Primary></>}>
      <Field label={tx('Project')}><input className={inputClass} value={project} onChange={(e) => setProject(e.target.value)} autoFocus /></Field>
      <label className="mt-3 flex items-start gap-2 text-[13px]">
        <input type="checkbox" className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" checked={loadReg} onChange={(e) => setLoadReg(e.target.checked)} />
        <span>{tx('Load its {{n}} requirements and gate checks into the register in /delivery/', { n: t.records.length })}
          {existing && existing.records.length > 0 && <span className="block text-[12px] text-[var(--warn)]">{tx('This replaces the register already in this browser ({{n}} requirements). Export it first if you need it.', { n: existing.records.length })}</span>}
        </span>
      </label>
      <p className="mt-3 text-[12px] text-[var(--text-faint)]">{tx('The workflow starts and the project checklist is created. Everything stays in this browser.')}</p>
    </Dialog>
  )
}

function Compare({ t, list, onApply, onClose }: { t: ClientTemplate; list: ClientTemplate[]; onApply: (t: ClientTemplate) => void; onClose: () => void }) {
  const tx = useTx()
  const others = list.filter((o) => o.id !== t.id)
  const [otherId, setOtherId] = useState(others[0]?.id ?? '')
  const [take, setTake] = useState<Set<Part>>(new Set())
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const other = others.find((o) => o.id === otherId)
  const diff = other ? diffTemplates(t, other) : null
  return (
    <Dialog title={tx('Compare and paste')} onClose={onClose} size="lg"
      footer={<><Quiet onClick={onClose}>{tx('Cancel')}</Quiet><Primary disabled={!other || take.size === 0} onClick={() => onApply(pasteParts(t, other!, [...take], mode))}>{tx('Paste into {{name}}', { name: t.name })}</Primary></>}>
      {others.length === 0 ? <p className="text-[13px] text-[var(--text-dim)]">{tx('Save or paste another template to compare with.')}</p> : <>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tx('Compare with')}><select className={inputClass} value={otherId} onChange={(e) => { setOtherId(e.target.value); setTake(new Set()) }}>
            {others.map((o) => <option key={o.id} value={o.id}>{o.name} · {o.client}</option>)}
          </select></Field>
          <Field label={tx('How to paste')}><select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="merge">{tx('Add what is missing, keep the rest')}</option>
            <option value="replace">{tx('Replace with the other template’s')}</option>
          </select></Field>
        </div>
        {diff && <ul className="mt-4 rounded-[10px] border border-[var(--border)] divide-y divide-[var(--border)]">
          {PARTS.map((p) => {
            const d = diff[p]
            const lines = [...d.added.map((x) => ['+', x]), ...d.removed.map((x) => ['−', x]), ...d.changed.map((x) => ['~', x])]
            return (
              <li key={p} className="px-4 py-3">
                <label className="flex items-center gap-2 text-[13px] font-medium">
                  <input type="checkbox" className="w-4 h-4 shrink-0 accent-[var(--accent)]" checked={take.has(p)} onChange={() => setTake((s) => { const n = new Set(s); if (n.has(p)) n.delete(p); else n.add(p); return n })} />
                  {partLabel(p, tx)}
                  <span className="font-normal text-[12px] text-[var(--text-faint)]">{tx('{{added}} only there · {{removed}} only here · {{changed}} different', { added: d.added.length, removed: d.removed.length, changed: d.changed.length })}</span>
                </label>
                {lines.length > 0 && <ul className="mt-1.5 pl-6 text-[12px] text-[var(--text-dim)]">
                  {lines.slice(0, 6).map(([k, x], i) => <li key={i} className="[overflow-wrap:anywhere]"><span className="tabular-nums text-[var(--text-faint)]">{k}</span> {p === 'steps' || p === 'checklist' ? tx(x) : x}</li>)}
                  {lines.length > 6 && <li className="text-[var(--text-faint)]">{tx('{{n}} more', { n: lines.length - 6 })}</li>}
                </ul>}
              </li>
            )
          })}
        </ul>}
      </>}
    </Dialog>
  )
}

export default function ClientTemplates({ onStarted }: { onStarted: () => void }) {
  const tx = useTx()
  const [list, setList] = useClientTemplates()
  const [creating, setCreating] = useState(false)
  const [starting, setStarting] = useState<ClientTemplate | null>(null)
  const [dup, setDup] = useState<{ t: ClientTemplate; client: string } | null>(null)
  const [comparing, setComparing] = useState<ClientTemplate | null>(null)
  const [pasting, setPasting] = useState<string | null>(null)
  const [copied, setCopied] = useState('')
  const pasted = pasting ? parseTemplateText(pasting) : null
  const copy = async (t: ClientTemplate) => { try { await navigator.clipboard.writeText(templateToText(t)); setCopied(t.id) } catch { /* clipboard blocked: nothing to do */ } }
  const replace = (n: ClientTemplate) => setList(list.map((x) => (x.id === n.id ? n : x)))

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p className="m-0 flex-1 min-w-[240px] text-[13px] text-[var(--text-dim)]">{tx('What you agree with each client, in one place: requirements and IDS rules, quality gate, checklist and workflow. Bring their IDS, EIR or Excel list and the workflow is proposed for you.')}</p>
        <div className="flex gap-2">
          <Quiet onClick={() => setPasting('')}>{tx('Paste a template')}</Quiet>
          <Primary onClick={() => setCreating(true)}>{tx('New client template')}</Primary>
        </div>
      </div>
      <SectionLabel>{tx('Client templates')}</SectionLabel>
      {list.length === 0
        ? <Panel className="p-4"><p className="m-0 text-[13px] text-[var(--text-dim)]">{tx('No client templates yet. Start with the IDS or requirement list of your next client.')}</p></Panel>
        : <div className="grid gap-3 lg:grid-cols-2">
            {list.map((t) => (
              <Panel key={t.id} className="p-4 flex flex-col gap-2 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="m-0 text-[14px] font-medium [overflow-wrap:anywhere]">{t.name}</p>
                    <p className="m-0 text-[12px] text-[var(--text-faint)]">{t.client}{t.sources.length > 0 && ` · ${t.sources.map((s) => sourceLabel(s, tx)).join(', ')}`}</p>
                  </div>
                  <button type="button" aria-label={tx('Delete template')} onClick={() => setList(list.filter((x) => x.id !== t.id))} className="shrink-0 text-[var(--text-faint)] hover:text-[var(--danger)] grid place-items-center w-[40px] h-[40px] sm:w-[28px] sm:h-[28px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><Trash2 size={14} aria-hidden /></button>
                </div>
                <Counts t={t} />
                <div className="flex flex-wrap gap-2 mt-1">
                  <Primary onClick={() => setStarting(t)}>{tx('Start a project')}</Primary>
                  <Quiet onClick={() => setDup({ t, client: '' })}>{tx('Duplicate for another client')}</Quiet>
                  <Quiet onClick={() => setComparing(t)}>{tx('Compare and paste')}</Quiet>
                  <Quiet onClick={() => copy(t)}><Copy size={13} aria-hidden /> {copied === t.id ? tx('Copied') : tx('Copy')}</Quiet>
                </div>
              </Panel>
            ))}
          </div>}

      {creating && <NewTemplate list={list} onClose={() => setCreating(false)} onSave={(t) => { setList([t, ...list]); setCreating(false) }} />}
      {starting && <StartProject t={starting} onClose={() => setStarting(null)} onDone={() => { setStarting(null); onStarted() }} />}
      {comparing && <Compare t={comparing} list={list} onClose={() => setComparing(null)} onApply={(n) => { replace(n); setComparing(null) }} />}
      {dup && (
        <Dialog title={tx('Duplicate for another client')} onClose={() => setDup(null)}
          footer={<><Quiet onClick={() => setDup(null)}>{tx('Cancel')}</Quiet><Primary disabled={!dup.client.trim()} onClick={() => { setList([duplicateTemplate(dup.t, dup.client), ...list]); setDup(null) }}>{tx('Duplicate')}</Primary></>}>
          <Field label={tx('Client')}><input className={inputClass} value={dup.client} onChange={(e) => setDup({ ...dup, client: e.target.value })} autoFocus /></Field>
          <p className="mt-2 text-[12px] text-[var(--text-faint)]">{tx('Everything is copied. Adjust it afterwards, or compare it with another template.')}</p>
        </Dialog>
      )}
      {pasting !== null && (
        <Dialog title={tx('Paste a template')} onClose={() => setPasting(null)}
          footer={<><Quiet onClick={() => setPasting(null)}>{tx('Cancel')}</Quiet><Primary disabled={!pasted} onClick={() => { setList([pasted!, ...list]); setPasting(null) }}>{tx('Add template')}</Primary></>}>
          <Field label={tx('Template text')} hint={tx('Copied from another workspace or browser with “Copy”.')}>
            <textarea className={`${inputClass} !h-[160px] py-2 font-mono text-[12px]`} value={pasting} onChange={(e) => setPasting(e.target.value)} autoFocus />
          </Field>
          {pasting.trim() && !pasted && <p className="mt-2 text-[12px] text-[var(--warn)]">{tx('This is not a client template.')}</p>}
          {pasted && <p className="mt-2 text-[12px] text-[var(--text-dim)]">{pasted.name} · {pasted.client}</p>}
        </Dialog>
      )}
    </>
  )
}
