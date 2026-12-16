// The keys a customer's own systems use. The server keeps only a fingerprint,
// so the full key is on screen once, right after it is made.
import { useState } from 'react'
import { paidApi, type ApiKeyRow } from '../../../lib/cloud/paid-client'
import { usePaidQuery } from '../../../hooks/usePaidQuery'
import { Banner, CopyField, DataList, Danger, Dialog, Quiet, SectionLabel } from '../ui'
import { useTx, wsLocale } from '../i18n'

export default function ApiKeys() {
  const tx = useTx()
  const q = usePaidQuery(() => paidApi.keys(), { keys: [] as ApiKeyRow[] })
  const [fresh, setFresh] = useState<string | null>(null)
  const [going, setGoing] = useState<ApiKeyRow | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const day = (iso: string | null) => iso ? new Intl.DateTimeFormat(wsLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)) : tx('Never')

  const create = async () => {
    setBusy(true); setError(null)
    const r = await paidApi.createKey()
    setBusy(false)
    if (!r.ok) { setError(r.error.code === 'quota_exceeded' ? tx('Your plan has no more keys. Revoke one you no longer use.') : r.error.message ?? r.error.code); return }
    setFresh(r.value.key); q.reload()
  }
  const revoke = async (k: ApiKeyRow) => {
    setBusy(true); setError(null)
    const r = await paidApi.revokeKey(k.id)
    setBusy(false); setGoing(null)
    if (!r.ok) setError(r.error.message ?? r.error.code)
    q.reload()
  }

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between gap-3 mb-3 [&_h2]:mb-0">
        <SectionLabel>{tx('API keys')}</SectionLabel>
        <Quiet disabled={busy || q.source !== 'live'} onClick={() => void create()}>{tx('Create key')}</Quiet>
      </div>
      {(error ?? q.error) && <p role="alert" className="mb-3 text-[12.5px] text-[var(--danger)]">{error ?? q.error?.message ?? q.error?.code}</p>}
      {fresh && (
        <Banner tone="ok" title={tx('Copy this key now: it is not shown again')} action={<Quiet onClick={() => setFresh(null)}>{tx('Close')}</Quiet>}>
          <div className="mt-2"><CopyField label={tx('API key')} value={fresh} /></div>
        </Banner>
      )}
      {q.source === 'live' && q.data.keys.length === 0
        ? <p className="text-[13px] text-[var(--text-dim)]">{tx('No keys yet. A key does what you can do here, and stops working if you leave the company.')}</p>
        : <DataList rows={q.data.keys} rowKey={(k) => k.id} primaryHeader={tx('Key')}
            primary={(k) => <code className="text-[12.5px]">{k.prefix}…</code>}
            columns={[
              { key: 'made', header: tx('Created on'), hideOnPhone: true, cell: (k) => <span className="text-[12.5px] text-[var(--text-dim)]">{day(k.created_at)}</span> },
              { key: 'used', header: tx('Last used'), cell: (k) => <span className="text-[12.5px] text-[var(--text-dim)]">{day(k.last_used_at)}</span> },
            ]}
            actions={(k) => <Quiet aria-label={`${tx('Revoke')} ${k.prefix}`} onClick={() => setGoing(k)}>{tx('Revoke')}</Quiet>} />}
      {going && (
        <Dialog title={tx('Revoke {{key}}?', { key: `${going.prefix}…` })} onClose={() => setGoing(null)}
          footer={<><Quiet onClick={() => setGoing(null)}>{tx('Cancel')}</Quiet><Danger disabled={busy} onClick={() => void revoke(going)}>{tx('Revoke')}</Danger></>}>
          <p className="text-[13px] text-[var(--text-dim)]">{tx('Anything using this key stops working right away. This cannot be undone.')}</p>
        </Dialog>
      )}
    </section>
  )
}
