// Certificates issued from this browser, with the server's word on each one.

import { useMemo, useState } from 'react'
import { Banner, DataList, Field, Primary, Quiet, inputClass, scoreColor } from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import { addByLink, forgetIssued, recheck, signedDocument, type IssuedCert, type Outcome } from '../../../../lib/certify/issued'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { useJ } from '../projects/strings'

const PROBLEM: Record<Exclude<Outcome, 'ok'>, string> = {
  'not-a-link': 'This is not a certificate link. It ends in a code of 64 characters.',
  missing: 'The server has no certificate with this code.',
  offline: 'The certificate server did not answer. Try again in a moment.',
  'no-room': 'Not saved: this browser has no storage left. Delete an old project or free some space.',
}

export function AddByLink() {
  const j = useJ()
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState<Outcome | null>(null)
  const add = async (): Promise<void> => {
    setBusy(true); setOut(null)
    const r = await addByLink(link, location.origin)
    setBusy(false); setOut(r)
    if (r === 'ok') setLink('')
  }
  return (
    <form className="mt-5" onSubmit={(e) => { e.preventDefault(); if (link.trim() && !busy) void add() }}>
      <Field label={j('Add a certificate by its link')} hint={<span role="status" className={out && out !== 'ok' ? 'text-[var(--danger)]' : ''}>{out === 'ok' ? j('Added.') : out ? j(PROBLEM[out]) : j('For certificates issued before, or on another computer.')}</span>}>
        <div className="flex gap-2">
          <input id="cert-link" className={inputClass} value={link} onChange={(e) => { setLink(e.target.value); setOut(null) }} placeholder="https://www.ifcvieweronline.eu/verify/…" autoComplete="off" spellCheck={false} />
          <Primary type="submit" disabled={!link.trim() || busy}>{busy ? j('Looking…') : j('Add')}</Primary>
        </div>
      </Field>
    </form>
  )
}

export function SampleNote() {
  const j = useJ()
  return <Banner tone="info" title={j('Sample certificates')}>{j('Yours appear here when you issue one: in the viewer, validate a model and choose Export, Certificate.')}</Banner>
}

export default function RealCertificates({ certs }: { certs: IssuedCert[] }) {
  const tx = useTx(), j = useJ()
  const projects = useProjects()
  const [copied, setCopied] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [sure, setSure] = useState<string | null>(null)
  // Same file, same fingerprint: that is how a certificate finds its delivery.
  const where = useMemo(() => {
    const m = new Map<string, { project: string; file: string }>()
    for (const p of projects) for (const d of p.deliveries) m.set(d.sha256, { project: `${p.name} · ${d.label}`, file: d.fileName })
    return m
  }, [projects])

  const check = async (): Promise<void> => {
    setBusy(true); setMsg(null)
    const r = await recheck()
    setBusy(false); setMsg(r.offline ? j(PROBLEM.offline) : j('Checked with the server: {{n}}.', { n: r.checked }))
  }
  const copy = async (c: IssuedCert): Promise<void> => {
    try { await navigator.clipboard.writeText(c.url); setCopied(c.hash); setTimeout(() => setCopied(null), 1500) } catch { setMsg(c.url) }
  }
  const download = async (c: IssuedCert): Promise<void> => {
    const doc = await signedDocument(c.hash)
    if (!doc) { setMsg(j(PROBLEM.offline)); return }
    const url = URL.createObjectURL(new Blob([doc], { type: 'application/json' })), a = document.createElement('a')
    a.href = url; a.download = `ifc-certificate-${c.hash.slice(0, 12)}.json`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const forget = (c: IssuedCert): void => { if (sure !== c.hash) { setSure(c.hash); return } forgetIssued(c.hash); setSure(null) }

  return (
    <div data-testid="real-certificates">
      <div className="mb-3 flex items-center gap-3">
        <p role="status" className="flex-1 min-w-0 text-[12.5px] text-[var(--text-dim)] break-words">{msg ?? j('This list is kept in this browser. The certificates are on the server.')}</p>
        <Quiet disabled={busy} onClick={() => void check()}>{busy ? j('Checking…') : j('Check all now')}</Quiet>
      </div>
      <DataList tour="cert-list" rows={certs} rowKey={(c) => c.hash} primaryHeader={tx('Certificate')}
        rowClassName={(c) => (c.status === 'valid' ? '' : 'text-[var(--text-faint)]')}
        primary={(c) => {
          const d = where.get(c.fileHash)
          return <><p className="font-medium break-all">{c.file ?? d?.file ?? j('File name not known')}</p><p className="text-[11.5px] text-[var(--text-faint)]">{[new Date(c.at).toLocaleDateString(wsLocale()), d?.project].filter(Boolean).join(' · ')}</p></>
        }}
        columns={[
          { key: 'score', header: tx('Score'), cell: (c) => <span className="tabular-nums font-semibold" style={{ color: c.status === 'valid' ? scoreColor(c.score) : undefined }}>{c.score}</span> },
          { key: 'hash', header: tx('SHA-256'), hideOnPhone: true, desktopOnly: true, cell: (c) => <span className="font-mono text-[12px]" title={c.fileHash}>{c.fileHash.slice(0, 12)}…</span> },
          { key: 'status', header: tx('Status'), cell: (c) => (c.status === 'valid' ? tx('Valid') : c.status === 'revoked' ? tx('Revoked') : j('Not on the server')) },
        ]}
        actions={(c) => (
          <>
            <Quiet onClick={() => void copy(c)}>{copied === c.hash ? tx('Copied') : tx('Copy link')}</Quiet>
            <Quiet onClick={() => window.open(c.url, '_blank', 'noopener')}>{tx('Open')}</Quiet>
            {c.status !== 'missing' && <Quiet onClick={() => void download(c)}>{tx('Download')}</Quiet>}
            <Quiet onClick={() => forget(c)}>{sure === c.hash ? j('Press again') : j('Take off the list')}</Quiet>
          </>
        )} />
    </div>
  )
}
