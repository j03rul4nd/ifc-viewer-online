// /admin → «Pruebas»: a link of a free trial for each company, how each one goes
// and what they answered. Founder-only, so in Spanish like the finance tab.

import { useCallback, useEffect, useState } from 'react'
import { addTrialDays, createTrial, listTrials, renewTrialLink, type AdminTrial } from '../../lib/cloud/admin-client'

const STATE: Record<AdminTrial['state'], [string, string]> = {
  waiting: ['Sin abrir', 'var(--text-dim)'], expired: ['Enlace caducado', 'var(--warning)'], running: ['En marcha', 'var(--success)'],
  asked: ['Tiene preguntas', 'var(--text)'], paused: ['En pausa: no contesta', 'var(--danger)'], ended: ['Terminada', 'var(--text-dim)'],
}
const PAY = { yes: 'Sí pagaría', not_yet: 'Todavía no', no: 'No pagaría' } as const
const day = (iso: string): string => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })
export const trialUrl = (token: string, origin = location.origin): string => `${origin}/workspace/trial#t=${token}`

export default function AdminTrials({ token }: { token: () => Promise<string | null> }) {
  const [rows, setRows] = useState<AdminTrial[] | null>(null), [label, setLabel] = useState(''), [days, setDays] = useState(90), [busy, setBusy] = useState(false)
  const [link, setLink] = useState<{ of: string; url: string } | null>(null), [copied, setCopied] = useState(false), [note, setNote] = useState('')
  const load = useCallback(async () => { const t = await token(), r = t ? await listTrials(t) : null; if (r?.ok) setRows(r.value.trials); else setNote('No se han podido leer las pruebas.') }, [token])
  useEffect(() => { void load() }, [load])
  /** Runs one thing on the server and reads the list again; what fails is said and nothing is lost. */
  const run = async <T,>(f: (t: string) => Promise<{ ok: true; value: T } | { ok: false; error: { code: string } }>, done?: (v: T) => void): Promise<void> => {
    if (busy) return
    setBusy(true); setNote('')
    const t = await token(), r = t ? await f(t) : null
    setBusy(false)
    if (!r?.ok) { setNote('No se ha podido hacer. No ha cambiado nada.'); return }
    done?.(r.value); void load()
  }
  const show = (of: string, tk: string): void => { setLink({ of, url: trialUrl(tk) }); setCopied(false) }
  const make = (): void => { if (label.trim()) void run((t) => createTrial(t, { label: label.trim(), days }), (v) => { show(v.trial.label, v.token); setLabel('') }) }
  const box = 'h-9 px-3 rounded-lg border border-[var(--border-control)] bg-transparent text-[13px]', btn = 'h-9 px-3.5 rounded-lg border border-[var(--border)] text-[12.5px] disabled:opacity-50'
  return (
    <div className="space-y-5 text-[13px]" data-testid="admin-trials">
      <section className="rounded-[16px] border border-[var(--border)] p-5">
        <h2 className="text-[15px] font-semibold">Dar una prueba</h2>
        <p className="mt-1 text-[var(--text-dim)] max-w-[70ch]">Un enlace para una empresa. Funciona una vez y empieza a contar el día que lo abren. Tienes 30 días para que lo usen.</p>
        <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); make() }}>
          <label className="grow max-w-[360px]"><span className="block text-[12px] text-[var(--text-dim)] mb-1">Para quién (solo lo ves tú)</span><input className={`${box} w-full`} maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Marta, Estudio Norte" /></label>
          <label><span className="block text-[12px] text-[var(--text-dim)] mb-1">Duración</span><select className={box} value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={60}>2 meses</option><option value={90}>3 meses</option></select></label>
          <button type="submit" disabled={busy || !label.trim()} className={`${btn} bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)]`}>Crear enlace</button>
        </form>
        {link && <div role="status" className="mt-4 rounded-lg border border-[var(--border)] p-3">
          <p>Enlace para <strong>{link.of}</strong>. Cópialo ahora: después solo se puede hacer otro nuevo.</p>
          <div className="mt-2 flex gap-2"><input readOnly aria-label="Enlace de la prueba" value={link.url} onFocus={(e) => e.currentTarget.select()} className={`${box} flex-1 min-w-0 font-mono text-[11.5px]`} />
            <button type="button" className={btn} onClick={() => { void navigator.clipboard.writeText(link.url).then(() => setCopied(true), () => setCopied(false)) }}>{copied ? 'Copiado' : 'Copiar'}</button></div>
        </div>}
        {note && <p role="alert" className="mt-3 text-[var(--danger)]">{note}</p>}
      </section>
      {rows && rows.length === 0 && <p className="text-[var(--text-dim)]">Todavía no has dado ninguna prueba.</p>}
      {rows?.map((x) => (
        <section key={x.id} className="rounded-[16px] border border-[var(--border)] p-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-[15px] font-semibold">{x.label}</h3>
            <span className="font-medium" style={{ color: x.pays ? 'var(--success)' : STATE[x.state][1] }}>{x.pays ? 'Ya paga' : STATE[x.state][0]}</span>
            <span className="text-[var(--text-dim)]">{x.started_at && x.ends_at ? `${x.company ?? ''} · del ${day(x.started_at)} al ${day(x.ends_at)}` : `${x.days} días · enlace válido hasta el ${day(x.open_until)}`}</span>
            <span className="ml-auto flex gap-2">
              {!x.started_at && <button type="button" disabled={busy} className={btn} onClick={() => void run((t) => renewTrialLink(t, x.id), (v) => show(x.label, v.token))}>Hacer otro enlace</button>}
              {x.started_at && !x.pays && x.days <= 336 && <button type="button" disabled={busy} className={btn} onClick={() => void run((t) => addTrialDays(t, x.id, x.days + 30))}>Dar 30 días más</button>}
            </span>
          </div>
          {x.answers.map((a) => (
            <div key={a.at} className="mt-3 pt-3 border-t border-[var(--border)]">
              <p className="text-[12px] text-[var(--text-dim)]">{day(a.at)} · <span style={{ color: a.would_pay === 'yes' ? 'var(--success)' : undefined }}>{PAY[a.would_pay]}</span></p>
              <p className="mt-1 whitespace-pre-wrap"><span className="text-[var(--text-dim)]">Lo usan para: </span>{a.used_for}</p>
              <p className="mt-1 whitespace-pre-wrap"><span className="text-[var(--text-dim)]">Les falta: </span>{a.missing}</p>
              {a.quote && <blockquote className="mt-2 pl-3 border-l-2 border-[var(--accent)]">«{a.quote}» <span className="text-[var(--text-dim)]">{a.quote_by}. Permite publicarla; hay que poner que probó el producto gratis.</span></blockquote>}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
