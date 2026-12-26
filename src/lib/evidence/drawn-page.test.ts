import { expect, it, vi } from 'vitest'
import { drawnPage } from './drawn-page'

const of = (l: Array<number | null>) => vi.fn(async (p: number) => l[p - 1])
it('a set of drawings opens at its plan and not at its cover', async () => {
  expect(await drawnPage(4, 3, of([4, 900, 300]))).toBe(2); expect(await drawnPage(0, 3, of([0, null, 300]))).toBe(3)
})
it('stays on the first when it has something, or when no other has much more', async () => {
  const read = of([500, 9000]); expect(await drawnPage(500, 2, read)).toBe(1); expect(read).not.toHaveBeenCalled()
  expect(await drawnPage(4, 2, of([4, 30]))).toBe(1); expect(await drawnPage(4, 1, of([4]))).toBe(1)
})
it('does not read a whole book', async () => { const read = of(Array.from({ length: 90 }, () => 5)); await drawnPage(5, 90, read); expect(read).toHaveBeenCalledTimes(5) })
