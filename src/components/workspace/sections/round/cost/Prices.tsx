// The prices of a project, one per kind of element of this model. None is filled
// in by us, and one that can be read in two ways is asked again, never guessed.

import { useId, useRef, useState } from 'react'
import { Dialog, Field, Primary, Quiet, inputClass } from '../../../ui'
import HelpButton from '../../../help/HelpButton'
import { EXAMPLES } from '../../../../../lib/workspace/help/entries'
import { setPrices, type Project } from '../../../../../lib/workspace/projects/model'
import { changeProjects } from '../../../../../lib/workspace/projects/store'
import { isCurrency, parsePrice, priceKey, type ParsedPrice } from '../../../../../lib/workspace/round/cost'
import type { CostLine, Price, PriceUnit } from '../../../../../lib/workspace/round/cost-types'
import { classText } from '../../../../../lib/workspace/round-send/minutes'
import { useS } from '../send/strings'

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'MXN', 'COP', 'ARS', 'CLP', 'PEN', 'BRL', 'CAD', 'AUD', 'SEK', 'NOK', 'DKK', 'PLN', 'JPY', 'CNY', 'THB', 'INR', 'AED']
const AT_HOME: Record<string, string> = { US: 'USD', GB: 'GBP', CH: 'CHF', MX: 'MXN', CO: 'COP', AR: 'ARS', CL: 'CLP', PE: 'PEN', BR: 'BRL', CA: 'CAD', AU: 'AUD', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', JP: 'JPY', CN: 'CNY', TH: 'THB', IN: 'INR', AE: 'AED' }
/** Bought one by one, also when they have a volume. */
const BY_UNIT = new Set(['IFCDOOR', 'IFCWINDOW', 'IFCFURNISHINGELEMENT', 'IFCFURNITURE', 'IFCSANITARYTERMINAL', 'IFCLIGHTFIXTURE', 'IFCFLOWTERMINAL', 'IFCSTAIR', 'IFCSTAIRFLIGHT', 'IFCRAMP', 'IFCRAILING'])

interface Row { key: string; name: string; unit: PriceUnit; text: string; /** What was there, to keep it as it is when nobody touches it. */ was: Price | null; shown: string }

export default function Prices({ project, lines, onClose }: { project: Project; lines: readonly CostLine[]; onClose: () => void }) {
  const { s, tr, lang } = useS(), id = useId(), box = useRef<HTMLDivElement>(null), plain = (n: number): string => n.toLocaleString(lang, { useGrouping: false, maximumFractionDigits: 6 })
  const [currency, setCurrency] = useState(() => project.prices?.currency ?? AT_HOME[/-([A-Z]{2})\b/.exec(navigator.language)?.[1] ?? ''] ?? 'EUR')
  const [rows, setRows] = useState<Row[]>(() => lines.map((l) => {
    const key = priceKey(l.ifcClass), was = project.prices?.prices[key] ?? null, shown = was ? plain(was.price) : ''
    return { key, name: classText(tr, l.ifcClass), unit: was?.unit ?? (BY_UNIT.has(key) || l.volumeBefore + l.volumeAfter <= 0 ? 'unit' : 'm3'), text: shown, was, shown }
  }))
  const [asked, setAsked] = useState(false), [failed, setFailed] = useState(false)
  const read = (r: Row): ParsedPrice => (r.was && r.text === r.shown ? { ok: true, value: r.was.price } : parsePrice(r.text))
  const trouble = (r: Row): string => {
    const p = read(r)
    if (p.ok || p.why === 'empty') return ''
    if (p.why === 'ambiguous') { const digits = r.text.replace(/\D/g, ''); return s('It can be {{a}} or {{b}}. Write it without a thousands separator.', { a: plain(Number(digits)), b: plain(Number(digits) / 1000) }) }
    return p.why === 'too-big' ? s('It is too big for a price.') : s('Write a number, like {{n}}.', { n: plain(Number(EXAMPLES.price)) })
  }
  const change = (key: string, o: Partial<Row>): void => setRows((l) => l.map((r) => (r.key === key ? { ...r, ...o } : r)))

  const save = (): void => {
    const bad = rows.findIndex((r) => trouble(r))
    if (bad >= 0) { setAsked(true); box.current?.querySelectorAll<HTMLInputElement>('input[data-price]')[bad]?.focus(); return }
    const seen = new Set(rows.map((r) => r.key))
    // The ones of kinds this model does not have stay as they were.
    const prices: Record<string, Price> = Object.fromEntries(Object.entries(project.prices?.prices ?? {}).filter(([k]) => !seen.has(k)))
    for (const r of rows) { const p = read(r); if (p.ok) prices[r.key] = { unit: r.unit, price: p.value } }
    const now = new Date().toISOString()
    if (changeProjects((l) => setPrices(l, project.id, Object.keys(prices).length ? { currency, prices, updated: now } : null, now))) onClose(); else setFailed(true)
  }
  return (
    <Dialog title={s('Prices of the project')} size="lg" onClose={onClose} footer={<><Quiet className="!h-[44px] sm:!h-[34px]" onClick={onClose}>{s('Cancel')}</Quiet><Primary className="!h-[44px] sm:!h-[34px]" onClick={save}>{s('Save prices')}</Primary></>}>
      <div ref={box}>
        <div data-help-host className="mb-4 text-[13.5px] text-[var(--text-dim)]">{s('Fill in only the ones you know. They stay in this project.')}<HelpButton id="price" name={s('Price')} className="ml-1" /></div>
        <Field label={s('Currency')} className="max-w-[140px] mb-3"><select className={`${inputClass} !h-[44px] sm:!h-[34px]`} value={currency} onChange={(e) => setCurrency(e.target.value)}>{[...new Set([currency, ...CURRENCIES])].filter(isCurrency).map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
        <ul className="divide-y divide-[var(--border)]">
          {rows.map((r, k) => {
            // While it is being written, only what is wrong for sure; on saving, all of it.
            const said = asked ? trouble(r) : ''
            return (
              <li key={r.key} data-class={r.key} className="py-2.5">
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1.5">
                  <span className="basis-full sm:basis-auto sm:flex-1 min-w-0 text-[13.5px] [overflow-wrap:anywhere]">{r.name}</span>
                  <input data-price inputMode="decimal" autoComplete="off" maxLength={24} aria-label={`${s('Price')}: ${r.name}`} aria-invalid={!!said} aria-describedby={said ? `${id}e${k}` : undefined} value={r.text} onChange={(e) => change(r.key, { text: e.target.value })} onBlur={() => { const p = read(r); if (!p.ok && p.why !== 'empty') setAsked(true) }} className={`${inputClass} !h-[44px] sm:!h-[34px] flex-1 sm:flex-none sm:!w-[110px] text-right tabular-nums ${said ? '!border-[var(--danger)]' : ''}`} />
                  <select aria-label={`${s('Unit')}: ${r.name}`} value={r.unit} onChange={(e) => change(r.key, { unit: e.target.value as PriceUnit })} className={`${inputClass} !h-[44px] sm:!h-[34px] flex-1 sm:flex-none sm:!w-[130px]`}><option value="unit">{s('per unit')}</option><option value="m3">{s('per m³')}</option></select>
                </div>
                {said && <p id={`${id}e${k}`} role="alert" className="mt-1 text-[12.5px] text-[var(--danger)]">{said}</p>}
              </li>
            )
          })}
        </ul>
        {failed && <p role="alert" className="mt-3 text-[13px] text-[var(--danger)]">{s('Not saved: this browser has no space left.')}</p>}
      </div>
    </Dialog>
  )
}
