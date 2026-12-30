// ─── The page of a project's link (/deliver#t=prj_…) ─────────────────────────
// Whoever has the link chooses their files; each one is checked here, before
// anything leaves the computer, against what the project asks for; they write
// the name of their firm and send. What was sent, and its answer, stay on the
// same page. No account, no steps to read.

import { useCallback, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { Field, inputClass, Primary, Quiet, Skeleton } from '../../ui'
import { dropSender, joinProject, keepSender, lastName, linkIds, openProjectLink, readSender, sendFile, sentHome, standingOf, type OpenedLink, type Sender } from '../../../../lib/cloud/inbox'
import type { ApiSupplierHome, PaidErrorCode } from '../../../../lib/cloud/paid-client'
import type { ProjectCheck } from '../../../../lib/workspace/projects/model'
import { useRefreshWhile } from '../../../../hooks/usePaidQuery'
import Faults, { StandingText, type Fault } from './Faults'
import { useI } from './strings'

type Said = 'loading' | 'closed' | 'broken' | 'busy' | 'offline'
type Row = { id: number; file: File } & (
  | { is: 'waiting' | 'unchecked' } | { is: 'checking'; pct: number } | { is: 'not-ifc' | 'cut' | 'heavy' }
  | { is: 'ready'; score: number; rules: Fault[]; specs: string[] })
interface Sending { id: number; pct: number }

const MB = 1024 * 1024
const sizeText = (n: number, lang: string): string => (n < MB ? `${fmtNo(lang, Math.max(1, Math.round(n / 1024)))} KB` : `${fmtNo(lang, n / MB, n < 10 * MB ? 1 : 0)} MB`)
const fmtNo = (lang: string, n: number, d = 0): string => new Intl.NumberFormat(lang, { maximumFractionDigits: d }).format(n)

export default function DeliverPage({ link }: { link: string }) {
  const { t, many, lang } = useI()
  const [open, setOpen] = useState<OpenedLink | Said>('loading'), [me, setMe] = useState<Sender | null>(() => readSender(link)), [home, setHome] = useState<ApiSupplierHome | null>(null)
  const [rows, setRows] = useState<Row[]>([]), [over, setOver] = useState(false), [name, setName] = useState(() => lastName().name), [contact, setContact] = useState(() => lastName().contact), [asked, setAsked] = useState(false)
  const [sending, setSending] = useState<Sending | null>(null), [error, setError] = useState<string | null>(null), [sent, setSent] = useState<'new' | 'again' | null>(null)
  const input = useRef<HTMLInputElement>(null), next = useRef(1), busy = useRef(false), check = useRef<Promise<ProjectCheck> | null>(null), who = useRef<HTMLInputElement>(null), said = useRef<HTMLParagraphElement>(null)

  const load = useCallback(async () => {
    const r = await openProjectLink(link)
    setOpen((was) => (r.ok ? r.value : typeof was === 'object' ? was : r.error.code === 'unauthorized' ? 'closed' : r.error.code === 'rate_limited' ? 'busy' : 'offline'))
  }, [link])
  const refresh = useCallback(async () => { if (!me) { setHome(null); return } const r = await sentHome(me.token); if (r.ok) setHome(r.value) }, [me])
  useEffect(() => { void load() }, [load])
  useEffect(() => { void refresh() }, [refresh])

  const asks = typeof open === 'object' ? open.project : home?.projects[0] ?? null, receiver = typeof open === 'object' ? open.receiver : home?.receiver ?? ''
  const min = asks?.min_score ?? 0, max = typeof open === 'object' ? open.max_file_mb : home?.max_file_mb ?? 0
  const list = home?.deliveries ?? []
  const standing = (d: (typeof list)[number]) => standingOf({ ...d, person: !!d.by_person })
  useRefreshWhile(list.some((d) => standing(d) === 'checking'), () => void refresh(), 5000, 60)

  const set = (id: number, to: Partial<Row>): void => setRows((l) => l.map((r) => (r.id === id ? { ...r, ...to } as Row : r)))

  // One at a time: two models open at once are too much for many computers.
  useEffect(() => {
    if (busy.current || !asks) return
    const row = rows.find((r) => r.is === 'waiting')
    if (!row) return
    busy.current = true
    void (async () => {
      const { id, file } = row
      try {
        if (max && file.size > max * MB) { set(id, { is: 'heavy' }); return }
        set(id, { is: 'checking', pct: 0 } as Partial<Row>)
        const [{ checkFile, NotIfcError }, { stepIntegrity }] = await Promise.all([import('../../../../lib/workspace/projects/check'), import('../../../../lib/step-integrity')])
        // What the project asks for is brought once, with the first file.
        check.current ??= asks.ids_name ? linkIds(link).then((r) => { if (!r.ok) throw new Error(r.error.code); return r.value.xml ? { kind: 'ids', name: r.value.name ?? '', xml: r.value.xml } : { kind: 'profile', id: '' } }) : Promise.resolve({ kind: 'profile', id: asks.check ?? '' })
        const bytes = new Uint8Array(await file.arrayBuffer()), whole = stepIntegrity(bytes)
        if (!whole.ok) { set(id, { is: whole.code === 'not_step' ? 'not-ifc' : 'cut' }); return }
        const asked = await check.current.catch(() => { check.current = null; return null })
        if (!asked) { set(id, { is: 'unchecked' }); return }
        try {
          const { file: f } = await checkFile({ name: file.name, bytes, sha256: '0'.repeat(64) }, asked, { onPhase: (p, pct) => set(id, { is: 'checking', pct: asked.kind === 'ids' ? Math.round(p === 'ids' ? 50 + pct / 2 : pct / 2) : Math.round(pct) } as Partial<Row>) })
          set(id, { is: 'ready', score: f.score, specs: (f.ids?.failing ?? []).map((s) => s.name), rules: Object.entries(f.byRule).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([rule, n]) => ({ rule, n })) } as Partial<Row>)
        } catch (e) { set(id, { is: e instanceof NotIfcError ? 'not-ifc' : 'unchecked' }) }
      } catch { set(id, { is: 'unchecked' }) } finally { busy.current = false; setRows((l) => [...l]) }
    })()
  }, [rows, asks, link, max])

  const add = (files: Iterable<File>): void => {
    const l = [...files]; if (!l.length) return
    setSent(null); setError(null)
    setRows((was) => [...was, ...l.filter((f) => !was.some((r) => r.file.name === f.name && r.file.size === f.size)).map((file): Row => ({ id: next.current++, file, is: 'waiting' }))])
  }
  const ready = rows.filter((r) => r.is === 'ready' || r.is === 'unchecked'), working = rows.some((r) => r.is === 'waiting' || r.is === 'checking')
  /** One that arrived broken is looked at again. */
  const standingBroken = (id: string): boolean => list.some((d) => d.id === id && standing(d) === 'broken')
  const wrong = (code: PaidErrorCode | string): string => (code === 'network' ? t('The connection was cut. Send it again: the same file is never kept twice.') : code === 'storage_full' ? t('{{who}} has no room left for more files. Tell them.', { who: receiver })
    : code === 'forbidden' ? t('{{who}} closed your access. Ask them.', { who: receiver }) : code === 'file_too_large' ? t('It is larger than the {{mb}} MB that can be received.', { mb: max }) : code === 'rate_limited' ? t('Too many tries from your connection. Wait a minute.')
      : code === 'unauthorized' ? t('This link does not open any more') : t('It could not be sent. Try again in a while.'))

  async function send(): Promise<void> {
    if (!asks || sending) return
    let as = me
    if (!as && name.trim().length < 2) { setAsked(true); who.current?.focus(); return }
    setError(null); setSending({ id: ready[0]?.id ?? 0, pct: 0 })
    if (!as) {
      const j = await joinProject(link, name.trim(), contact.trim())
      if (!j.ok) { setSending(null); setError(wrong(j.error.code)); return }
      as = { token: j.value.token, name: j.value.supplier.name, contact: contact.trim() }
      keepSender(link, as); setMe(as)
    }
    let done = 0, first = 0
    const { sha256Hex } = await import('../../../../lib/certify/canonical')
    for (const r of ready) {
      setSending({ id: r.id, pct: 0 })
      try {
        const sha256 = await sha256Hex(new Uint8Array(await r.file.arrayBuffer()))
        const s = await sendFile(as.token, asks.slug, { file: r.file, sha256 }, (pct) => setSending({ id: r.id, pct }))
        if (!s.ok) { setError(wrong(s.error.code)); break }
        done++; if (!s.value.replayed || standingBroken(s.value.id)) first++; setRows((l) => l.filter((x) => x.id !== r.id))
      } catch { setError(t('It could not be sent. Try again in a while.')); break }
    }
    setSending(null); setSent(first ? 'new' : done ? 'again' : null)
    const h = await sentHome(as.token); if (h.ok) setHome(h.value)
    if (done) requestAnimationFrame(() => said.current?.focus())
  }

  const fmt = (iso: string): string => new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
  const frame = (body: React.ReactNode) => <main className="min-h-full bg-[var(--bg)] text-[var(--text)] px-4 py-8 sm:py-14"><div className="max-w-[640px] mx-auto">{body}</div></main>
  const tall = '!h-[44px]'

  if (open === 'loading') return frame(<Skeleton rows={4} />)
  // Closed for who is new; whoever already sent something still sees its answer.
  if (typeof open === 'string' && !home) return frame(
    <div className="py-10 text-center" data-testid="deliver-stop" role={open === 'closed' ? undefined : 'alert'}>
      <h1 className="text-[19px] font-semibold">{open === 'closed' ? t('This link does not open any more') : open === 'busy' ? t('Too many tries from your connection. Wait a minute.') : t('The server could not be reached. Check your connection.')}</h1>
      {open === 'closed' ? <p className="mt-2 text-[14px] text-[var(--text-dim)]">{t('It was closed or changed for a new one. Ask whoever sent it to you.')}</p> : <Quiet className={`mt-4 ${tall}`} onClick={() => { setOpen('loading'); void load() }}>{t('Try again')}</Quiet>}
    </div>)

  return frame(<>
    <header>
      <p className="text-[14px] text-[var(--text-dim)]">{t('{{who}} asks you for the model', { who: receiver })}</p>
      <h1 className="mt-0.5 text-[24px] font-semibold leading-tight tracking-[-0.015em] [overflow-wrap:anywhere]">{asks?.name}</h1>
      {asks?.note && <p className="mt-2 text-[14.5px] whitespace-pre-line [overflow-wrap:anywhere]" data-testid="deliver-note">{asks.note}</p>}
      {(min > 0 || asks?.ids_name) && <div className="mt-2 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{asks?.ids_name && <p>{t('Asked for: what the file {{name}} says', { name: asks.ids_name })}</p>}{min > 0 && <p>{t('Asked for: at least {{min}} out of 100', { min })}</p>}</div>}
    </header>

    <section className="mt-5" onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files) }}>
      <input ref={input} type="file" accept=".ifc" multiple hidden data-testid="deliver-file" onChange={(e) => { add(e.target.files ?? []); e.target.value = '' }} />
      {rows.length === 0 && (
        <div className={`rounded-[14px] border-2 border-dashed px-4 py-10 text-center ${over ? 'border-[var(--accent)]' : 'border-[var(--border)]'}`}>
          <p className="text-[16px] font-medium">{t('Drop your IFC files here')}</p>
          <Primary className={`mt-3 ${tall} !px-5`} onClick={() => input.current?.click()}>{t('Choose files')}</Primary>
          <p className="mt-3 text-[13px] text-[var(--text-dim)]">{t('No account needed. Each file is checked here, on your computer, before you send it.')}</p>
        </div>
      )}
      {rows.length > 0 && (
        <ul className={`rounded-[14px] border divide-y divide-[var(--border)] ${over ? 'border-[var(--accent)]' : 'border-[var(--border)]'}`} data-testid="deliver-rows">
          {rows.map((r) => {
            const now = sending?.id === r.id, ok = r.is === 'ready' && r.score >= min && !r.specs.length
            return (
              <li key={r.id} data-is={r.is} className="flex gap-3 px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-medium [overflow-wrap:anywhere]">{r.file.name} <span className="font-normal text-[13px] text-[var(--text-dim)] whitespace-nowrap">{sizeText(r.file.size, lang)}</span></p>
                  {now ? <p role="status" className="mt-1 text-[13px] text-[var(--text-dim)] tabular-nums">{t('Sending… {{pct}} %', { pct: sending.pct })}</p>
                    : r.is === 'waiting' ? <p className="mt-1 text-[13px] text-[var(--text-dim)]">{t('Waiting its turn')}</p>
                      : r.is === 'checking' ? <p role="status" className="mt-1 text-[13px] text-[var(--text-dim)] tabular-nums">{t('Checking it here… {{pct}} %', { pct: r.pct })}</p>
                        : r.is === 'ready' ? <div className="mt-1"><StandingText s={ok ? 'meets' : 'fails'} note={!ok && r.score < min ? t('{{score}} out of 100, and at least {{min}} is asked for', { score: r.score, min }) : t('{{score}} out of 100', { score: r.score })} />{!ok && <>{/* With points enough, the rest is not asked for: naming it hides what is. */}<Faults specs={r.specs} rules={r.score < min ? r.rules : []} help /><p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('You can send it like this. {{who}} will see what is missing.', { who: receiver })}</p></>}</div>
                          : <p role="alert" className={`mt-1 text-[13px] ${r.is === 'unchecked' ? 'text-[var(--text-dim)]' : 'text-[var(--danger)]'}`}>{r.is === 'unchecked' ? t('It could not be checked here. It is checked again when it arrives.') : r.is === 'cut' ? t('This file is cut short. Export it or download it again.') : r.is === 'heavy' ? t('It is larger than the {{mb}} MB that can be received.', { mb: max }) : t('This is not an IFC. Export it as IFC from your program: a file with only its name changed does not work.')}</p>}
                </div>
                {!sending && <button type="button" aria-label={t('Remove {{name}}', { name: r.file.name })} onClick={() => setRows((l) => l.filter((x) => x.id !== r.id))} className="shrink-0 -mr-2 h-[44px] w-[44px] sm:h-[32px] sm:w-[32px] inline-flex items-center justify-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><X size={16} aria-hidden /></button>}
              </li>
            )
          })}
        </ul>
      )}
      {rows.length > 0 && (
        <form className="mt-4" noValidate onSubmit={(e) => { e.preventDefault(); void send() }}>
          {me ? <p className="text-[13px] text-[var(--text-dim)]">{t('You send as {{name}}.', { name: me.name })} <button type="button" className="min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline" onClick={() => { dropSender(link); setMe(null); setName(''); setContact('') }}>{t('It is not me')}</button></p>
            : ready.length > 0 && <div className="grid gap-3 sm:grid-cols-2">
              <div><Field label={t('Your company')}><input ref={who} className={`${inputClass} !h-[44px] !text-[16px] sm:!text-[14px]`} autoComplete="organization" maxLength={120} value={name} aria-invalid={asked && name.trim().length < 2} onChange={(e) => setName(e.target.value)} /></Field>{asked && name.trim().length < 2 && <p role="alert" className="mt-1 text-[13px] text-[var(--danger)]">{t('Write the name of your company')}</p>}</div>
              <Field label={t('Your e-mail, if you want them to write to you')}><input type="email" className={`${inputClass} !h-[44px] !text-[16px] sm:!text-[14px]`} autoComplete="email" maxLength={160} value={contact} onChange={(e) => setContact(e.target.value)} /></Field>
            </div>}
          {error && <p role="alert" className="mt-3 text-[13.5px] text-[var(--danger)]">{error}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {(ready.length > 0 || working) && <Primary type="submit" className={`${tall} !px-5`} disabled={!ready.length || working || !!sending}>{sending ? t('Sending… {{pct}} %', { pct: sending.pct }) : many('Send {{n}} file/Send {{n}} files', Math.max(1, ready.length))}</Primary>}
            <Quiet className={tall} disabled={!!sending} onClick={() => input.current?.click()}>{t('Add more files')}</Quiet>
          </div>
        </form>
      )}
      {sent && <p ref={said} tabIndex={-1} role="status" data-testid="deliver-sent" className="mt-5 text-[15px] font-medium outline-none">{sent === 'again' ? t('You had already sent it: its answer is below.') : <>✓ {t('Sent. {{who}} will see it in their project.', { who: receiver })} <span className="font-normal text-[var(--text-dim)]">{t('Keep this link: the answer appears here.')}</span></>}</p>}
    </section>

    {list.length > 0 && (
      <section className="mt-8" aria-labelledby="deliver-list">
        <h2 id="deliver-list" className="text-[16px] font-semibold">{t('What you have sent')}</h2>
        <ul className="mt-1 divide-y divide-[var(--border)]">
          {list.map((d) => {
            const s = standing(d), score = d.score === null || s === 'broken' ? '' : s === 'fails' && d.score < min ? t('{{score}} out of 100, and at least {{min}} is asked for', { score: d.score, min }) : t('{{score}} out of 100', { score: d.score })
            return (
              <li key={d.id} className="py-3.5" data-testid="deliver-item">
                <p className="text-[14.5px] [overflow-wrap:anywhere]">{d.file_name} <span className="text-[13px] text-[var(--text-dim)] whitespace-nowrap">{fmt(d.received_at)}</span></p>
                <div className="mt-0.5"><StandingText s={s} note={score} /></div>
                {d.by_person && d.reason && <p className="mt-1 text-[14px] whitespace-pre-line [overflow-wrap:anywhere]">{d.reason}</p>}
                {(s === 'fails' || s === 'returned') && <Faults specs={d.specs ?? []} rules={d.score !== null && d.score < min ? (d.rules ?? []).map((x) => ({ rule: x.rule_id, n: x.count })) : []} help />}
                <details className="mt-1.5 text-[12.5px] text-[var(--text-dim)]"><summary className="cursor-pointer py-1 hover:text-[var(--text)]">{t('Receipt')}</summary><dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1"><dt>{t('Received')}</dt><dd>{fmt(d.received_at)}</dd><dt>{t('Fingerprint of the file')}</dt><dd className="font-mono [overflow-wrap:anywhere]">{d.file_hash}</dd></dl></details>
              </li>
            )
          })}
        </ul>
      </section>
    )}
    <p className="mt-10 text-[12.5px] text-[var(--text-dim)]"><a className="hover:underline" href="/" target="_blank" rel="noopener">{t('Free for whoever sends. You can also open and check any model in the viewer, without an account.')}</a></p>
  </>)
}
