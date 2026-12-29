// What was read of a paper of more-truth.tsv, against what it says: right, empty
// (the paper says it and nothing was read) or false. False has to be none.

import type { NoteRead } from '../note'

export interface Says { file: string; kind: string; number: string; date: string; total: string; net: string; money: string; names: string }
export function truthOf(tsv: string): Says[] {
  const [head, ...rows] = tsv.trim().split('\n').map((l) => l.split('\t'))
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])) as unknown as Says)
}
/** What was read, with the words of the table. */
export function saidBy(r: NoteRead): Omit<Says, 'file'> {
  const kind = r.is === 'note' ? r.kind ?? '?' : r.is
  return { kind, number: r.number?.v ?? '', date: r.day?.v ?? '', total: r.total?.v.toFixed(2) ?? '', net: r.net?.v.toFixed(2) ?? '', money: (r.total ?? r.net)?.money ?? '', names: (r.names ?? []).join(', ') }
}
export interface Verdict { right: number; empty: string[]; wrong: string[] }
export function judge(t: Says, r: NoteRead, v: Verdict): void {
  const got = saidBy(r)
  for (const k of ['kind', 'number', 'date', 'total', 'net', 'money', 'names'] as const) {
    if (got[k] === t[k]) { if (t[k]) v.right++ }
    // `other` is what is not recognised, and the screen says so: it is empty where there was something to read.
    else if (!got[k] || got[k] === '?' || (k === 'kind' && got.kind === 'other')) v.empty.push(`${t.file} · ${k}: ${t[k]}`)
    else v.wrong.push(`${t.file} · ${k}: “${got[k]}”, and it says “${t[k]}”`)
  }
}
