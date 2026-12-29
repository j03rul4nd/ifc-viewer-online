import { describe, expect, it, vi } from 'vitest'
import { filesOf } from './drop'
import { holdDrops, holdFirst, takeHeld } from './early'

const file = new File(['x'], 'a.ifc')
const drop = (): Event => { const e = Object.assign(new Event('drop', { cancelable: true, bubbles: true }), { dataTransfer: { types: ['Files'], files: [file], items: [] } }); dispatchEvent(e); return e }

describe('a drop before La Ronda is loaded', () => {
  it('waits, and is taken once, with the page where it was dropped', async () => {
    holdDrops(); history.pushState(null, '', '/workspace/projects/p1')
    expect(drop().defaultPrevented).toBe(true)
    history.pushState(null, '', '/workspace')
    const take = vi.fn(); takeHeld(take, filesOf); takeHeld(take, filesOf); await Promise.resolve(); await new Promise((r) => setTimeout(r, 0))
    expect(take.mock.calls).toEqual([[[file], '/workspace/projects/p1']])
    // From here on it is of the shell.
    expect(drop().defaultPrevented).toBe(false)
  })
  it('one that a zone of the page took is not taken again', () => {
    const stop = holdDrops(), mine = (e: Event): void => e.preventDefault(), take = vi.fn()
    addEventListener('drop', mine, true); drop(); removeEventListener('drop', mine, true); takeHeld(take, filesOf); stop()
    expect(take).not.toHaveBeenCalled()
  })
  it('in another page nothing is held, and after the shell has come it does not start again', () => {
    const stop = holdDrops(); history.pushState(null, '', '/blog'); expect(drop().defaultPrevented).toBe(false); stop()
    history.pushState(null, '', '/workspace?round=1'); holdFirst(); expect(drop().defaultPrevented).toBe(false)
  })
})
