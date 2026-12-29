// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { picturesOf } from './pictures'

/** Pictures that know if they are open. */
function desk(px = 2048) {
  const open = new Set<string>(), read: string[] = []; let n = 0
  const make = (id: string, w: number): ImageBitmap => { const k = `${id}#${n++}`; open.add(k); return { width: w, height: (w * 3) / 4, close: () => { open.delete(k) } } as ImageBitmap }
  const p = picturesOf(async (id, size) => { read.push(`${id} ${size}`); return id === 'gone' ? null : ({ id, size } as unknown as Blob) }, async (b, to) => { const x = b as unknown as { id: string; size: string }; return make(x.id, x.size === 'original' ? Math.min(4000, to ?? 4000) : px) }, () => () => undefined)
  return { p, open, read }
}
const rest = (): Promise<void> => new Promise((r) => { setTimeout(r, 5) })

describe('the pictures of a place', () => {
  it('has ready the ones it is told, and closes the others', async () => {
    const { p, open } = desk(); p.want(['a', 'b', 'c']); await rest(); expect(open.size).toBe(3)
    p.want(['b', 'd']); await rest(); expect([...open].map((x) => x[0]).sort()).toEqual(['b', 'd']); expect(p.get('a').bmp).toBeNull(); p.close(); expect(open.size).toBe(0)
  })
  it('one that arrives when nobody wants it is closed', async () => { const { p, open } = desk(); p.want(['a']); p.want(['b']); await rest(); expect([...open].map((x) => x[0])).toEqual(['b']) })
  it('says that there is no picture, and does not stop there', async () => { const { p } = desk(); p.want(['gone', 'a']); await rest(); expect(p.get('gone')).toEqual({ bmp: null, none: true }); expect(p.get('a').bmp).toBeTruthy() })
  it('the big one is opened only when the screen has more pixels than the copy, and never more than two', async () => {
    const { p, read } = desk(); p.want(['a', 'b', 'c']); await rest(); p.sharp(['a'], 1600); await rest(); expect(read.filter((x) => x.includes('original'))).toEqual([])
    p.sharp(['a', 'b', 'c'], 3000); await rest(); expect(p.get('a').bmp!.width).toBe(3000); expect(p.get('c').bmp!.width).toBe(2048)
    p.sharp(['c'], 3000); await rest(); expect(p.get('a').bmp!.width).toBe(2048); expect(p.size().open).toBe(4)
  })
})
