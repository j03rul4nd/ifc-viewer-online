// What does not fit, said one by one and with its rows: the ones that are not in
// the model, the repeated ones, the ones that are not counted, and what was not read.

import { LISTED, type Look } from '../../../../lib/workspace/tables/desk'
import { Quiet } from '../../ui'
import { classText } from '../../sections/round/viewer/clash-strings'
import { listText } from '../../sections/round/clash/strings'
import { dim, Fold, tap } from './parts'
import type { Words } from './strings'

const list = 'm-0 p-0 list-none max-h-[220px] overflow-auto text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]'
export function Counts({ look, words, onSave }: { look: Look; words: Words; onSave: () => void }) {
  const { t, many, num, lang } = words, j = look.joined; if (!j) return null
  const { missing, repeated, several, apart, without: w } = j, by = look.key!.by, rowsText = (rows: readonly number[]): string => { const some = rows.slice(0, 12).map(num); return listText(lang, rows.length > 12 ? [...some, '…'] : some) }
  return (
    <div className="mt-2">
      {missing.n > 0 && <Fold testid="table-missing" title={many('{{n}} row is not in the model/{{n}} rows are not in the model', missing.n)}>
        <ul className={list}>{missing.first.map((m) => <li key={m.row}>{t('Row {{n}}', { n: num(m.row) })} · {m.key || (m.unsaved ? t('no result saved') : t('nothing in that column'))}</li>)}{missing.n > LISTED && <li>{t('The rest are in the list for Excel.')}</li>}</ul>
        <div className="mt-2"><Quiet className={tap} onClick={onSave}>{t('Take the list to Excel')}</Quiet></div>
      </Fold>}
      {repeated.n > 0 && by !== 'storey' && by !== 'zone' && <Fold testid="table-repeated" title={many('{{n}} value is in several rows/{{n}} values are in several rows', repeated.n)}>
        <ul className={list}>{repeated.first.map((r) => <li key={r.rows[0]}>{r.key} · {t('Row {{n}}', { n: rowsText(r.rows) })}</li>)}{repeated.n > repeated.first.length && <li>…</li>}</ul>
      </Fold>}
      {several.n > 0 && <Fold testid="table-several" title={many('{{n}} value is of several elements: its row is of all of them/{{n}} values are of several elements: their row is of all of them', several.n)}>
        <ul className={list}>{several.first.map((s) => <li key={s.rows[0]}>{many('{{name}}: {{n}} element/{{name}}: {{n}} elements', s.elements, { name: s.key })}</li>)}{several.n > several.first.length && <li>…</li>}</ul>
      </Fold>}
      {w.n > 0 && (by === 'storey' ? <p className={`${dim} py-1.5`}>{many('{{n}} level of the model has no row/{{n}} levels of the model have no row', w.n)}</p> : by === 'zone' ? <p className={`${dim} py-1.5`}>{many('{{n}} room or zone has no row/{{n}} rooms or zones have no row', w.n)}</p>
        : <Fold testid="table-without" title={many('{{n}} element of the same kinds has no row/{{n}} elements of the same kinds have no row', w.n)}>
          <ul className={list}>{w.byClass.filter((c) => c.n).map((c) => <li key={c.c} className="first-letter:uppercase">{t('{{what}}: {{without}} of {{of}}', { what: classText(lang, c.c, 'label'), without: num(c.n), of: num(c.of) })}</li>)}</ul>
        </Fold>)}
      {apart.length > 0 && <Fold testid="table-apart" title={many('{{n}} row is not counted, because it is a total, a title or the headings again/{{n}} rows are not counted, because they are totals, titles or the headings again', apart.length)}>
        <p className={dim}>{t('Row {{n}}', { n: rowsText(apart.map((a) => a.row)) })}</p>
      </Fold>}
    </div>
  )
}

/** What of the file is not here, or is not worked out. */
export function Limits({ look, words: { t, many, num, lang } }: { look: Look; words: Words }) {
  const cut = look.total > look.read
  const said = [
    cut ? t('It is very long: only the first {{shown}} rows were read, of {{of}}. The counts are of those.', { shown: num(look.read), of: num(look.total) }) : '',
    look.rows.length && look.rows[look.rows.length - 1].row < look.read ? t('Here you see the first {{shown}} rows of {{of}}.', { shown: num(look.rows[look.rows.length - 1].row), of: num(look.read) }) : '',
    look.columns > look.wide ? t('Only the first {{shown}} columns were read, of {{of}}.', { shown: num(look.wide), of: num(look.columns) }) : '',
    look.unsaved ? many('{{n}} cell has a formula whose result was not saved. Open the file in Excel, save it and bring it again./{{n}} cells have a formula whose result was not saved. Open the file in Excel, save it and bring it again.', look.unsaved) : '',
    look.hidden.length ? many('{{n}} sheet is hidden in the file and is not read: {{list}}/{{n}} sheets are hidden in the file and are not read: {{list}}', look.hidden.length, { list: listText(lang, look.hidden) }) : '',
    look.more ? many('{{n}} more sheet was not read, because there are too many./{{n}} more sheets were not read, because there are too many.', look.more) : '',
    look.macros ? t('It has macros inside. They are never run here.') : '',
  ].filter(Boolean)
  return said.length ? <ul data-testid="table-limits" className={`mt-2 p-0 list-none ${dim}`}>{said.map((x) => <li key={x}>{x}</li>)}</ul> : null
}
