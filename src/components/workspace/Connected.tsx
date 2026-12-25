// The pages of a connected account. What the server does not answer is said, and
// never filled in with the people and the figures of the sample: who pays would
// take them for theirs.

import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import type { PaidSource } from '../../hooks/usePaidQuery'
import type { PaidError } from '../../lib/cloud/paid-client'
import { useTx } from './i18n'
import { useR } from './sections/round/strings'
import { Head, Primary, Skeleton } from './ui'

/** 'soon': it is not built, and all it has is the design. */
type Said = 'loading' | 'soon' | PaidError['code'] | null
const Tell = createContext<((s: Said | ((was: Said) => Said)) => void) | null>(null)

/** A page says where its data come from. Outside `Connected` it changes nothing. */
export function useTellSource(source: PaidSource, error?: PaidError | null): void {
  const tell = useContext(Tell), said: Said = source === 'live' ? null : source === 'loading' ? 'loading' : source === 'error' ? error?.code ?? 'internal' : 'soon'
  // A page that goes on without the server takes its notice away: then nothing is being waited for.
  useLayoutEffect(() => { tell?.(said); return () => tell?.((was) => (was === 'loading' ? null : was)) }, [tell, said])
}

/** What the server answered, in words that go inside a sentence. */
export function useWhy(): (code: string) => string {
  const tx = useTx(), r = useR()
  return (code) => (code === 'service_disabled' || code === 'cloud_disabled' ? r('This part is not on yet') : code === 'plan_required' ? tx('Your workspace plan does not include this yet.') : code === 'forbidden' ? tx('Your role cannot open this. Ask an admin.')
    : code === 'not_a_member' ? tx('You are not a member of this organization.') : code === 'unauthorized' ? tx('Your session has expired. Sign in again to see live data.') : code === 'network' ? tx('Could not reach the server. Check your connection and try again.') : code).replace(/[.。]$/, '')
}

/** `instead`: what the page can say without the server, from what is in this browser. */
export function Connected({ title, instead, children }: { title: string; instead?: ReactNode; children: ReactNode }) {
  const tx = useTx(), r = useR(), [said, setSaid] = useState<Said>(null), [turn, setTurn] = useState(0)
  if (said === null || said === 'loading') return <>{said && <Skeleton rows={4} />}<div key={turn} hidden={said !== null}><Tell.Provider value={setSaid}>{children}</Tell.Provider></div></>
  const off = said === 'soon' || said === 'service_disabled'
  if (off && instead) return <>{instead}</>
  const why = said === 'plan_required' ? tx('Your workspace plan does not include this yet.') : said === 'forbidden' ? tx('Your role cannot open this. Ask an admin.')
    : said === 'not_a_member' ? tx('You are not a member of this organization.') : said === 'unauthorized' ? tx('Your session has expired. Sign in again to see live data.') : null
  return (
    <div data-testid="not-connected">
      <Head title={title} />
      <div role={off ? undefined : 'alert'} className="max-w-[60ch]">
        <p className="text-[16px] font-medium">{off ? r('This part is not on yet') : why ?? r('This page could not be read')}</p>
        {(off || !why) && <p className="mt-1.5 text-[14px] text-[var(--text-dim)]">{off ? r('The rest of your workspace works as always.') : r('Nothing has been lost. Check your connection and try again.')}</p>}
        {!off && !why && <div className="mt-4"><Primary onClick={() => { setSaid('loading'); setTurn(turn + 1) }}>{tx('Retry')}</Primary></div>}
      </div>
    </div>
  )
}
