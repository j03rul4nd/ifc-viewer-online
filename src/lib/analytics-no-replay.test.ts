// @vitest-environment-options {"url": "https://www.ifcvieweronline.eu/"}
import { expect, it, vi } from 'vitest'

const posthog = { init: vi.fn(), register: vi.fn(), capture: vi.fn(), opt_out_capturing: vi.fn() }
vi.mock('posthog-js', () => ({ default: posthog }))

// The privacy policy says sessions are not recorded: a switch in the provider's
// dashboard must not be able to change that.
it('starts the provider with session recording off', async () => {
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test')
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36')
  const { initAnalytics } = await import('./analytics')
  initAnalytics()
  expect(posthog.init).toHaveBeenCalledTimes(1)
  expect(posthog.init.mock.calls[0][1]).toMatchObject({ disable_session_recording: true, autocapture: false })
})
