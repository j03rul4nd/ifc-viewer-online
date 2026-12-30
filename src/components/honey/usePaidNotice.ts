// One paid notice as a component sees it: may it show, and what happened to it.
// The rules are in lib/honey/offer-gate.ts.

import { useCallback, useEffect, useState } from 'react'
import { usePlan } from '../../hooks/usePlan'
import { isBillingEnabled } from '../../lib/cloud/pro-reserve'
import { trackPaidNotice } from '../../lib/analytics'
import { claimNotice, closeNotice, noticeTurn, offerSurface, offerSurfaceOk, type PaidMoment } from '../../lib/honey/offer-gate'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'

export interface PaidNotice {
  open: boolean
  billing: boolean
  /** It would show now. Changes nothing. */
  available(): boolean
  /** Shows it if it may; true when it is on screen. */
  show(): boolean
  clicked(): void
  /** The person closed it. */
  close(): void
  /** The person answered it (left an email): it stays to say thanks, and does not come back. */
  answered(): void
}

/** `ready`: the moment has come. Leave it out to call show() yourself. */
export function usePaidNotice(moment: PaidMoment, { ready = false, hosted = false }: { ready?: boolean; hosted?: boolean } = {}): PaidNotice {
  const onFree = usePlan() === 'free'
  const known = useCloudAccountStore((s) => s.status !== 'loading' && (s.status !== 'signed-in' || s.planCache !== null))
  const plan = useCloudAccountStore((s) => (s.status === 'signed-in' ? 'free' as const : 'anonymous' as const))
  const free = onFree && known
  const billing = isBillingEnabled()
  const [open, setOpen] = useState(false)

  const context = useCallback(() => ({ surface: offerSurface(), free, billing, hosted }), [free, billing, hosted])
  const show = useCallback(() => {
    if (open) return true
    const turn = claimNotice(moment, context())
    if (turn === 'new') trackPaidNotice('shown', { moment, billing, plan })
    if (turn) setOpen(true)
    return turn !== null
  }, [open, moment, context, billing, plan])
  useEffect(() => { if (ready) show() }, [ready, free]) // eslint-disable-line react-hooks/exhaustive-deps

  return {
    open: open && free && offerSurfaceOk(),
    billing,
    show,
    available: () => noticeTurn(moment, context()) !== null,
    clicked: () => trackPaidNotice('clicked', { moment, billing, plan }),
    close: () => { trackPaidNotice('dismissed', { moment, billing, plan }); closeNotice(); setOpen(false) },
    answered: () => closeNotice(),
  }
}
