// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const crash = vi.hoisted(() => ({ load: false, map: false, toasts: [] as Array<{ message: string; opts: { duration?: number; action?: { run: () => void } } }> }))
vi.mock('../perf/load-crash-guard', () => ({ justCrashed: () => crash.load }))
vi.mock('../../stores/geoStore', () => ({ get SAFE_MAP_SESSION() { return crash.map } }))
vi.mock('../../stores/toastStore', () => ({ toast: (message: string, _s: string, opts: never) => { crash.toasts.push({ message, opts }) } }))
vi.mock('../../i18n/config', () => ({ default: { t: (k: string) => k } }))

beforeEach(() => { crash.load = false; crash.map = false; crash.toasts.length = 0; vi.resetModules() })

describe('the map after a page that died', () => {
  it('comes up by itself on an ordinary start', async () => {
    const show = vi.fn()
    ;(await import('./map-offer')).showOrOffer(show)
    expect(show).toHaveBeenCalledOnce()
    expect(crash.toasts).toHaveLength(0)
  })
  for (const why of ['load', 'map'] as const) it(`waits for a press when the ${why} ended the page, and says it once`, async () => {
    crash[why] = true
    const show = vi.fn(), { showOrOffer } = await import('./map-offer')
    showOrOffer(show); showOrOffer(show)
    expect(show).not.toHaveBeenCalled()
    expect(crash.toasts).toHaveLength(1)
    expect(crash.toasts[0]).toMatchObject({ message: 'toasts:viewer.mapHeld', opts: { duration: 0 } })
    crash.toasts[0].opts.action!.run()
    expect(show).toHaveBeenCalledOnce()
  })
})
