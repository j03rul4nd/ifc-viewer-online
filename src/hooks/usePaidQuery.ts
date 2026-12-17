// ─── usePaidQuery ─────────────────────────────────────────────────────────────
// Loads a paid screen's data from the API when it can, from sample data when
// it can't. "Live" needs the pricing preview, VITE_API_URL and a session (a
// signed-in Clerk user, or the dev session in a local build). Anything else —
// including the public site today — renders the sample, so a screen can ship
// hidden and switch to real data without changing.

import { useCallback, useEffect, useRef, useState } from 'react'
import { isPricingPreview } from '../lib/pricing/pricing-preview'
import { paidDataSource, type PaidDataSource, type PaidError, type PaidResult } from '../lib/cloud/paid-client'
import { useCloudAccountStore } from '../stores/cloudAccountStore'

export type PaidSource = 'sample' | 'loading' | 'live' | 'error'

/** sample / local / cloud — see paidDataSource. The public preview is always sample. */
export function usePaidDataSource(): PaidDataSource {
  const signedIn = useCloudAccountStore((s) => s.status === 'signed-in')
  return isPricingPreview() ? paidDataSource(signedIn) : 'sample'
}

export function usePaidLive(): boolean {
  return usePaidDataSource() !== 'sample'
}

export interface PaidQuery<T> {
  source: PaidSource
  /** Live data when source is 'live', otherwise the sample. */
  data: T
  /** With source 'live': the last refresh failed and `data` is from the one before. */
  error: PaidError | null
  reload: () => void
}

/** Failures that say nothing about the data or the right to see it. */
const PASSING = new Set<PaidError['code']>(['network', 'internal', 'rate_limited'])

export function usePaidQuery<T>(fetch: () => Promise<PaidResult<T>>, sample: T): PaidQuery<T> {
  const live = usePaidLive()
  const [state, setState] = useState<{ source: PaidSource; data: T; error: PaidError | null }>({ source: live ? 'loading' : 'sample', data: sample, error: null })
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((n) => n + 1), [])

  useEffect(() => {
    if (!live) { setState({ source: 'sample', data: sample, error: null }); return }
    let cancelled = false
    setState((s) => ({ ...s, source: s.source === 'live' ? 'live' : 'loading' }))
    void fetch().then((r) => {
      if (cancelled) return
      if (r.ok) { setState({ source: 'live', data: r.value, error: null }); return }
      // A blip must not swap someone's real list for the sample. Losing access must.
      setState((s) => s.source === 'live' && PASSING.has(r.error.code)
        ? { ...s, error: r.error }
        : { source: 'error', data: sample, error: r.error })
    })
    return () => { cancelled = true }
    // `fetch` and `sample` are stable per screen; re-run on live toggle or reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, tick])

  return { ...state, reload }
}

/**
 * Asks again while something is on its way (a file being checked, a message
 * being sent), so nobody has to reload. Stops on its own after a few minutes
 * and rests while the tab is hidden.
 */
export function useRefreshWhile(active: boolean, reload: () => void, everyMs = 4000, times = 60): void {
  const latest = useRef(reload)
  latest.current = reload
  useEffect(() => {
    if (!active) return
    let left = times
    const t = setInterval(() => {
      if (document.hidden) return
      if (left-- <= 0) { clearInterval(t); return }
      latest.current()
    }, everyMs)
    return () => clearInterval(t)
  }, [active, everyMs, times])
}
