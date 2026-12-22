import { useEffect, useState } from 'react'
import type { SectionProps } from '../registry'
import type { FeatureStatus } from '../../../lib/plans/types'
import { INTEGRATIONS } from '../../../lib/plans/features'
import { planDef } from '../../../lib/plans/plans'
import { Head, Panel, SectionLabel, DataList, Primary, Quiet, inputClass } from '../ui'
import { SoonBanner } from '../Soon'
import { paidApi, type ApiEndpoint } from '../../../lib/cloud/paid-client'
import { SERVER_WEBHOOK_EVENTS, isAllowedWebhookUrl, webhookChannel } from './webhook-channel'
import { usePaidQuery } from '../../../hooks/usePaidQuery'
import { SAMPLE_ENDPOINTS } from '../api-samples'
import { WEBHOOK_EVENTS } from '../plan-sample-data'
import { useTx } from '../i18n'
import IntegrationFlows from './IntegrationFlows'
import OpenCde from './OpenCde'

const channelLabel = (c: ReturnType<typeof webhookChannel>, tx: (k: string) => string) =>
  c === 'slack' ? tx('Slack message') : c === 'teams' ? tx('Teams message') : tx('Signed JSON')
const STATUS: Record<FeatureStatus, string> = { live: 'Available', preview: 'Preview', soon: 'Soon', planned: 'Planned' }

/** W1, W4, I1–I7: where the viewer is used, and where its events go. */
export default function Integrations(_: SectionProps) {
  const tx = useTx()
  const endpoints = usePaidQuery(() => paidApi.endpoints(), SAMPLE_ENDPOINTS)
  const live = endpoints.source === 'live'
  // Sample mode keeps its own list so the form works in the preview; nothing leaves the browser.
  const [rows, setRows] = useState<ApiEndpoint[]>(endpoints.data.endpoints)
  useEffect(() => setRows(endpoints.data.endpoints), [endpoints.data])
  const [url, setUrl] = useState('')
  const [events, setEvents] = useState<string[]>(['delivery.rejected', 'score.dropped'])
  const [secret, setSecret] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null)
  const urlOk = isAllowedWebhookUrl(url.trim())
  const channel = webhookChannel(url.trim())

  async function add() {
    if (!urlOk || events.length === 0) return
    setMsg(null)
    if (!live) {
      setRows((r) => [...r, { id: `sample-${r.length + 1}`, url: url.trim(), events, created_at: new Date().toISOString() }])
      setSecret('whsec_sample_not_a_real_secret'); setUrl('')
      return
    }
    const r = await paidApi.createEndpoint(url.trim(), events)
    if (!r.ok) { setMsg({ tone: 'danger', text: r.error.message ?? r.error.code }); return }
    setSecret(r.value.secret); setUrl(''); endpoints.reload()
  }
  async function remove(id: string) {
    setMsg(null)
    if (!live) { setRows((r) => r.filter((e) => e.id !== id)); return }
    const r = await paidApi.deleteEndpoint(id)
    if (!r.ok) setMsg({ tone: 'danger', text: r.error.message ?? r.error.code })
    else setMsg({ tone: 'ok', text: tx('Webhook removed.') })
    endpoints.reload()
  }
  return (
    <>
      <Head title={tx('Integrations')} sub={tx('Open files from your storage, send alerts to your chat and events to your automations. Files picked from storage go straight to your browser.')} />
      <SoonBanner section="integrations" source={endpoints.source} error={endpoints.error} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mb-8">
        {INTEGRATIONS.map((i) => (
          <Panel key={i.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13.5px] font-medium">{i.name}</p>
              <span className={`text-[12px] px-1.5 py-[1px] rounded-[5px] border border-[var(--border)] whitespace-nowrap ${i.status === 'live' ? 'text-[var(--ok)]' : 'text-[var(--text-faint)]'}`}>{tx(STATUS[i.status])}</span>
            </div>
            <p className="text-[12.5px] text-[var(--text-dim)] mt-1">{tx(i.does)}</p>
            <p className="text-[12px] text-[var(--text-faint)] mt-2">{i.plan === 'free' ? tx('Free') : planDef(i.plan).name}</p>
          </Panel>
        ))}
      </div>
      <OpenCde />
      <IntegrationFlows />
      <div className="h-8" />
      <SectionLabel>{tx('Your webhooks')}</SectionLabel>
      {msg && <p role="status" className="text-[12.5px] mb-3" style={{ color: msg.tone === 'ok' ? 'var(--ok)' : 'var(--danger)' }}>{msg.text}</p>}
      <DataList rows={rows} rowKey={(e) => e.id} primaryHeader={tx('Endpoint')}
        primary={(e) => <><code className="text-[12px] [overflow-wrap:anywhere]">{e.url}</code><p className="text-[12px] text-[var(--text-faint)]">{channelLabel(webhookChannel(e.url), tx)}</p></>}
        columns={[{ key: 'events', header: tx('Events'), wide: true, cell: (e) => <span className="text-[12px] text-[var(--text-dim)]">{e.events.join(', ')}</span> }]}
        actions={(e) => <Quiet onClick={() => void remove(e.id)}>{tx('Remove')}</Quiet>} />
      <Panel className="p-4 mt-3">
        <p className="text-[13px] font-medium">{tx('Add a webhook')}</p>
        <p className="text-[12px] text-[var(--text-dim)] mt-1">{tx('Paste a Slack or Teams incoming-webhook URL for chat alerts, or any https URL (n8n, Zapier, Make, Power Automate) for signed JSON.')}</p>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://hooks.slack.com/services/…" aria-label={tx('Webhook URL')} className={`${inputClass} mt-3`} />
        {url.trim() && <p className="text-[12px] mt-1" style={{ color: urlOk ? 'var(--text-dim)' : 'var(--danger)' }}>{urlOk ? channelLabel(channel, tx) : tx('Only public https addresses are accepted.')}</p>}
        <fieldset className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
          <legend className="text-[12px] text-[var(--text-dim)] mb-1">{tx('Events')}</legend>
          {SERVER_WEBHOOK_EVENTS.map((ev) => (
            <label key={ev} className="inline-flex items-center gap-1.5 text-[12px]">
              <input type="checkbox" className="w-4 h-4 shrink-0 accent-[var(--accent)]" checked={events.includes(ev)} onChange={(e) => setEvents((cur) => e.target.checked ? [...cur, ev] : cur.filter((x) => x !== ev))} />
              <code>{ev}</code>
            </label>
          ))}
        </fieldset>
        <div className="mt-3"><Primary onClick={() => void add()} disabled={!urlOk || events.length === 0}>{tx('Add webhook')}</Primary></div>
        {secret && (
          <div className="mt-3 text-[12px]" role="status">
            <p>{tx('Signing secret — shown once. Keep it with the receiver to check X-Signature.')}</p>
            <code className="block mt-1 [overflow-wrap:anywhere]">{secret}</code>
          </div>
        )}
      </Panel>
      <div className="h-6" />
      <SectionLabel>{tx('Webhook events')}</SectionLabel>
      <DataList rows={WEBHOOK_EVENTS} rowKey={(e) => e.event} primaryHeader={tx('Event')}
        primary={(e) => <code className="text-[12.5px]">{e.event}</code>}
        columns={[{ key: 'when', header: tx('Sent when'), wide: true, cell: (e) => <span className="text-[12.5px] text-[var(--text-dim)]">{tx(e.when)}</span> }]} />
      <p className="text-[12px] text-[var(--text-faint)] mt-3">{tx('Each request is signed with HMAC-SHA256 in the X-Signature header and retried for about two days (1 min, 5 min, 15 min, 1 h, 3 h, 6 h, 12 h, 24 h).')}</p>
    </>
  )
}
