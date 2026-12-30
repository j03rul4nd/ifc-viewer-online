// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { Proof } from '../../evidence/types'
import { isoDay } from './days'
import { onDay, takenOf, type SeenKind } from './was-there'

const DIR = 'fixtures/build-timeline/job/', truth = JSON.parse(readFileSync(`${DIR}truth.json`, 'utf8'))
const proofs = (JSON.parse(readFileSync(`${DIR}proofs.json`, 'utf8')) as Array<{ id: string; kind: string; name: string; file?: string; said?: string }>).map((x) => ({ v: 1, id: x.id, kind: x.kind, name: x.name, addedAt: '2027-06-20', read: { at: x.file ?? null }, said: x.said ? [{ id: 's', at: '', by: '', what: 'when', value: x.said, how: 'by-hand' }] : [] }) as unknown as Proof)

it('is, on ten days, the last one that is not after it, as in the truth', () => {
  for (const [day, kinds] of Object.entries(truth.seen as Record<string, Record<SeenKind, unknown>>)) for (const [kind, want] of Object.entries(kinds)) {
    const o = onDay(takenOf(proofs, kind as SeenKind), isoDay(day)!)
    expect({ id: o.now?.p.id ?? null, before: o.now ? o.before : null, prev: o.prev?.p.id ?? null, next: o.next?.p.id ?? null }, `${day} ${kind}`).toEqual(want)
  }
})
it('one without a date is never on a day', () => { expect(takenOf([...proofs].reverse(), 'photo').undated.map((p) => p.id)).toEqual(truth.undated) })
