// Who is asking for a conversion of more than the free limit: the jobs server's
// own limits (quota) and whether the plan is paid (API). Asked again when the
// person comes back from paying in another tab.

import { useCallback, useEffect, useRef, useState } from 'react'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import { getEntitlement } from '../../lib/cloud/account-client'
import { getQuota, type JobQuota } from '../../lib/honey/jobs-client'
import { paidByEntitlement, paidByQuota } from '../../lib/honey/large-frag'

/** Nobody waits longer than this for an answer before seeing an offer. */
const GIVE_UP_MS = 8_000
/** After coming back from paying, the payment may take a moment to reach the account. */
const RECHECK_MS = [3_000, 8_000, 20_000]

export interface ConversionAccess {
  /** False until the plan is known, or could not be asked. */
  known: boolean
  paid: boolean
  quota: JobQuota | null
  checking: boolean
  check: () => Promise<boolean>
}

const within = <T,>(p: Promise<T>): Promise<T | null> =>
  Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), GIVE_UP_MS))])

/** `awaitingPayment`: the buy page was opened from here. */
export function useConversionAccess(awaitingPayment: boolean): ConversionAccess {
  const status = useCloudAccountStore((s) => s.status)
  const userId = useCloudAccountStore((s) => s.userId)
  const [answer, setAnswer] = useState<{ user: string; paid: boolean; quota: JobQuota | null } | null>(null)
  const [checking, setChecking] = useState(false)
  const [loadingTooLong, setLoadingTooLong] = useState(false)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const check = useCallback(async (): Promise<boolean> => {
    const { status, userId, getToken, findSession } = useCloudAccountStore.getState()
    if (status === 'anonymous') { await findSession?.().catch(() => {}); return false }
    if (status !== 'signed-in' || !getToken) return false
    setChecking(true)
    const [quota, plan] = await Promise.all([
      within(getQuota({ getToken })),
      within(getToken().then((token) => (token ? getEntitlement(token) : null))),
    ])
    const q = quota?.ok ? quota.value : null
    const paid = (!!q && paidByQuota(q)) || (!!plan?.ok && paidByEntitlement(plan.value))
    if (alive.current) {
      // An answer that did not come never takes away a plan already seen.
      setAnswer((prev) => {
        const same = prev?.user === userId ? prev : null
        return { user: userId ?? '', paid: paid || (!!same?.paid && !plan?.ok), quota: q ?? same?.quota ?? null }
      })
      setChecking(false)
    }
    return paid
  }, [])

  useEffect(() => { if (status === 'signed-in') void check() }, [status, userId, check])

  // The account code may never load (blocked, offline): stop waiting for it.
  useEffect(() => {
    if (status !== 'loading') return
    const h = setTimeout(() => setLoadingTooLong(true), GIVE_UP_MS)
    return () => clearTimeout(h)
  }, [status])

  const paid = answer !== null && answer.user === (userId ?? '') && answer.paid
  useEffect(() => {
    if (!awaitingPayment || paid) return
    let timers: ReturnType<typeof setTimeout>[] = []
    const stop = (): void => { timers.forEach(clearTimeout); timers = [] }
    const back = (): void => {
      if (document.visibilityState === 'hidden') return
      stop()
      void check()
      timers = RECHECK_MS.map((ms) => setTimeout(() => { void check() }, ms))
    }
    window.addEventListener('focus', back)
    document.addEventListener('visibilitychange', back)
    return () => { stop(); window.removeEventListener('focus', back); document.removeEventListener('visibilitychange', back) }
  }, [awaitingPayment, paid, check])

  const mine = answer !== null && answer.user === (userId ?? '') ? answer : null
  const known = status === 'signed-in' ? mine !== null : status !== 'loading' || loadingTooLong
  return { known, paid, quota: mine?.quota ?? null, checking, check }
}
