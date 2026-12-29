// What is different in this table from the one it takes the place of.

import { useEffect, useState } from 'react'
import type { TableJoin } from '../../../../lib/evidence/types'
import type { Difference, FileRef } from '../../../../lib/workspace/tables/desk'
import { changesBetween, type Answer } from '../../../../lib/workspace/tables/run'
import { listText } from '../../sections/round/clash/strings'
import type { Asking } from './asking'
import { dim, Fold } from './parts'
import type { Words } from './strings'

const MOST = 200, list = 'm-0 p-0 list-none max-h-[260px] overflow-auto text-[13px] [overflow-wrap:anywhere]'
export function Changed({ before, after, asking, sheet, words }: { before: FileRef & { key: TableJoin | null }; after: FileRef & { key: TableJoin | null }; asking: Asking; sheet: string; words: Words }) {
  const { t, many, num, lang } = words, [got, setGot] = useState<Answer<Difference | 'no-sheet' | 'no-column'> | null>(null), ask = JSON.stringify({ ...asking, before, after, sheet })
  useEffect(() => { let on = true; setGot(null); void changesBetween(JSON.parse(ask) as Parameters<typeof changesBetween>[0]).then((r) => { if (on) setGot(r) }); return () => { on = false } }, [ask])
  const name = before.name, line = (text: string) => <p data-testid="table-changes" className={`mt-2 ${dim}`}>{text}</p>
  if (!got) return line(t('Comparing it with {{name}}…', { name }))
  if (!got.ok) return line(t('It cannot be compared with {{name}}: that file does not open here.', { name }))
  const c = got.value
  if (c === 'no-sheet') return line(t('It cannot be compared with {{name}}: they have no sheet with the same name.', { name }))
  if (c === 'no-column') return line(t('It cannot be compared with {{name}}: no column in both names their rows.', { name }))

  const n = c.changed.length + c.added.length + c.gone.length, bare = Math.max(c.bare.before, c.bare.after), val = (v: string | null): string => (v === null ? t('no result saved') : v || t('nothing'))
  const notes = [
    c.unclear.length ? many('{{n}} value is in several rows, and which row changed is not known/{{n}} values are in several rows, and which row changed is not known', c.unclear.length) : '',
    c.columns.added.length ? t('New columns: {{list}}', { list: listText(lang, c.columns.added) }) : '', c.columns.gone.length ? t('Columns that are gone: {{list}}', { list: listText(lang, c.columns.gone) }) : '',
    bare ? many('{{n}} row has nothing in that column and is not compared/{{n}} rows have nothing in that column and are not compared', bare) : '', c.cut ? t('Only the rows that were read are compared.') : '',
  ].filter(Boolean)
  if (!n && !notes.length) return line(t('No row changed since {{name}}.', { name }))
  const some = (title: string, l: ReadonlyArray<{ key: string; row: number }>) => l.length > 0 && <div className="mt-2"><h4 className="text-[13px] font-medium">{title}</h4><ul className={`${list} text-[var(--text-dim)]`}>{l.slice(0, MOST).map((x) => <li key={x.row}>{x.key} · {t('Row {{n}}', { n: num(x.row) })}</li>)}{l.length > MOST && <li>{many('{{n}} more/{{n}} more', l.length - MOST)}</li>}</ul></div>
  return (
    <div data-testid="table-changes" data-n={n} className="mt-2">
      <Fold title={<span className="font-medium">{n ? many('{{n}} row changed since {{name}}/{{n}} rows changed since {{name}}', n, { name }) : t('No row changed since {{name}}.', { name })}</span>}>
        <p className={dim}>{t('Compared by the column “{{name}}”.', { name: c.column })}</p>
        {c.changed.length > 0 && <div className="mt-2"><h4 className="text-[13px] font-medium">{many('{{n}} row with other data/{{n}} rows with other data', c.changed.length)}</h4>
          <ul className={list}>{c.changed.slice(0, MOST).map((x) => <li key={x.row} className="py-1 border-b border-[var(--border)] last:border-0">{x.key} <span className="text-[var(--text-dim)]">· {t('Row {{n}}', { n: num(x.row) })}</span>{x.cells.map((v) => <span key={v.column} className="block text-[var(--text-dim)]">{t('{{column}}: {{before}} → {{after}}', { column: v.column, before: val(v.before), after: val(v.after) })}</span>)}</li>)}{c.changed.length > MOST && <li>{many('{{n}} more/{{n}} more', c.changed.length - MOST)}</li>}</ul></div>}
        {some(many('{{n}} new row/{{n}} new rows', c.added.length), c.added)}
        {some(many('{{n}} row that is gone/{{n}} rows that are gone', c.gone.length), c.gone)}
        {notes.length > 0 && <ul className={`mt-2 p-0 list-none ${dim}`}>{notes.map((x) => <li key={x}>{x}</li>)}</ul>}
      </Fold>
    </div>
  )
}
