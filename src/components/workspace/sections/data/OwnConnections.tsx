// The user's own live connections: the ones the viewer reads by itself, kept in
// this browser (stores/twinDeviceStore). Made, tried and paused here or in the
// viewer, they are the same. Nothing passes through our servers, so only what a
// browser can reach: an API that allows it, a WebSocket or an MQTT broker.

import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Banner, Danger, DataList, Dialog, Dot, Field, Primary, Quiet, inputClass, fmtInt } from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import { loadSecrets, useTwinDeviceStore } from '../../../../stores/twinDeviceStore'
import { cleanTopics, DEFAULT_MAPPING, newTwinId, type DeviceSource } from '../../../../lib/twin/devices'
import type { TryResult } from '../../../../lib/twin/try-source'
import { useJ } from '../projects/strings'

const isStream = (url: string): boolean => /^wss?:\/\//i.test(url.trim())
const isAddress = (url: string): boolean => /^(https?|wss?):\/\/[^/\s]+/i.test(url.trim())
const tryIt = async (...a: Parameters<typeof import('../../../../lib/twin/try-source')['trySource']>): Promise<TryResult> => {
  try { return await (await import('../../../../lib/twin/try-source')).trySource(...a) } catch { return { ok: false, errorKey: 'error.network' } }
}
const headersOf = (id: string): Record<string, string> => loadSecrets()[id] ?? {}

type Check = 'running' | { at: number; result: TryResult }

export const useOwnConnections = (): DeviceSource[] => useTwinDeviceStore((s) => s.sources)

export function OwnConnections({ onOpen }: { onOpen: (id: string) => void }) {
  const tx = useTx(), j = useJ()
  const { t } = useTranslation('layers', { keyPrefix: 'devices' })
  const sources = useOwnConnections()
  const bindings = useTwinDeviceStore((s) => s.bindings)
  const [checks, setChecks] = useState<Record<string, Check>>({})
  const ctl = useRef<AbortController | null>(null)

  const check = async (list: DeviceSource[]): Promise<void> => {
    const c = ctl.current
    for (const s of list) {
      if (!c || c.signal.aborted) return
      setChecks((m) => ({ ...m, [s.id]: 'running' }))
      const result = await tryIt(s, headersOf(s.id), c.signal)
      if (c.signal.aborted) return
      setChecks((m) => ({ ...m, [s.id]: { at: Date.now(), result } }))
    }
  }
  // Once when the page opens: a list of addresses says little without knowing which ones answer.
  useEffect(() => {
    ctl.current = new AbortController()
    void check(useTwinDeviceStore.getState().sources.filter((s) => s.enabled))
    return () => ctl.current?.abort()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const status = (s: DeviceSource): { text: string; color: string; note?: string } => {
    if (!s.enabled) return { text: tx('Paused'), color: 'var(--text-faint)' }
    const c = checks[s.id]
    if (!c) return { text: j('Not checked yet'), color: 'var(--text-faint)' }
    if (c === 'running') return { text: t('panel.testing'), color: 'var(--text-dim)' }
    if (!c.result.ok) return { text: tx('Failing'), color: 'var(--danger)', note: t(c.result.errorKey as never) }
    return c.result.readings.length
      ? { text: tx('Working'), color: 'var(--ok)', note: t('status', { count: c.result.readings.length, time: new Date(c.at).toLocaleTimeString(wsLocale(), { timeStyle: 'short' }) }) }
      : { text: tx('Waiting for first data'), color: 'var(--warn)' }
  }

  return (
    <div data-testid="own-connections">
      <p className="mb-4 text-[12.5px] text-[var(--text-dim)] max-w-[720px]">{j('The viewer reads these from this browser; nothing passes through our servers. To colour a model with them, open it and go to “{{panel}}”.', { panel: t('title') })}</p>
      <DataList rows={sources} rowKey={(s) => s.id} primaryHeader={tx('Connection')}
        primary={(s) => <><button onClick={() => onOpen(s.id)} className="font-medium text-left hover:underline">{s.name || s.url}</button><p className="text-[11.5px] text-[var(--text-faint)] [overflow-wrap:anywhere]">{s.url}</p></>}
        columns={[
          { key: 'status', header: tx('Status'), cell: (s) => { const x = status(s); return <><span className="inline-flex items-center gap-1.5 text-[12px]" style={{ color: x.color === 'var(--danger)' ? x.color : 'var(--text)' }}><Dot color={x.color} />{x.text}</span>{x.note && <p className="text-[11px] text-[var(--text-faint)]">{x.note}</p>}</> } },
          { key: 'linked', header: j('Links to the model'), align: 'right', cell: (s) => <span className="tabular-nums">{fmtInt(bindings.filter((b) => b.sourceId === s.id).length)}</span> },
        ]}
        actions={(s) => <>
          {s.enabled && <Quiet disabled={checks[s.id] === 'running'} onClick={() => void check([s])}>{j('Check now')}</Quiet>}
          <Quiet onClick={() => { const next = { ...s, enabled: !s.enabled }; useTwinDeviceStore.getState().upsertSource(next); if (next.enabled) void check([next]) }}>{s.enabled ? tx('Pause') : tx('Resume')}</Quiet>
          <Quiet onClick={() => onOpen(s.id)}>{tx('Open')}</Quiet>
        </>} />
    </div>
  )
}

const EVERY = [5, 10, 30, 60, 300, 900]

export function ConnectionDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const tx = useTx(), j = useJ()
  const { t } = useTranslation('layers', { keyPrefix: 'devices' })
  const saved = useOwnConnections().find((s) => s.id === id)
  const links = useTwinDeviceStore((s) => s.bindings.filter((b) => b.sourceId === id).length)
  const [d, setD] = useState<DeviceSource>(() => saved ?? { id: newTwinId('s'), name: '', url: '', intervalS: 30, mapping: { ...DEFAULT_MAPPING }, enabled: true })
  const [topics, setTopics] = useState(() => (saved?.topics ?? []).join('\n'))
  const [header, setHeader] = useState<[string, string]>(() => (Object.entries(headersOf(d.id))[0] as [string, string] | undefined) ?? ['', ''])
  const [test, setTest] = useState<'idle' | 'running' | TryResult>('idle')
  const [sure, setSure] = useState(false)
  const ctl = useRef<AbortController | null>(null)
  useEffect(() => () => ctl.current?.abort(), [])

  const stream = isStream(d.url)
  const edit = (patch: Partial<DeviceSource>): void => { ctl.current?.abort(); setTest('idle'); setD({ ...d, ...patch }) }
  const headers = (): Record<string, string> => (header[0].trim() ? { [header[0].trim()]: header[1] } : {})
  const ready = (): DeviceSource => ({ ...d, url: d.url.trim(), topics: stream ? cleanTopics(topics.split('\n')) : undefined })

  const run = async (): Promise<void> => {
    ctl.current?.abort()
    const c = new AbortController()
    ctl.current = c
    setTest('running')
    const r = await tryIt(ready(), headers(), c.signal)
    if (c.signal.aborted) return
    if (r.ok && r.guessed) setD((x) => ({ ...x, mapping: r.mapping }))
    setTest(r)
  }
  const save = (): void => {
    const s = ready(), store = useTwinDeviceStore.getState()
    // A FIWARE source builds its address from its own fields, in the viewer; a changed address is a plain one.
    if (s.ngsi && s.url !== saved?.url) delete s.ngsi
    store.setHeaders(s.id, Object.keys(headers()).length ? headers() : null)
    store.upsertSource({ ...s, name: s.name.trim() || new URL(s.url).host })
    onClose()
  }
  const remove = (): void => {
    if (!sure) { setSure(true); return }
    useTwinDeviceStore.getState().removeSource(d.id); onClose()
  }
  const found = typeof test === 'object' && test.ok ? test.readings : null
  const fields = found ? [...new Set((found[0]?.props ?? []).filter((p) => !p.joined && p.path !== d.mapping.idField && p.path !== d.mapping.timeField).map((p) => p.path))].slice(0, 4) : []

  return (
    <Dialog title={saved ? saved.name || saved.url : tx('New connection')} onClose={onClose} size="lg"
      footer={<>
        {saved && <Danger onClick={remove}>{sure ? (links ? t('panel.confirmRemoveSource', { count: links }) : t('panel.confirm')) : tx('Delete')}</Danger>}
        <Quiet disabled={!isAddress(d.url) || test === 'running'} onClick={() => void run()}>{test === 'running' ? t('panel.testing') : t('panel.test')}</Quiet>
        <Primary disabled={!isAddress(d.url)} onClick={save}>{t('save')}</Primary>
      </>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('panel.url')} className="sm:col-span-2" hint={j('An address that answers JSON, or a WebSocket or MQTT broker that starts with wss://.')}>
          <input className={`${inputClass} font-mono text-[12.5px]`} value={d.url} inputMode="url" spellCheck={false} placeholder="https://…/api/devices · wss://…" onChange={(e) => edit({ url: e.target.value })} /></Field>
        <Field label={t('name')}><input className={inputClass} value={d.name} maxLength={80} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
        {stream ? <Field label={t('mqttTopics')} hint={t('mqttHint')}><textarea className={`${inputClass} !h-auto py-2 font-mono`} rows={2} spellCheck={false} value={topics} onChange={(e) => { setTopics(e.target.value); setTest('idle') }} /></Field>
          : <Field label={t('every')}><select className={inputClass} value={d.intervalS} onChange={(e) => setD({ ...d, intervalS: Number(e.target.value) })}>{(EVERY.includes(d.intervalS) ? EVERY : [d.intervalS, ...EVERY]).map((s) => <option key={s} value={s}>{s < 60 ? `${s} s` : `${s / 60} min`}</option>)}</select></Field>}
      </div>

      <div aria-live="polite" className="mt-4">
        {typeof test === 'object' && !test.ok && <Banner tone="danger" title={t(test.errorKey as never)}>{test.errorKey === 'error.cors' ? j('The address may be right: its server has to allow requests from this site. You can save it and check later.') : undefined}</Banner>}
        {found && (found.length === 0 ? <Banner tone="warn" title={t('panel.testNone')} /> : (
          <div className="rounded-[10px] border border-[var(--border)] overflow-x-auto">
            <p className="px-3 py-2 text-[12.5px] font-medium text-[var(--ok)]">{t('panel.testOk', { count: found.length })}</p>
            <table className="w-full text-[12px]">
              <thead><tr className="text-left text-[11px] text-[var(--text-faint)] border-t border-[var(--border)]"><th className="px-3 py-1.5 font-medium">{t('panel.tabs.devices')}</th>{fields.map((f) => <th key={f} className="px-3 font-medium">{f}</th>)}</tr></thead>
              <tbody>{found.slice(0, 5).map((r) => <tr key={r.deviceId} className="border-t border-[var(--border)]"><td className="px-3 py-1.5 font-medium">{r.deviceId}</td>{fields.map((f) => <td key={f} className="px-3 tabular-nums max-w-[180px] truncate">{String(r.props.find((p) => p.path === f)?.value ?? '—')}</td>)}</tr>)}</tbody>
            </table>
          </div>
        ))}
      </div>

      <details className="mt-4" open={saved ? !!(d.mapping.listPath || header[0]) : undefined}>
        <summary className="cursor-pointer text-[12.5px] text-[var(--text-dim)]">{t('panel.advanced')}</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label={t('listPath')} hint={t('listPathHint')}><input className={inputClass} spellCheck={false} value={d.mapping.listPath} onChange={(e) => edit({ mapping: { ...d.mapping, listPath: e.target.value } })} /></Field>
          <Field label={t('idField')}><input className={inputClass} spellCheck={false} value={d.mapping.idField} onChange={(e) => edit({ mapping: { ...d.mapping, idField: e.target.value } })} /></Field>
          <Field label={t('timeField')}><input className={inputClass} spellCheck={false} value={d.mapping.timeField} onChange={(e) => edit({ mapping: { ...d.mapping, timeField: e.target.value } })} /></Field>
          {!stream && <>
            <Field label={t('headerName')}><input className={inputClass} spellCheck={false} placeholder="Authorization" value={header[0]} onChange={(e) => { setHeader([e.target.value, header[1]]); setTest('idle') }} /></Field>
            <Field label={t('headerValue')} className="sm:col-span-2" hint={j('Kept only in this browser. It goes to that address, or through your own proxy if you set one in the viewer.')}><input className={inputClass} type="password" autoComplete="off" value={header[1]} onChange={(e) => { setHeader([header[0], e.target.value]); setTest('idle') }} /></Field>
          </>}
        </div>
      </details>
    </Dialog>
  )
}
