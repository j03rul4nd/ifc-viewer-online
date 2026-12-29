import { describe, expect, it } from 'vitest'
import type { Row } from '../../evidence/rows'
import type { Project } from '../projects/model'
import { HOUSE } from './options-truth'
import { opinionsOf } from './opinions'

let n = 0
const said = (who: unknown, of: string, at: string, why = 'light', undone = false): Row => ({ v: 1, id: `opinion:${++n}`, projectId: 'p', kind: 'opinion', said: [{ id: `s${n}`, at, by: String(who), from: 'person', set: { who, of, why }, ...(undone ? { undone: { at, by: 'x' } } : {}) }] }) as unknown as Row
const read = (p: Project, ...rows: Row[]): string[] => opinionsOf(p, '', rows).map((o) => `${o.who}:${o.pick}:${o.label}${o.old ? ':old' : ''}`)

describe('what each person thinks', () => {
  it('one line each, the last one they said, and nothing is counted', () => {
    expect(read(HOUSE, said('Ana', 'a2', '2026-12-09T12:00:00Z'), said('Marc', 'v3', '2026-12-09T13:00:00Z'), said('ana ', 'v3', '2026-12-10T10:00:00Z'))).toEqual(['Marc::v3', 'ana::v3'])
  })
  it('says when what they had in front is not the last one', () => expect(read(HOUSE, said('Ana', 'a1', '2026-12-03T12:00:00Z'))).toEqual(['Ana:~oA:A1:old']))
  it('not about an option that was already decided, nor from before anybody studied one', () => {
    expect(read(HOUSE, said('Ana', 'b1', '2026-12-05T12:00:00Z'), said('Marc', 'v1', '2026-12-01T12:00:00Z'))).toEqual([])
  })
  it('goes with its discipline when that one is moved', () => {
    const moved = { ...HOUSE, lines: [{ ...HOUSE.lines![0], id: 'S~oA' }], deliveries: HOUSE.deliveries.filter((d) => d.id === 'a1' || d.id === 'a2' || d.id === 'v1').map((d) => ({ ...d, stream: d.stream ? 'S~oA' : 'S' })) } as Project
    expect(opinionsOf(moved, 'S', [said('Ana', 'a2', '2026-12-09T12:00:00Z')]).map((o) => o.pick)).toEqual(['S~oA']); expect(opinionsOf(moved, '', [said('Ana', 'a2', '2026-12-09T12:00:00Z')])).toEqual([])
  })
  it('from a copy with anything inside, nothing breaks', () => expect(read(HOUSE, said(7, 'a2', '2026-12-09T12:00:00Z'), said('Ana', 'nobody', '2026-12-09T12:00:00Z'), said('', 'a2', '2026-12-09T12:00:00Z'))).toEqual([]))
})
