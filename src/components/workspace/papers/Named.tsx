// The delivery notes that an invoice names: the ones of this project open with a
// press. Of the others it is only said that no paper here has that number: it may
// be a scan, that has no words, and then its number is there when somebody writes it.

import { firmKey } from '../../../lib/workspace/papers/note-words'
import type { Model, Paper } from './model'
import { useY } from './strings'

const key = (s: string): string => s.replace(/[^\p{L}\p{N}]/gu, '').toUpperCase()
/** The papers with that number, of the same supplier as far as it is known. */
export function withNumber(m: Pick<Model, 'list'>, x: Paper, number: string): Paper[] {
  const mine = firmKey(x.i.data.supplier?.v ?? ''), l = m.list.filter((q) => q !== x && (q.i.data.kind ?? 'note') === 'note' && !q.newest && key(q.i.data.number?.v ?? '') === key(number))
  return l.filter((q) => { const its = firmKey(q.i.data.supplier?.v ?? ''); return !mine || !its || its === mine })
}
export default function Named({ m, x, onOpen, link }: { m: Model; x: Paper; onOpen: (id: string) => void; link: string }) {
  const y = useY(), names = x.i.data.names; if (!names?.length) return null
  const l = names.map((n) => ({ n, at: withNumber(m, x, n) })), lost = l.some((q) => !q.at.length), scans = m.list.filter((q) => q.k?.note?.is === 'scan' && !q.i.data.number).length
  return (
    <div data-testid="paper-named" className="mt-2"><p className="text-[12px] text-[var(--text-dim)]">{y('Delivery notes that it names')}</p>
      <ul className="m-0 list-none p-0">{l.map(({ n, at }) => <li key={n} className="flex min-h-[28px] flex-wrap items-center gap-x-2">{at.length ? at.map((q) => <button key={q.p.id} type="button" onClick={() => onOpen(q.p.id)} className={link}>{at.length > 1 ? `${n} · ${q.i.name}` : n}</button>) : <span>{n} <span className="text-[var(--text-dim)]">{y('No paper here has this number.')}</span></span>}</li>)}</ul>
      {lost && scans > 0 && <p className="text-[12px] text-[var(--text-dim)]">{y('Pictures here without a number written: {{n}}. It could be one of them.', { n: scans })}</p>}
    </div>)
}
