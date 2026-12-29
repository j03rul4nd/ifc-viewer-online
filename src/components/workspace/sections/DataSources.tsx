// Data sources: everything a scene can read, saved once for the account.
//   Connections  where data comes from and how we read it
//   Credentials  the keys and passwords those connections use (the vault)
//   API keys     keys for YOUR systems to call us (CI, Node-RED, your app)
//   Activity     what each connection did, in plain words
// The explainer at the top is the mental model in three boxes, so nobody
// needs a video to understand defaults vs. per-scene changes.

import { useState } from 'react'
import { CREDENTIAL_KINDS, protocolById, MODES } from '../../../lib/connections/protocols'
import { describeSchedule } from '../../../lib/connections/schedule'
import {
  SAMPLE_CONNECTIONS, SAMPLE_CREDENTIALS, SAMPLE_API_KEYS, SAMPLE_INGEST_LOG, API_SCOPES,
  type ConnectionHealth, type SampleConnection, type ApiScope,
} from '../connections-sample'
import type { SectionProps } from '../registry'
import {
  Head, Panel, Tabs, useSubTab, DataList, Primary, Quiet, Danger, Dot, Empty, Dialog, Field, CopyField,
  Toggle, Hint, inputClass, fmtInt,
} from '../ui'
import ConnectionWizard from '../ConnectionWizard'
import { usePaidLive } from '../../../hooks/usePaidQuery'
import ApiKeys from './ApiKeys'
import { ConnectionDialog, OwnConnections, useOwnConnections } from './data/OwnConnections'
import { useJ } from './projects/strings'
import { useRoundOn } from './round/on'
import { useW } from '../clean/strings'
import { useTx, rich, wsLocale } from '../i18n'


const TABS = [
  { id: 'connections', label: 'Connections' },
  { id: 'credentials', label: 'Credentials' },
  { id: 'api-keys', label: 'API keys' },
  { id: 'activity', label: 'Activity' },
] as const
type Tab = (typeof TABS)[number]['id']

export const HEALTH: Record<ConnectionHealth, [string, string]> = {
  ok: ['Working', 'var(--ok)'], warning: ['Working, with errors', 'var(--warn)'], failing: ['Failing', 'var(--danger)'],
  paused: ['Paused', 'var(--text-faint)'], waiting: ['Waiting for first data', 'var(--text-dim)'],
}

function Health({ h }: { h: ConnectionHealth }) {
  const tx = useTx()
  const loud = h === 'failing' || h === 'warning'
  return <span className="inline-flex items-center gap-1.5 text-[12px] whitespace-nowrap" style={{ color: loud ? HEALTH[h][1] : 'var(--text)' }}><Dot color={HEALTH[h][1]} />{tx(HEALTH[h][0])}</span>
}

function HowItWorks() {
  const tx = useTx()
  const boxes = [
    ['1', 'Save a connection once', 'Endpoint, credentials, how to read it and how often.'],
    ['2', 'New scenes start with it', 'Mark it “on in new scenes” and you never set it up again.'],
    ['3', 'Change it per scene', 'Off, slower, or filtered in one scene — the saved one stays as it is.'],
  ]
  return (
    <ol className="grid gap-2 sm:grid-cols-3 mb-6" data-tour="data-explainer">
      {boxes.map(([n, t, b]) => (
        <li key={n} className="rounded-[10px] border border-[var(--border)] p-3 flex gap-3">
          <span className="w-6 h-6 shrink-0 grid place-items-center rounded-full border border-[var(--border)] text-[12px] text-[var(--text-dim)]">{n}</span>
          <span><span className="block text-[13px] font-medium">{tx(t)}</span><span className="block text-[12px] text-[var(--text-dim)]">{tx(b)}</span></span>
        </li>
      ))}
    </ol>
  )
}

function ConnectionDetail({ c, onClose, onReport }: { c: SampleConnection; onClose: () => void; onReport: () => void }) {
  const tx = useTx()
  const p = protocolById(c.protocol)
  const cred = SAMPLE_CREDENTIALS.find((x) => x.id === c.credentialId)
  const [inNew, setInNew] = useState(c.defaultInNewScenes)
  const log = SAMPLE_INGEST_LOG.filter((e) => e.connectionId === c.id)
  return (
    <Dialog title={c.name} onClose={onClose} size="lg"
      footer={<><Danger>{tx("Delete")}</Danger><Quiet>{c.health === 'paused' ? tx("Resume") : tx("Pause")}</Quiet><Quiet>{tx("Edit")}</Quiet><Primary>{tx("Run now")}</Primary></>}>
      <div className="flex flex-wrap items-center gap-3 mb-4"><Health h={c.health} />{c.note && <span className="text-[12px] text-[var(--text-dim)]">{tx(c.note)}</span>}</div>
      {c.health === 'failing' && (
        <div className="mb-4 rounded-[10px] border p-3 text-[12.5px]" style={{ borderColor: 'var(--danger)' }}>
          <p className="font-medium">{tx("The database rejected the password.")}</p>
          <p className="text-[var(--text-dim)] mt-0.5">{tx('Usually it was rotated. Update “{{name}}” under Credentials — every connection using it recovers at once.', { name: cred?.name })}</p>
          <div className="mt-2 flex flex-wrap gap-2"><Primary>{tx("Update credential")}</Primary><Quiet onClick={onReport}>{tx("It's not that — tell support")}</Quiet></div>
        </div>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12.5px]">
        <dt className="text-[var(--text-faint)]">{tx("Arrives")}</dt><dd>{tx(MODES.find((m) => m.id === c.mode)!.title)} · {tx(p.name)}</dd>
        <dt className="text-[var(--text-faint)]">{tx("Endpoint")}</dt><dd className="font-mono text-[12px] break-all">{c.endpoint}</dd>
        <dt className="text-[var(--text-faint)]">{tx("Credential")}</dt><dd>{cred ? `${cred.name} (${cred.preview})` : tx("None")}</dd>
        {c.schedule && <><dt className="text-[var(--text-faint)]">{tx("When")}</dt><dd>{describeSchedule(c.schedule, tx, wsLocale())}</dd></>}
        <dt className="text-[var(--text-faint)]">{tx("Reads")}</dt><dd>{c.mapping.values.join(', ')} · {c.mapping.place.kind === 'ifc' ? tx('on IFC elements by {{field}}', { field: c.mapping.place.matchBy }) : c.mapping.place.kind === 'latlon' ? tx("as map points") : tx("as a table")}</dd>
        <dt className="text-[var(--text-faint)]">{tx("Last 24 h")}</dt><dd className="tabular-nums">{tx('{{count}} records', { count: c.records24h, n: fmtInt(c.records24h) })}{c.lastEvent && <> · {tx('last {{date}}', { date: c.lastEvent })}</>}</dd>
      </dl>
      <div className="mt-4 flex items-center gap-4 rounded-[10px] border border-[var(--border)] px-4 py-3">
        <div className="flex-1"><p className="text-[13px] font-medium">{tx("On in every new scene")}</p><p className="text-[12px] text-[var(--text-dim)]">{tx("Existing scenes keep what they have.")}</p></div>
        <Toggle label={tx("On in every new scene")} checked={inNew} onChange={setInNew} />
      </div>
      {log.length > 0 && (
        <ul className="mt-4 space-y-1 text-[12px]">
          {log.map((e, i) => <li key={i} className="flex gap-3"><span className="text-[var(--text-faint)] tabular-nums shrink-0">{e.at}</span><span style={{ color: e.level === 'error' ? 'var(--danger)' : e.level === 'warn' ? 'var(--warn)' : undefined }}>{tx(e.message)}</span></li>)}
        </ul>
      )}
    </Dialog>
  )
}

function NewApiKeyDialog({ onClose }: { onClose: () => void }) {
  const tx = useTx()
  const [name, setName] = useState('')
  const [scopes, setScopes] = useState<ApiScope[]>(['validate'])
  const [expiry, setExpiry] = useState('365')
  const [created, setCreated] = useState(false)
  if (created) {
    return (
      <Dialog title={tx("Copy your key now")} onClose={onClose} footer={<Primary onClick={onClose}>{tx("I've stored it")}</Primary>}>
        <p className="text-[13px] mb-3">{tx("This is the only time we show it. Store it in your CI secrets or password manager; if you lose it, revoke it and make another.")}</p>
        <CopyField label={tx("API key")} value="ivo_live_8Kq2Zm1VbT4xR9pLc6NsWd0Ha3Ye" />
        <Field label={tx("Try it")} className="mt-4">
          <CopyField label={tx("Example request")} value={'curl -H "Authorization: Bearer ivo_live_8Kq2…" -F file=@model.ifc https://api.ifcvieweronline.eu/v1/validate'} />
        </Field>
      </Dialog>
    )
  }
  return (
    <Dialog title={tx("New API key")} onClose={onClose}
      footer={<><Quiet onClick={onClose}>{tx("Cancel")}</Quiet><Primary disabled={name.trim().length < 2 || scopes.length === 0} onClick={() => setCreated(true)}>{tx("Create key")}</Primary></>}>
      <div className="grid gap-4">
        <Field label={tx("What is it for?")} hint={tx("Shown in the list and in the audit log.")}><input className={inputClass} value={name} placeholder={tx("GitHub Actions — validate on push")} onChange={(e) => setName(e.target.value)} /></Field>
        <fieldset>
          <legend className="text-[12px] text-[var(--text-dim)] mb-1.5">{tx("What can it do?")} <Hint>{tx("Give each system only what it needs. A leaked key with “Send data” only can't read your projects.")}</Hint></legend>
          <div className="space-y-1.5">
            {API_SCOPES.map((s) => (
              <label key={s.id} className="flex items-start gap-2.5 rounded-[9px] border border-[var(--border)] px-3 py-2 cursor-pointer">
                <input type="checkbox" className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" checked={scopes.includes(s.id)} onChange={(e) => setScopes(e.target.checked ? [...scopes, s.id] : scopes.filter((x) => x !== s.id))} />
                <span><span className="block text-[13px]">{tx(s.label)}</span><span className="block text-[12px] text-[var(--text-dim)]">{tx(s.detail)}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={tx("Expires")}>
          <select className={inputClass} value={expiry} onChange={(e) => setExpiry(e.target.value)}>
            <option value="30">{tx("In 30 days")}</option><option value="90">{tx("In 90 days")}</option><option value="365">{tx("In 1 year")}</option><option value="never">{tx("Never (not recommended)")}</option>
          </select>
        </Field>
      </div>
    </Dialog>
  )
}

export default function DataSources({ data, actions }: SectionProps) {
  const live = usePaidLive()
  const tx = useTx(), round = useRoundOn(), w = useW()
  const j = useJ()
  // With connections or projects of one's own there is no sample left on screen: those tabs are the server's.
  const own = useOwnConnections(), mine = own.length > 0 || !!data.own
  const tabs = TABS.filter((t) => !mine || t.id === 'connections' || (t.id === 'api-keys' && live))
  const [picked, setTab] = useSubTab<Tab>('data', TABS)
  const tab = tabs.some((t) => t.id === picked) ? picked : 'connections'
  const [editing, setEditing] = useState<string | null | false>(false)
  const [wizard, setWizard] = useState(false)
  const [open, setOpen] = useState<SampleConnection | null>(null)
  const [newKey, setNewKey] = useState(false)
  const [revoke, setRevoke] = useState<string | null>(null)
  const failing = SAMPLE_CONNECTIONS.filter((c) => c.health === 'failing').length

  return (
    <>
      <Head title={tx("Data sources")} sub={round ? w('Sensors, tables and programs that your models read.') : tx("Sensors, APIs, databases and files your scenes read — set up once, reused everywhere.")}
        action={tab === 'api-keys' ? !live && <Primary onClick={() => setNewKey(true)}>{tx("New API key")}</Primary> : round && mine && !own.length ? undefined : <Primary onClick={() => setEditing(null)}>{tx("New connection")}</Primary>} />
      <Tabs label={tx("Data sources")} value={tab} onChange={setTab}
        tabs={tabs.map((t) => ({ ...t, count: t.id === 'connections' ? (mine ? own.length : SAMPLE_CONNECTIONS.length) : t.id === 'credentials' ? SAMPLE_CREDENTIALS.length : t.id === 'api-keys' && !live ? SAMPLE_API_KEYS.length : undefined }))} />

      {tab === 'connections' && own.length > 0 && <OwnConnections onOpen={setEditing} />}
      {tab === 'connections' && mine && !own.length && (
        <Empty title={tx("No connections yet")} body={round ? undefined : j('Connect a sensor, an API or a message broker that this browser can read. You test it before saving.')} action={<Primary onClick={() => setEditing(null)}>{tx("New connection")}</Primary>} />
      )}
      {tab === 'connections' && !mine && (
        <>
          <p className="mb-4 text-[12.5px] text-[var(--text-dim)] max-w-[720px]">{j('These are sample connections. Create yours and they go away.')}</p>
          <HowItWorks />
          {failing > 0 && <p className="mb-3 text-[12.5px]" style={{ color: 'var(--danger)' }}>{tx('{{count}} connections failing — open them to see why.', { count: failing })}</p>}
          {SAMPLE_CONNECTIONS.length === 0 ? (
            <Empty title={tx("No connections yet")} body={tx("Connect a sensor broker, an API, a database or a webhook. It takes about two minutes and you test it before saving.")} action={<Primary onClick={() => setWizard(true)}>{tx("New connection")}</Primary>} />
          ) : (
            <DataList tour="connection-list"
              rows={SAMPLE_CONNECTIONS}
              rowKey={(c) => c.id}
              primaryHeader={tx("Connection")}
              primary={(c) => <><button onClick={() => setOpen(c)} className="font-medium text-left hover:underline">{c.name}</button><p className="text-[12px] text-[var(--text-faint)]">{tx(protocolById(c.protocol).name)} · {c.schedule ? describeSchedule(c.schedule, tx, wsLocale()) : c.mode === 'stream' ? tx('live') : c.mode === 'push' ? tx('when your system sends') : ''}</p></>}
              columns={[
                { key: 'health', header: tx("Status"), cell: (c) => <Health h={c.health} /> },
                { key: 'records', header: tx("Last 24 h"), align: 'right', cell: (c) => <span className="tabular-nums">{fmtInt(c.records24h)}</span> },
                { key: 'scenes', header: tx("New scenes"), cell: (c) => <span className={c.defaultInNewScenes ? '' : 'text-[var(--text-faint)]'}>{c.defaultInNewScenes ? tx("On by default") : tx("Off")}</span> },
              ]}
              actions={(c) => <Quiet onClick={() => setOpen(c)}>{tx("Open")}</Quiet>}
            />
          )}
        </>
      )}

      {tab === 'credentials' && (
        <>
          <Panel tour="vault-note" className="p-4 mb-4 text-[12.5px] text-[var(--text-dim)]">
            {tx("Keys and passwords for the systems you read from. Encrypted at rest in the EU; we never show a secret again once saved — only its last four characters. Update one here and every connection using it picks it up.")}
            <span className="block mt-2 text-[12px] text-[var(--text-faint)]">{tx("Allow-list our gateway if your firewall needs it: 185.199.110.42, 185.199.111.42")}</span>
          </Panel>
          <DataList tour="credential-list"
            rows={SAMPLE_CREDENTIALS}
            rowKey={(c) => c.id}
            primaryHeader={tx("Credential")}
            primary={(c) => <><p className="font-medium">{c.name}</p><p className="text-[12px] text-[var(--text-faint)]">{tx(CREDENTIAL_KINDS[c.kind].label)} · <span className="font-mono">{c.preview}</span></p></>}
            columns={[
              { key: 'used', header: tx("Used by"), wide: true, cell: (c) => <span className="text-[var(--text-dim)]">{c.usedBy.map((id) => SAMPLE_CONNECTIONS.find((x) => x.id === id)?.name).join(', ')}</span> },
              { key: 'last', header: tx("Last used"), hideOnPhone: true, cell: (c) => <span className="tabular-nums text-[var(--text-dim)]">{c.lastUsed ?? tx("Never")}</span> },
              { key: 'exp', header: tx("Expires"), cell: (c) => c.expiresAt ? <span style={{ color: 'var(--warn)' }}>{c.expiresAt}</span> : <span className="text-[var(--text-faint)]">—</span> },
            ]}
            actions={() => <><Quiet>{tx("Replace secret")}</Quiet><Quiet>{tx("Delete")}</Quiet></>}
          />
        </>
      )}

      {tab === 'api-keys' && live && <ApiKeys />}
      {tab === 'api-keys' && !live && (
        <>
          <Panel className="p-4 mb-4 text-[12.5px] text-[var(--text-dim)]">
            {tx("Keys for your own systems to call us: validate models from CI, send readings from Node-RED, embed private scenes. Each key does only what you tick.")} <a className="text-[var(--accent-text)] hover:underline" href="/sdk/">{tx("API reference →")}</a>
          </Panel>
          <DataList tour="apikey-list"
            rows={SAMPLE_API_KEYS}
            rowKey={(k) => k.id}
            primaryHeader={tx("Key")}
            primary={(k) => <><p className="font-medium">{k.name}</p><p className="text-[12px] text-[var(--text-faint)] font-mono">{k.prefix}…</p></>}
            columns={[
              { key: 'scopes', header: tx("Can"), wide: true, cell: (k) => <span className="text-[var(--text-dim)]">{k.scopes.map((s) => tx(API_SCOPES.find((x) => x.id === s)!.label)).join(', ')}</span> },
              { key: 'last', header: tx("Last used"), hideOnPhone: true, cell: (k) => <span className="tabular-nums text-[var(--text-dim)]">{k.lastUsed ?? tx("Never")}</span> },
              { key: 'exp', header: tx("Expires"), desktopOnly: true, cell: (k) => <span className="text-[var(--text-dim)]">{k.expiresAt ?? tx("Never")}</span> },
            ]}
            actions={(k) => <Danger onClick={() => setRevoke(k.name)}>{tx("Revoke")}</Danger>}
          />
        </>
      )}

      {tab === 'activity' && (
        <DataList tour="activity-log"
          rows={SAMPLE_INGEST_LOG}
          rowKey={(e) => e.at + e.connectionId}
          primaryHeader={tx("When")}
          primary={(e) => <span className="tabular-nums text-[12.5px]">{e.at}</span>}
          columns={[
            { key: 'conn', header: tx("Connection"), wide: true, cell: (e) => SAMPLE_CONNECTIONS.find((c) => c.id === e.connectionId)?.name },
            { key: 'msg', header: tx("What happened"), wide: true, cell: (e) => <span className="whitespace-normal" style={{ color: e.level === 'error' ? 'var(--danger)' : e.level === 'warn' ? 'var(--warn)' : 'var(--text-dim)' }}>{tx(e.message)}</span> },
          ]}
        />
      )}

      {tab === 'connections' && <p className="mt-4 text-[12.5px] text-[var(--text-dim)]">{j('Databases, webhooks and schedules with the browser closed need our server.')} <button className="underline min-h-[32px]" onClick={() => setWizard(true)}>{j('See how they will work')}</button></p>}

      {editing !== false && <ConnectionDialog key={editing ?? 'new'} id={editing} onClose={() => setEditing(false)} />}
      {wizard && <ConnectionWizard credentials={SAMPLE_CREDENTIALS} onClose={() => setWizard(false)} />}
      {open && <ConnectionDetail c={open} onClose={() => setOpen(null)} onReport={() => { setOpen(null); actions.contact('bug', open.id) }} />}
      {newKey && <NewApiKeyDialog onClose={() => setNewKey(false)} />}
      {revoke && (
        <Dialog title={tx("Revoke this key?")} onClose={() => setRevoke(null)}
          footer={<><Quiet onClick={() => setRevoke(null)}>{tx("Cancel")}</Quiet><Danger onClick={() => setRevoke(null)}>{tx("Revoke now")}</Danger></>}>
          <p className="text-[13px]">{tx('“{{name}}” stops working immediately. Whatever uses it will get 401 errors until you give it a new key.', { name: revoke })}</p>
        </Dialog>
      )}
    </>
  )
}
