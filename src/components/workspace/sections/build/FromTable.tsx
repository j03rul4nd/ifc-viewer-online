// Days from a table: one column names the piece, another one or two say its days.
// How many rows found theirs is said before anything is kept.

import { useMemo, useRef, useState } from 'react'
import { indexOf, dayColumns, joinDays, orderIn } from '../../../../lib/workspace/build/table'
import { shownOf, type DaysSaid } from '../../../../lib/workspace/build/said'
import { sayDay, type Order } from '../../../../lib/workspace/build/say-day'
import { partOf, type Job } from '../../../../lib/workspace/build/join'
import { propose } from '../../../../lib/workspace/tables/find'
import { headOf, namesOf } from '../../../../lib/workspace/tables/head'
import { readTable } from '../../../../lib/workspace/tables/read'
import { NotTable } from '../../../../lib/workspace/tables/sheet'
import type { Sheet, Table } from '../../../../lib/workspace/tables/types'
import { Tick } from '../../kit/Bits'
import { shortName } from '../round/review/say'
import { fillBook, fillRows, nameToSay } from '../../../../lib/workspace/build/fill'
import { saveBlob } from '../issues/shared'
import { Banner, Choose, Field, Fold, inputClass, Primary, Quiet } from '../../ui'
import { longDay } from './say'
import { useB } from './strings'

interface Props { job: Job; onSave: (l: Array<{ stream: string; set: Partial<DaysSaid> }>, text: string) => Promise<boolean>; onClose: () => void }
interface Cols { key: number; start: number; end: number }

export default function FromTable({ job, onSave, onClose }: Props) {
  const { f, parts } = job, [without, setWithout] = useState<ReadonlySet<string> | null>(null), { t, many, lang } = useB(), pick = useRef<HTMLInputElement>(null), [book, setBook] = useState<{ name: string; table: Table } | null>(null), [bad, setBad] = useState(''), [n, setN] = useState(0), [mine, setMine] = useState<Partial<Cols>>({}), [order, setOrder] = useState<Order | null>(null), [over, setOver] = useState(false), [busy, setBusy] = useState(false), [bare, setBare] = useState(0)
  const ix = useMemo(() => indexOf(f, shortName), [f]), sheet: Sheet | undefined = book?.table.sheets[n]
  const example = useMemo(() => nameToSay(f, shortName), [f])
  const look = useMemo(() => { if (!sheet) return null; const p = propose(sheet, ix), head = p.best ? p.head : headOf(sheet.rows), names = namesOf(sheet, head); return { p, head, names, days: dayColumns(sheet, head, names) } }, [sheet, ix])
  const cols: Cols | null = look && { key: mine.key ?? look.p.best?.column ?? -1, start: mine.start ?? look.days.start, end: mine.end ?? look.days.end }, fit = look && cols && look.p.fits.find((x) => x.column === cols.key)
  // Written like the person does, until a day of the column says otherwise.
  const usual: Order = lang.startsWith('en') && /us/i.test(navigator.language) ? 'mdy' : 'dmy', guess = sheet && look && cols && cols.start >= 0 ? orderIn(sheet, look.head, [cols.start, cols.end], usual) : null, use = order ?? guess?.order ?? usual
  const j = useMemo(() => (sheet && look && cols && fit && cols.start >= 0 ? joinDays(f, ix, sheet, { head: look.head, column: cols.key, by: fit.by }, cols.start, cols.end, use) : null), [sheet, look, cols?.key, cols?.start, cols?.end, fit, use, f, ix]) // eslint-disable-line react-hooks/exhaustive-deps

  // One table may speak of several models: each one keeps its own rows. Two models may have pieces with the same name,
  // so without the GlobalId only the model where most of them are is taken, unless the person says more.
  const split = useMemo(() => {
    if (!j) return []
    const at = new Map<string, number[]>(); f.things.forEach((x, i) => { const l = at.get(x.g); if (l) l.push(i); else at.set(x.g, [i]) })
    const l = parts.map((p) => ({ p, rows: j.rows.filter(([g]) => at.get(g)?.some((i) => partOf(parts, i) === p)) })).filter((x) => x.rows.length > 0)
    // As they are counted afterwards: the parts of a whole have its days too.
    return l.map((x) => { const s = shownOf(x.p.f, { from: 'table', rows: x.rows }); return { ...x, n: s && s !== 'ask' && s.from === 'table' ? s.build.pieces.length : 0 } })
  }, [j, f, parts]), usualOut = useMemo(() => { const top = Math.max(0, ...split.map((x) => x.n)); return new Set(fit?.by === 'guid' ? [] : split.filter((x) => x.n < top).map((x) => x.p.stream)) }, [split, fit?.by]), out = without ?? usualOut, taken = split.filter((x) => !out.has(x.p.stream)), pieces = taken.reduce((n, x) => n + x.n, 0)

  const kept = new Set(taken.flatMap((x) => x.rows.map(([g]) => g))), shared = (j?.several ?? []).map((s) => ({ key: s.key, n: s.guids.filter((g) => kept.has(g)).length })).filter((s) => s.n > 1)
  const fill = (): void => { const l = fillRows(f, shortName); if (!l.rows.length) { setBad(t('The pieces of this model have no name.')); return } setBare(l.nameless); saveBlob(`${t('Days of the pieces')}.xlsx`, new Blob([fillBook(l.rows, [t('Piece'), t('Floor'), t('Pieces'), t('It begins'), t('It ends')], t('Days of the pieces')) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })) }
  const give = <div className="mt-2 text-[13px]"><Quiet onClick={fill}>{t('Download a table to fill in')}</Quiet><p className="mt-1 text-[var(--text-dim)]">{t('It has the pieces of this model, with their floor and how many there are. Write the days and bring it back.')}</p>{bare > 0 && <p className="text-[var(--text-dim)]">{many('{{n}} piece has no name and is not in it./{{n}} pieces have no name and are not in it.', bare)}</p>}</div>
  const open = async (file: File | undefined): Promise<void> => {
    if (!file) return
    setBad(''); setMine({}); setOrder(null); setWithout(null); setN(0); setBook(null)
    try {
      const table = readTable(new Uint8Array(await file.arrayBuffer()), file.name); if (!table.sheets.some((s) => s.rows.length)) { setBad(t('There is nothing in this table.')); return }
      // The first sheet that speaks of the pieces of this model.
      const at = table.sheets.findIndex((s) => propose(s, ix).best); setN(Math.max(0, at)); setBook({ name: file.name, table })
    } catch (e) { setBad(e instanceof NotTable && e.why === 'locked' ? t('This table has a password. Save it without one and bring it again.') : t('This file cannot be read as a table. Save it as .xlsx or .csv and bring it again.')) }
  }
  const save = async (): Promise<void> => { if (!j || !book || busy) return; setBusy(true); setBad(''); const ok = await onSave(taken.map((x) => ({ stream: x.p.stream, set: { from: 'table', file: book.name, rows: x.rows, lost: j.missing.length } })), many('{{n}} piece has its days./{{n}} pieces have their days.', pieces)); setBusy(false); if (!ok) setBad(t('It could not be kept: this browser has no room left.')) }
  const column = (label: string, value: number, set: (n: number) => void, l: readonly number[], none?: string): React.ReactNode => <Field label={label}><select className={inputClass} value={value} onChange={(e) => set(Number(e.target.value))}>{(value < 0 || none !== undefined) && <option value={-1}>{none ?? t('Choose a column')}</option>}{l.map((c) => <option key={c} value={c}>{look!.names[c]}</option>)}</select></Field>
  const sample = sheet && look && cols && cols.start >= 0 ? sheet.rows.slice(look.head).map((r) => r[cols.start] ?? '').find((v) => { const a = sayDay(v, 'dmy'), b = sayDay(v, 'mdy'); return a !== null && b !== null && a !== b }) : undefined
  return (
    <section data-testid="build-table" aria-label={t('Bring the days from a table')} className="max-w-[720px]" onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); void open(e.dataTransfer.files[0]) }}>
      <h2 className="text-[15px] font-semibold">{t('Bring the days from a table')}</h2>
      <input ref={pick} type="file" accept=".csv,.tsv,.txt,.xlsx,.xlsm" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void open(e.target.files?.[0]); e.target.value = '' }} />
      {!book && <div className={`mt-3 rounded-[8px] border border-dashed px-5 py-8 text-center transition-colors ${over ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border-strong,var(--border))]'}`}>
        <p className="text-[13px]">{t('Excel or CSV: one column with the piece, and another one with its day.')}</p>
        <div className="mt-3 flex justify-center gap-2"><Primary onClick={() => pick.current?.click()}>{t('Choose the table')}</Primary><Quiet onClick={onClose}>{t('Cancel')}</Quiet></div>
        {give}
      </div>}
      {bad && <div role="alert" className="mt-3"><Banner tone="danger" title={bad} /></div>}
      {book && look && cols && <div className="mt-3 space-y-4">
        <p className="text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{book.name} · <button type="button" onClick={() => pick.current?.click()} className="underline underline-offset-4 min-h-[28px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{t('Another table')}</button></p>
        {book.table.sheets.length > 1 && <Field label={t('Sheet')}><select className={inputClass} value={n} onChange={(e) => { setN(Number(e.target.value)); setMine({}); setOrder(null) }}>{book.table.sheets.map((s, i) => <option key={i} value={i}>{s.name}</option>)}</select></Field>}
        {!look.p.best ? <Banner tone="warn" title={t('No column of this table names a piece of the model.')}>{t('It has to have the GlobalId, the code or the name that each piece has in the model.')}{example && <span className="block">{t('A name of this model: “{{name}}”.', { name: example })}</span>}{give}</Banner> : !look.days.days.length ? <Banner tone="warn" title={t('No column of this table has days.')} /> : <>
          <div className="grid sm:grid-cols-3 gap-3">
            {column(t('The piece'), cols.key, (key) => setMine({ ...mine, key }), [...new Set(look.p.fits.map((x) => x.column))])}
            {column(t('It begins'), cols.start, (start) => setMine({ ...mine, start }), look.days.days)}
            {column(t('It ends'), cols.end, (end) => setMine({ ...mine, end }), look.days.days)}
          </div>
          {sample !== undefined && guess && !guess.sure && <Choose label={t('What day is {{x}}?', { x: sample })} value={use} onChange={setOrder} options={(['dmy', 'mdy'] as const).map((id) => ({ id, label: longDay(sayDay(sample, id)!, lang) }))} />}
          {j && <div role="status" className="text-[13px] space-y-1">
            <p className="font-medium">{many('{{n}} piece will have its days./{{n}} pieces will have their days.', pieces)}</p>
            <p className="text-[var(--text-dim)]">{t('{{a}} of {{b}} rows have found their piece.', { a: j.found, b: j.of })}</p>
            {shared.length > 0 && <Fold label={many('{{n}} name is of several pieces: its days are for all of them/{{n}} names are of several pieces: their days are for all of them', shared.length)}><ul className="text-[13px] text-[var(--text-dim)] max-h-[200px] overflow-y-auto">{shared.slice(0, 200).map((s) => <li key={s.key} className="[overflow-wrap:anywhere]">{s.key}: {many('{{n}} piece/{{n}} pieces', s.n)}</li>)}</ul></Fold>}
            {split.length > 1 && <fieldset className="py-1"><legend className="text-[var(--text-dim)]">{t('In these models')}</legend>{split.map((x) => <Tick key={x.p.stream} checked={!out.has(x.p.stream)} onChange={(on) => { const n = new Set(out); if (on) n.delete(x.p.stream); else n.add(x.p.stream); setWithout(n) }}>{x.p.name} <span className="text-[var(--text-dim)] tabular-nums">{many('{{n}} piece/{{n}} pieces', x.n)}</span></Tick>)}</fieldset>}
            {j.missing.length > 0 && <Fold label={many('{{n}} row that is not in the model/{{n}} rows that are not in the model', j.missing.length)}><ul className="text-[13px] text-[var(--text-dim)] max-h-[200px] overflow-y-auto">{j.missing.slice(0, 200).map((m) => <li key={m.row}>{t('Row {{n}}', { n: m.row })}: {m.key || '—'}</li>)}</ul>{example && <p className="mt-1 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{t('A name of this model: “{{name}}”.', { name: example })}</p>}</Fold>}
            {j.dayless.length > 0 && <p className="text-[var(--text-dim)]">{many('{{n}} row has no day that can be read: {{rows}}/{{n}} rows have no day that can be read: {{rows}}', j.dayless.length, { rows: `${j.dayless.slice(0, 8).join(', ')}${j.dayless.length > 8 ? '…' : ''}` })}</p>}
            {j.backwards.length > 0 && <p className="text-[var(--text-dim)]">{many('{{n}} row ends before it begins, and is read the other way round: {{rows}}/{{n}} rows end before they begin, and are read the other way round: {{rows}}', j.backwards.length, { rows: `${j.backwards.slice(0, 8).join(', ')}${j.backwards.length > 8 ? '…' : ''}` })}</p>}
          </div>}
        </>}
        <div className="flex flex-wrap gap-2"><Primary disabled={!taken.length || busy} onClick={() => void save()}>{t('See how it gets built')}</Primary><Quiet onClick={onClose}>{t('Cancel')}</Quiet></div>
      </div>}
    </section>
  )
}
