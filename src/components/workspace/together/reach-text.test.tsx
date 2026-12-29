import { beforeEach, expect, it, vi } from 'vitest'

const on = vi.hoisted(() => ({ away: null as null | { why: 'net' | 'server'; since: number }, mine: {} as Record<string, object>, list: [] as Array<{ id: string }> | null, live: true }))
vi.mock('../../../lib/workspace/live/together', async (real) => { const r = await real<typeof import('../../../lib/workspace/live/together')>(), people = [{ id: 'user_ana', name: 'Ana Ferrer' }, { id: 'user_bruno', name: 'Bruno Costa' }]; return { ...r, togetherNow: () => ({ on: on.live, people }) } })
vi.mock('../../../lib/workspace/share/live', async (real) => ({ ...(await real<object>()), sharingNow: () => ({ mine: on.mine, list: on.list }) }))
vi.mock('../../../lib/workspace/live/reach', async (real) => ({ ...(await real<object>()), awayNow: () => on.away }))
const { reachText } = await import('./Here'), g = (t: string, v: Record<string, unknown> = {}): string => t.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(v[k])), said = (project: string, who: string[], waits = false) => reachText(g as never, project, who, waits)
beforeEach(() => { on.away = null; on.mine = { p_1: {} }; on.list = [{ id: 'p_1' }]; on.live = true })

it('of the company and in a shared project, there is nothing to say', () => { expect(said('p_1', ['Bruno Costa'])).toBeNull(); expect(said('p_1', ['Bruno Costa'], true)).toBeNull() })
it('without a project it reaches nobody, and choosing one is what is missing', () => { expect(said('', ['Bruno Costa'])).toEqual({ text: 'Only on this computer: Bruno does not see it.', choose: true }) })
it('in a project that is not shared, that is said', () => { expect(said('p_own', ['Bruno Costa'])?.text).toMatch(/not shared with your company/); expect(said('p_own', ['Bruno Costa'])?.share).toBe(true); expect(said('p_1', ['Bruno Costa'])?.share).toBeUndefined() })
it('while nobody answers it says when they will get it, only of what has not gone', () => {
  on.away = { why: 'net', since: 1 }; expect(said('p_1', ['Bruno Costa'], true)?.text).toBe('Bruno will get it when there is connection.'); expect(said('p_1', ['Bruno Costa'], false)).toBeNull()
  on.away = { why: 'server', since: 1 }; expect(said('p_1', ['Bruno Costa'], true)?.text).toBe('Bruno will get it when our server answers.')
})
it('of somebody who is not of the company nothing is said, nor to who works alone', () => { expect(said('', ['Pepe Grúas'])).toBeNull(); expect(said('', [])).toBeNull(); on.live = false; expect(said('', ['Bruno Costa'])).toBeNull() })
it('what is said after giving it offers to share, and only then', async () => {
  const { farOf } = await import('./ShareAsk'), t = g as never
  expect(farOf(t, 'p_own', ['Bruno Costa'])).toMatchObject({ next: { text: 'Share it' } }); expect(farOf(t, 'p_1', ['Bruno Costa'])).toBeNull(); expect(farOf(t, '', ['Bruno Costa'])?.next).toBeUndefined()
})
