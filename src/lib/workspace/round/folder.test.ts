import { describe, expect, it } from 'vitest'
import { isWatched, look, type Before, type Entry, type Look } from './folder'

const OK = ['ISO-10303-21;\nHEADER;', 'ENDSEC;\nEND-ISO-10303-21;\n'] as const
const f = (name: string, size: number, date: number, ends: readonly [string, string] = OK): Entry => ({ name, size, date, ends: () => Promise.resolve(ends) })
/** Looks one after another, each with its second and what is in the folder. */
async function days(...l: Array<[second: number, ...files: Entry[]]>): Promise<string[]> {
  let before: Before | null = null
  const out: string[] = []
  for (const [s, ...files] of l) { const r: Look = await look(files, before, s * 1000); before = r.before; out.push([...r.ready.map((e) => e.name), ...r.waiting.map((e) => `…${e.name}`), ...r.odd.map((e) => `!${e.name}`)].join(' ')) }
  return out
}

describe('a file has arrived when it has stopped growing and it ends', () => {
  it('two looks, three seconds apart', async () => {
    const a = f('a.ifc', 10, 1)
    expect(await days([0, a], [2, a], [3, a], [8, a])).toEqual(['…a.ifc', '…a.ifc', 'a.ifc', 'a.ifc'])
  })
  it('written for a minute: never before its end', async () => {
    const l = Array.from({ length: 12 }, (_, k): [number, Entry] => [k * 5, f('a.ifc', 10 + k, k, ['ISO-10303-21;', '#12=IFCWALL('])])
    expect((await days(...l)).every((x) => x === '…a.ifc')).toBe(true)
    const end = f('a.ifc', 99, 60)
    expect((await days(...l, [60, end], [65, end])).slice(-2)).toEqual(['…a.ifc', 'a.ifc'])
  })
  it('quiet in the middle, it is not taken; two minutes later it is said, and as it goes on it is forgotten', async () => {
    const half = f('a.ifc', 50, 5, ['ISO-10303-21;', '#12=IFCWALL(']), whole = f('a.ifc', 90, 200)
    const l = Array.from({ length: 26 }, (_, k): [number, Entry] => [k * 5, half])
    const said = await days(...l, [130, whole], [135, whole])
    expect([said[1], said[23], said[24], said[25], ...said.slice(-2)]).toEqual(['…a.ifc', '…a.ifc', '!a.ifc', '!a.ifc', '…a.ifc', 'a.ifc'])
  })
  it('without its last line it is taken when nothing else is coming; one that is not an IFC never is', async () => {
    const at = (e: readonly [string, string]) => days(...Array.from({ length: 26 }, (_, k): [number, Entry] => [k * 5, f('a.ifc', 5, 5, e)]))
    const bare = await at(['ISO-10303-21;', '#9=X();\nENDSEC;\n'])
    expect([bare[10], bare[25]]).toEqual(['…a.ifc', 'a.ifc'])
    expect((await at(['PK', 'END-ISO-10303-21;']))[25]).toBe('!a.ifc')
    expect((await at(['ISO-10303-21;', '']))[25]).toBe('!a.ifc')
  })
  it('one that cannot be read is still arriving', async () => {
    const e = { ...f('a.ifc', 5, 5), ends: () => Promise.reject(new Error('busy')) }
    expect(await days([0, e], [5, e], [10, f('a.ifc', 5, 5)])).toEqual(['…a.ifc', '…a.ifc', 'a.ifc'])
  })
  it('replaced under the same name, it arrives again', async () => {
    const a = f('a.ifc', 10, 1), b = f('a.ifc', 10, 2)
    expect(await days([0, a], [5, a], [10, b], [15, b])).toEqual(['…a.ifc', 'a.ifc', '…a.ifc', 'a.ifc'])
  })
  it('deleted before anybody added it, it is gone', async () => { const a = f('a.ifc', 10, 1); expect(await days([0, a], [5, a], [10])).toEqual(['…a.ifc', 'a.ifc', '']) })
  it('after sleeping, what was seen before does not count', async () => {
    const a = f('a.ifc', 10, 1)
    expect(await days([0, a], [4000, a], [4005, a])).toEqual(['…a.ifc', '…a.ifc', 'a.ifc'])
    // Nor when the clock goes back.
    expect(await days([100, a], [50, a], [55, a])).toEqual(['…a.ifc', '…a.ifc', 'a.ifc'])
    // What was whole already, still is.
    expect((await days([0, a], [5, a], [4000, a]))[2]).toBe('a.ifc')
  })
  it('only the IFC files, and not what a program keeps beside them', () => {
    expect(['a.ifc', 'B.IFC', '.a.ifc', '~$a.ifc', '~a.ifc', 'a.ifc.crdownload', 'a.ifc.part', 'a.ifczip', 'a.rvt', 'a.ifc.tmp'].map(isWatched)).toEqual([true, true, false, false, false, false, false, false, false, false])
  })
})
