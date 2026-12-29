// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'

const went = vi.hoisted(() => [] as string[])
vi.mock('../sections/MyChecklist', async (real) => ({ ...(await real<object>()), openWorkspace: (p: string) => { went.push(p) } }))
const { openThing } = await import('./usePassed')
afterEach(() => { went.length = 0 })
it('rules that wait for a yes open from the bell, and they are of no project', () => { expect(openThing({ kind: 'rules', project: '', id: 'r 1' })).toBe(true); expect(went).toEqual(['rules/library?set=r%201']) })
