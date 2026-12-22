// Apps built with the SDK. Two lists: the ones this workspace registered (their
// client id is public, so it stays on screen) and the ones with access to it.
// Shown only with VITE_FEATURE_SDK_CONNECT=true.
import { useState } from 'react'
import { paidApi, type ApiConnection, type ApiSdkApp } from '../../../lib/cloud/paid-client'
import { usePaidQuery } from '../../../hooks/usePaidQuery'
import { CopyField, DataList, Danger, Dialog, Field, Quiet, SectionLabel, inputClass } from '../ui'
import { useTx, wsLocale } from '../i18n'

type Draft = { id: string | null; name: string; uris: string }

export default function ConnectedApps() {
  const tx = useTx()
  const apps = usePaidQuery(() => paidApi.sdkApps(), { apps: [] as ApiSdkApp[] })
  const links = usePaidQuery(() => paidApi.connections(), { connections: [] as ApiConnection[] })
  const [draft, setDraft] = useState<Draft | null>(null)
  const [going, setGoing] = useState<{ title: string; text: string; run: () => ReturnType<typeof paidApi.deleteSdkApp> } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const day = (iso: string | null) => iso ? new Intl.DateTimeFormat(wsLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)) : tx('Never')

  const save = async () => {
    if (!draft) return
    setBusy(true); setError(null)
    const body = { name: draft.name.trim(), redirect_uris: draft.uris.split('\n').map((u) => u.trim()).filter(Boolean) }
    const r = await (draft.id ? paidApi.updateSdkApp(draft.id, body) : paidApi.createSdkApp(body))
    setBusy(false)
    if (!r.ok) { setError(r.error.code === 'invalid_payload' ? tx('Give it a name and at least one address. Addresses start with https://, or http://localhost while you develop, and cannot contain # or *.') : r.error.message ?? r.error.code); return }
    setDraft(null); apps.reload()
  }
  const remove = async () => {
    if (!going) return
    setBusy(true)
    const r = await going.run()
    setBusy(false); setGoing(null)
    if (!r.ok) setError(r.error.message ?? r.error.code)
    apps.reload(); links.reload()
  }

  return (
    <>
      <section className="mb-8">
        <div className="flex items-center justify-between gap-3 mb-3 [&_h2]:mb-0">
          <SectionLabel>{tx('Your apps')}</SectionLabel>
          <Quiet disabled={busy || apps.source !== 'live'} onClick={() => { setError(null); setDraft({ id: null, name: '', uris: '' }) }}>{tx('Register an app')}</Quiet>
        </div>
        {error && !draft && <p role="alert" className="mb-3 text-[13px] text-[var(--danger)]">{error}</p>}
        {apps.data.apps.length === 0
          ? <p className="text-[13px] text-[var(--text-dim)]">{tx('Building something with the SDK? Register it here to let people sign in with their IFC Viewer Online account and use their models in it.')}</p>
          : <DataList rows={apps.data.apps} rowKey={(a) => a.id} primaryHeader={tx('App')}
              primary={(a) => <div className="min-w-0"><p className="text-[14px] font-medium">{a.name}</p><p className="mt-0.5 text-[13px] text-[var(--text-dim)] break-all">{a.origins.join(' · ')}</p></div>}
              columns={[{ key: 'id', header: tx('Client id'), cell: (a) => <CopyField label={tx('Client id')} value={a.client_id} /> }]}
              actions={(a) => <>
                <Quiet aria-label={`${tx('Edit')} ${a.name}`} onClick={() => { setError(null); setDraft({ id: a.id, name: a.name, uris: a.redirect_uris.join('\n') }) }}>{tx('Edit')}</Quiet>
                <Quiet aria-label={`${tx('Delete')} ${a.name}`} onClick={() => setGoing({ title: tx('Delete {{name}}?', { name: a.name }), text: tx('Everybody who connected it loses the connection right away. This cannot be undone.'), run: () => paidApi.deleteSdkApp(a.id) })}>{tx('Delete')}</Quiet>
              </>} />}
      </section>
      <section className="mb-8">
        <SectionLabel>{tx('Apps with access to your models')}</SectionLabel>
        {links.data.connections.length === 0
          ? <p className="text-[13px] text-[var(--text-dim)]">{tx('None. When you connect an app it appears here, and here you take the access back.')}</p>
          : <DataList rows={links.data.connections} rowKey={(a) => a.app_id} primaryHeader={tx('App')}
              primary={(a) => <div className="min-w-0"><p className="text-[14px] font-medium">{a.name}</p><p className="mt-0.5 text-[13px] text-[var(--text-dim)] break-all">{a.origins.join(' · ')}</p></div>}
              columns={[
                { key: 'can', header: tx('It can'), cell: (a) => <span className="text-[13px]">{a.scopes.includes('models:write') ? tx('Read and upload models') : tx('Read models')}</span> },
                { key: 'used', header: tx('Last used'), hideOnPhone: true, cell: (a) => <span className="text-[13px] text-[var(--text-dim)]">{day(a.last_used_at)}</span> },
              ]}
              actions={(a) => <Quiet aria-label={`${tx('Remove access')} ${a.name}`} onClick={() => setGoing({ title: tx('Remove the access of {{name}}?', { name: a.name }), text: tx('It stops seeing your models right away. You can connect it again later.'), run: () => paidApi.disconnect(a.app_id) })}>{tx('Remove access')}</Quiet>} />}
      </section>
      {draft && (
        <Dialog title={draft.id ? tx('Edit app') : tx('Register an app')} onClose={() => setDraft(null)}
          footer={<><Quiet onClick={() => setDraft(null)}>{tx('Cancel')}</Quiet><Quiet disabled={busy} onClick={() => void save()}>{tx('Save')}</Quiet></>}>
          {error && <p role="alert" className="mb-3 text-[13px] text-[var(--danger)]">{error}</p>}
          <Field label={tx('Name')} hint={tx('People see it when they are asked for access.')}>
            <input className={inputClass} maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <Field className="mt-4" label={tx('Addresses to come back to')} hint={tx('One per line, exactly as your app sends them.')}>
            <textarea className={`${inputClass} min-h-[96px] py-2 font-mono`} spellCheck={false} placeholder={'https://app.example.com/\nhttp://localhost:5173/'} value={draft.uris} onChange={(e) => setDraft({ ...draft, uris: e.target.value })} />
          </Field>
        </Dialog>
      )}
      {going && (
        <Dialog title={going.title} onClose={() => setGoing(null)}
          footer={<><Quiet onClick={() => setGoing(null)}>{tx('Cancel')}</Quiet><Danger disabled={busy} onClick={() => void remove()}>{tx('Remove')}</Danger></>}>
          <p className="text-[13px] text-[var(--text-dim)]">{going.text}</p>
        </Dialog>
      )}
    </>
  )
}
