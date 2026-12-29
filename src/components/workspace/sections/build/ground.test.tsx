import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { useGround } from './useLayers'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
type Reply = { ok: boolean; error?: string; data?: unknown }
const said = async (models: string[] = ['a']): Promise<{ stand: (l: string[]) => Promise<void>; text: () => string; reply: (r: Reply) => Promise<void>; show: (on: boolean) => Promise<void>; asked: unknown[]; off: ReturnType<typeof vi.fn> }> => {
  const box = document.createElement('div'), root = createRoot(box), wait: Array<(r: Reply) => void> = [], asked: unknown[] = [], off = vi.fn()
  const ask = (_: string, b: Record<string, unknown>): Promise<Reply> => { asked.push(b.site); return new Promise((r) => { wait.push(r) }) }
  let here = models, last = true
  const P = ({ on }: { on: boolean }) => <p>{useGround(ask as never, 3 + here.length, () => here, on, off)}</p>
  const show = (on: boolean): Promise<void> => act(async () => { last = on; root.render(<P on={on} />) })
  await show(true)
  return { text: () => box.textContent ?? '', reply: (r) => act(async () => { wait.shift()!(r) }), show, asked, off, stand: (l) => { here = l; return show(last) } }
}
it('the note of the map ends with the map, not with the last building of the city', async () => {
  const g = await said()
  expect(g.text()).toMatch(/Bringing/); expect(g.asked).toEqual([{ enabled: true, stay: true, vehicles: false, buildings: false, model: 'a' }])
  await g.reply({ ok: true }); expect(g.text()).toMatch(/is there/); expect(g.asked).toHaveLength(2)
  await g.reply({ ok: true }); expect(g.text()).toBe('')
})
it('one that is taken away while it comes says nothing more, and one that cannot be put says so', async () => {
  const g = await said(); await g.show(false); await g.reply({ ok: true }); expect(g.text()).toBe('')
  // Nobody asked for the buildings of a map that is no longer wanted.
  expect(g.asked).toEqual([{ enabled: true, stay: true, vehicles: false, buildings: false, model: 'a' }, { enabled: false }])
  const h = await said(); await h.reply({ ok: false, error: 'x' }); expect(h.text()).toMatch(/could not/); expect(h.off).not.toHaveBeenCalled()
})
it('takes its place from the first one that knows where it is, and not from one that was moved', async () => {
  const no = { ok: false, error: 'Model is not georeferenced — place it manually in Map mode first' }
  const g = await said(['a', 'b']); await g.reply(no); expect(g.text()).toMatch(/Bringing/); expect(g.asked[1]).toMatchObject({ model: 'b' })
  await g.reply(no); expect(g.text()).toMatch(/could not/)
  // The one that knows arrives when the others have said no: only that one is asked.
  await g.stand(['a', 'b', 'c']); expect(g.asked).toHaveLength(3); expect(g.asked[2]).toMatchObject({ model: 'c' })
  await g.reply({ ok: true }); expect(g.text()).toMatch(/is there/)
  const h = await said([]); expect(h.asked).toEqual([]); expect(h.text()).toMatch(/have been moved/)
})
it('with no connection the others are not asked one by one', async () => {
  const g = await said(['a', 'b', 'c']); await g.reply({ ok: false, error: 'the tile provider may be unreachable' }); expect(g.asked).toHaveLength(1); expect(g.text()).toMatch(/could not/)
})
it('says when what the map has on the job is not drawn', async () => {
  const g = await said(); await g.reply({ ok: true }); await g.reply({ ok: true, data: { setAside: 1 } }); expect(g.text()).toMatch(/not drawn/)
  await g.show(false); expect(g.text()).toBe('')
})
