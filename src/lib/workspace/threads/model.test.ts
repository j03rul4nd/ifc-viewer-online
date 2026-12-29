import { describe, expect, it } from 'vitest'
import { takenAway, edit, join, named, openThreads, readMessages, reopen, reply, resolve, start, threadsOf, withdraw, type Message } from './model'

const at = (m: number): string => `2026-12-25T10:${String(m).padStart(2, '0')}:00.000Z`
const id = (l: Message[], n = 0): string => l[n].id

describe('threads', () => {
  it('start, answer, close with a last word, and open again when somebody goes on', () => {
    let l = start([], 'Marta', 'EI30 in the car park?', 'r1', at(0))
    const t = id(l)
    l = reply(l, 'Jordi', t, 'Only in the basement.', at(1))
    expect(openThreads(l, 'r1')).toHaveLength(1)
    expect(openThreads(l, 'r2')).toHaveLength(0)
    l = resolve(l, 'Marta', t, 'Done, with an exception.', at(2))
    expect(threadsOf(l)[0]).toMatchObject({ on: 'r1', resolved: { by: 'Marta' }, replies: [{ text: 'Only in the basement.' }, { text: 'Done, with an exception.' }], last: at(2) })
    expect(threadsOf(reopen(l, 'Jordi', t, at(3)))[0].resolved).toBeNull()
    expect(threadsOf(reply(l, 'Jordi', t, 'And the ramp?', at(3)))[0].resolved).toBeNull()
  })
  it('only who wrote it changes or withdraws it', () => {
    let l = start([], 'Marta', 'One', undefined, at(0))
    const t = id(l)
    l = reply(l, 'Jordi', t, 'Two', at(1))
    expect(threadsOf(edit(l, 'Jordi', t, 'Hacked', at(2)))[0].text).toBe('One')
    expect(threadsOf(edit(l, 'marta ', t, 'One!', at(2)))[0]).toMatchObject({ text: 'One!', edited: true })
    expect(threadsOf(withdraw(l, 'Marta', t, at(2)))[0]).toMatchObject({ withdrawn: true, text: '', replies: [{ text: 'Two' }] })
    expect(threadsOf(withdraw(l, 'Jordi', id(l, 1), at(2)))[0].replies[0]).toMatchObject({ withdrawn: true })
    expect(threadsOf(withdraw([l[0]], 'Marta', t, at(2)))).toEqual([])
    // Undo: the same words again, and it does not say that it was edited.
    expect(threadsOf(edit(withdraw([l[0]], 'Marta', t, at(2)), 'Marta', t, l[0].text, at(3)))).toMatchObject([{ withdrawn: false, edited: false, text: l[0].text }])
  })
  it('two people without connection: joined in any order, the same and complete', () => {
    const l = start([], 'Marta', 'One', undefined, at(0)), t = id(l)
    const a = resolve(reply(l, 'Marta', t, 'A', at(3)), 'Marta', t, '', at(4)), b = reply(l, 'Jordi', t, 'B', at(2))
    expect(join(a, b)).toEqual(join(b, a))
    expect(threadsOf(join(a, b))[0]).toMatchObject({ replies: [{ text: 'B' }, { text: 'A' }], resolved: { by: 'Marta' } })
    expect(join(a, a)).toHaveLength(3)
  })
  it('an answer from a computer with the clock behind is not lost', () => {
    const l = start([], 'Marta', 'One', undefined, at(5))
    expect(threadsOf(reply(l, 'Jordi', id(l), 'Early', at(1)))[0].replies).toHaveLength(1)
  })
  it('nothing written, nothing added', () => { expect(start([], 'A', '  ')).toEqual([]); expect(reply([], 'A', 'x', '')).toEqual([]) })
  it('finds the people named, and not an address', () => {
    const p = ['Marta Vidal', 'Marta Gil', 'Jordi Puig', 'Añes']
    expect(named('@Marta Vidal and @jordi, see it', p)).toEqual(['Marta Vidal', 'Jordi Puig'])
    expect(named('@marta', p)).toEqual([])
    expect(named('mail marta@jordi.com', p)).toEqual([])
    expect(named('@añes!', p)).toEqual(['Añes'])
    expect(named('@jordina', p)).toEqual([])
  })
  it('keeps only what can be trusted', () => {
    const [m] = start([], 'A', 'x', undefined, at(0))
    expect(readMessages([m, m, { ...m, id: 'b', does: 'explode' }, { ...m, id: 'c', at: 'yesterday' }, { ...m, id: 'd', does: 'edit' }, null, { ...m, id: 'e', extra: 1 }]).map((x) => x.id)).toEqual([m.id, 'e'])
    expect(readMessages('x')).toEqual([])
  })
})

it('what somebody deleted is there for its author, for thirty days, with its last words', () => {
  const t = (n: number): string => `2026-12-${String(n).padStart(2, '0')}T10:00:00.000Z`; let l = start([], 'Ana', 'Call them', undefined, t(1)); const id = l[0].id; l = edit(l, 'Ana', id, 'Call the council', t(2)); l = withdraw(l, 'Ana', id, t(3))
  expect(threadsOf(l)).toEqual([]); expect(takenAway(l, 'ana', 30, t(20)).map((x) => x.text)).toEqual(['Call the council']); expect(takenAway(l, 'Luis', 30, t(20))).toEqual([]); expect(takenAway(l, '', 30, t(20))).toEqual([]); expect(takenAway(l, 'Ana', 10, t(20))).toEqual([])
  const back = edit(l, 'Ana', id, 'Call the council', t(4)); expect(takenAway(back, 'Ana', 30, t(20))).toEqual([]); expect(threadsOf(back)[0].text).toBe('Call the council')
})
